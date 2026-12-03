#!/usr/bin/env node
/**
 * figma-read — 从 Figma 读取设计稿元信息、缩略图与设计规范注释
 *
 * 用法:
 *   node figma-read.mjs <figma-url> [--meta] [--thumb] [--html] [--comments]
 *
 * 两种鉴权方式（自动探测）：
 *   1. **PAT**（推荐，功能最全）：设置环境变量 FIGMA_TOKEN=figd_xxx
 *      → /v1/me、/v1/files/:key/comments 可用
 *   2. **内置浏览器登录态**（兜底）：读 ~/.workbuddy/.../agent-browser-preview-webview/Cookies
 *      → /api/files/:key、缩略图、页面 HTML 可用
 *
 * ⚠️ 重要限制（Figma 文件级设置，非 PAT 权限问题）：
 *    当文件开启了「查看者禁导出」（viewer_export_restricted）时，
 *    /v1/files/:key、/v1/files/:key/nodes、/v1/images/:key 一律返回
 *    403 "File not exportable" —— **拿不到节点树和渲染图**。
 *    但 /v1/files/:key/comments 仍可用（实测），设计规范往往就在评论里。
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';

const WEBVIEW_COOKIES = path.join(
  process.env.HOME || '',
  '.workbuddy/app/session/Partitions/agent-browser-preview-webview/Cookies'
);
const PAT = process.env.FIGMA_TOKEN || '';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

// ---------- 参数 ----------
const args = process.argv.slice(2);
const urlArg = args.find(a => a.startsWith('http'));
const want = {
  meta: args.includes('--meta') || args.length <= 1,
  thumb: args.includes('--thumb'),
  html: args.includes('--html'),
  comments: args.includes('--comments'),
  nodes: args.includes('--nodes'),
};
if (!urlArg) {
  console.error('用法: node figma-read.mjs <figma-url> [--meta] [--thumb] [--html] [--comments] [--nodes]');
  console.error('提示: 设置 FIGMA_TOKEN=figd_xxx 可启用官方 API（评论/节点树）');
  process.exit(1);
}
const m = urlArg.match(/figma\.com\/(?:file|design|proto)\/([A-Za-z0-9]+)/);
if (!m) { console.error('无法从 URL 解析 file key:', urlArg); process.exit(1); }
const FILE_KEY = m[1];
const nodeId = (urlArg.match(/node-id=([\d-]+)/) || [])[1]?.replace('-', ':');

// ---------- 鉴权 ----------
function loadCookieAuth() {
  if (!fs.existsSync(WEBVIEW_COOKIES)) return null;
  try {
    const tmp = `/tmp/figma_read_${Date.now()}.db`;
    fs.copyFileSync(WEBVIEW_COOKIES, tmp);
    const db = new DatabaseSync(tmp);
    const rows = db.prepare("SELECT name, value FROM cookies WHERE host_key LIKE '%figma%' AND value <> ''").all();
    db.close();
    fs.unlinkSync(tmp);
    if (!rows.length) return null;
    return { header: rows.map(r => `${r.name}=${r.value}`).join('; ') };
  } catch { return null; }
}
const cookieAuth = loadCookieAuth();

const REST_H = PAT ? { 'X-Figma-Token': PAT, 'User-Agent': UA } : null;
const WEB_H = cookieAuth
  ? { Cookie: cookieAuth.header, 'User-Agent': UA, Referer: `https://www.figma.com/design/${FILE_KEY}/` }
  : null;

async function fetchJson(url, headers) {
  // 网络抖动重试：Figma API 在沙箱/弱网下容易 handshake timeout
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await fetch(url, { headers });
      const text = await r.text();
      let body = null;
      try { body = JSON.parse(text); } catch { /* 非 JSON */ }
      return { status: r.status, text, body };
    } catch (e) {
      lastErr = e;
      await new Promise(res => setTimeout(res, 1500 * (attempt + 1)));
    }
  }
  throw lastErr;
}

// ---------- 各能力 ----------
async function getMeta() {
  console.log('=== 文件元信息 ===');
  if (REST_H) {
    const r = await fetchJson(`https://api.figma.com/v1/files/${FILE_KEY}?depth=1`, REST_H);
    if (r.status === 200) {
      const d = r.body;
      console.log('  名称        :', d.name);
      console.log('  version     :', d.version);
      console.log('  最后修改     :', d.lastModified);
      console.log('  编辑器类型   :', d.editorType);
      const pages = (d.document?.children || []).map(p => `${p.id}:${p.name}`);
      console.log('  画板        :', pages.join(', ') || '(需 depth>0)');
      return { ok: true, source: 'PAT', raw: d };
    }
    console.log(`  PAT 访问被拒 (HTTP ${r.status}: ${r.body?.err || r.text.slice(0, 80)})`);
    console.log('  → 若为 "File not exportable"，是文件开启了「查看者禁导出」，非 PAT 权限问题');
  }
  if (!WEB_H) { console.log('  无可用鉴权'); return { ok: false }; }
  const r = await fetchJson(`https://www.figma.com/api/files/${FILE_KEY}`, WEB_H);
  if (r.status !== 200) { console.log(`  HTTP ${r.status}`); return { ok: false }; }
  const meta = r.body.meta || {};
  console.log('  名称        :', meta.name);
  console.log('  编辑器类型  :', meta.editor_type);
  console.log('  团队 ID     :', meta.team_id);
  console.log('  文件夹 ID   :', meta.folder_id);
  console.log('  链接权限    :', meta.link_access);
  console.log('  查看者禁导出 :', meta.viewer_export_restricted);
  console.log('  创建时间    :', meta.created_at);
  console.log('  更新时间    :', meta.updated_at);
  if (meta.client_meta) {
    try {
      const cm = JSON.parse(meta.client_meta);
      console.log('  画布尺寸    :', JSON.stringify(cm.render_coordinates));
    } catch { /* ignore */ }
  }
  return { ok: true, source: 'cookie', raw: meta };
}

async function getThumb(meta) {
  const url = meta.thumbnail_url;
  if (!url) { console.log('无缩略图 URL'); return; }
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  const buf = Buffer.from(await r.arrayBuffer());
  const dir = path.join(process.cwd(), '.workbuddy', 'figma');
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `${meta.name || FILE_KEY}_thumb.png`);
  fs.writeFileSync(out, buf);
  console.log(`✓ 缩略图已保存: ${out} (${buf.length} bytes)`);
}

async function getHtml() {
  const headers = WEB_H || { 'User-Agent': UA, Accept: 'text/html' };
  const r = await fetch(`https://www.figma.com/design/${FILE_KEY}`, { headers });
  const html = await r.text();
  console.log('=== 页面 HTML ===');
  console.log('  大小       :', html.length, 'bytes');
  console.log('  含登录墙   :', /Sign up or log in/.test(html));
  if (nodeId) console.log(`  含节点 ${nodeId} :`, html.includes(nodeId));
  const out = `/tmp/figma_${FILE_KEY}.html`;
  fs.writeFileSync(out, html);
  console.log('  已保存     :', out);
}

/** 读设计规范注释——文件被禁导出时，这是唯一能拿到的设计信息 */
async function getComments() {
  if (!REST_H) {
    console.log('✗ 需要 PAT 才能读评论。设置 FIGMA_TOKEN=figd_xxx');
    return;
  }
  const r = await fetchJson(`https://api.figma.com/v1/files/${FILE_KEY}/comments`, REST_H);
  console.log('=== 设计规范注释 ===');
  if (r.status !== 200) {
    console.log(`  HTTP ${r.status}: ${r.body?.err || r.text.slice(0, 120)}`);
    return;
  }
  const cs = r.body.comments || [];
  const lines = cs.map(c => {
    const m = (c.message || '').trim();
    if (!m) return null;
    return `[${(c.created_at || '').slice(0, 10)}] ${c.user?.handle || '?'}: ${m}`;
  }).filter(Boolean);
  const dir = path.join(process.cwd(), '.workbuddy', 'figma');
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, 'design_comments.txt');
  fs.writeFileSync(out, lines.join('\n\n'));
  console.log(`  评论数     : ${cs.length}`);
  console.log(`  已保存     : ${out}`);
  console.log('\n--- 最近 20 条 ---');
  lines.slice(0, 20).forEach(l => console.log('  ' + l.slice(0, 130)));
}

/** 读节点树——文件禁导出时会 403 */
async function getNodes() {
  if (!REST_H) { console.log('✗ 需要 PAT'); return; }
  const ids = nodeId || '';
  const url = `https://api.figma.com/v1/files/${FILE_KEY}/nodes${ids ? `?ids=${encodeURIComponent(ids)}` : ''}`;
  const r = await fetchJson(url, REST_H);
  console.log('=== 节点树 ===');
  if (r.status !== 200) {
    console.log(`  HTTP ${r.status}: ${r.body?.err || r.text.slice(0, 120)}`);
    return;
  }
  const out = path.join(process.cwd(), '.workbuddy', 'figma', 'nodes.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, r.text);
  console.log(`  ✓ 已保存: ${out} (${r.text.length} bytes)`);
}

// ---------- main ----------
console.log(`鉴权方式: ${PAT ? 'PAT (FIGMA_TOKEN)' : cookieAuth ? '内置浏览器登录态' : '无'}\n`);
try {
  const meta = await getMeta();
  if (want.thumb && meta.ok) await getThumb(meta.raw);
  if (want.html) await getHtml();
  if (want.comments) await getComments();
  if (want.nodes) await getNodes();
} catch (e) {
  console.error('✗', e.message);
  process.exit(1);
}
