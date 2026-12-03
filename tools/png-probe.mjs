/**
 * PNG 像素测量工具（纯 Node，零依赖）
 *
 * 用法：
 *   node tools/png-probe.mjs <png> --rows [--dark 140] [--region x,y,w,h]
 *   node tools/png-probe.mjs <png> --cols [--dark 140] [--region x,y,w,h]
 *   node tools/png-probe.mjs <png> --color r,g,b [--tol 12]
 *
 * 检测模式：
 *   默认    像素与左上角背景色不同即算内容（适合描边框、浅色块）
 *   --dark  亮度 < 阈值的像素算内容（适合深色文字/按钮）
 */
import fs from 'node:fs';
import zlib from 'node:zlib';

function decodePNG(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('不是 PNG');
  let pos = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat = [];
  let palette = null, trns = null;

  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'PLTE') palette = Buffer.from(data);
    else if (type === 'tRNS') trns = Buffer.from(data);
    else if (type === 'IDAT') idat.push(Buffer.from(data));
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  if (bitDepth !== 8) throw new Error('仅支持 8bit，实际 ' + bitDepth);
  if (interlace) throw new Error('不支持隔行');

  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
  if (!channels) throw new Error('未知 colorType ' + colorType);

  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = channels;
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);

  let rp = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[rp++];
    const line = raw.subarray(rp, rp + stride);
    rp += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev ? prev[x] : 0;
      const c = prev && x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[x] = v & 0xff;
    }
  }

  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0, n = width * height; i < n; i++) {
    let r, g, b, a = 255;
    if (colorType === 0) { r = g = b = out[i]; }
    else if (colorType === 2) { r = out[i * 3]; g = out[i * 3 + 1]; b = out[i * 3 + 2]; }
    else if (colorType === 3) {
      const idx = out[i];
      r = palette[idx * 3]; g = palette[idx * 3 + 1]; b = palette[idx * 3 + 2];
      if (trns && idx < trns.length) a = trns[idx];
    } else if (colorType === 4) { r = g = b = out[i * 2]; a = out[i * 2 + 1]; }
    else { r = out[i * 4]; g = out[i * 4 + 1]; b = out[i * 4 + 2]; a = out[i * 4 + 3]; }
    rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = a;
  }
  return { width, height, data: rgba };
}

const px = (img, x, y) => {
  const i = (y * img.width + x) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
};
const near = (a, b, tol) =>
  Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol && Math.abs(a[2] - b[2]) <= tol;
const lum = (p) => 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];

const args = process.argv.slice(2);
const file = args[0];
const has = (f) => args.includes(f);
const val = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };

const img = decodePNG(fs.readFileSync(file));
let rx = 0, ry = 0, rw = img.width, rh = img.height;
if (has('--region')) {
  const [x, y, w, h] = val('--region').split(',').map(Number);
  rx = x; ry = y; rw = w; rh = h;
}
const bg = px(img, 1, 1);
console.log(`图片 ${file.split('/').pop()}  ${img.width}x${img.height}  背景 rgb(${bg[0]},${bg[1]},${bg[2]})`);

const darkThr = has('--dark') ? Number(val('--dark')) : null;
const isContent = darkThr !== null
  ? (p) => lum(p) < darkThr
  : (p) => !near(p, bg, 10);

if (has('--color')) {
  const [r, g, b] = val('--color').split(',').map(Number);
  const tol = has('--tol') ? Number(val('--tol')) : 12;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, count = 0;
  for (let y = ry; y < Math.min(ry + rh, img.height); y++) {
    for (let x = rx; x < Math.min(rx + rw, img.width); x++) {
      if (near(px(img, x, y), [r, g, b], tol)) {
        count++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  console.log(`颜色 rgb(${r},${g},${b}) tol=${tol} 命中 ${count}px  x:[${minX},${maxX}] y:[${minY},${maxY}]  w=${maxX - minX + 1} h=${maxY - minY + 1}`);
  process.exit(0);
}

function segments(counts, getPos) {
  const out = [];
  let inSeg = false, s = 0;
  for (let i = 0; i < counts.length; i++) {
    const v = counts[i];
    if (v > 0 && !inSeg) { inSeg = true; s = getPos(i); }
    if ((v === 0 || i === counts.length - 1) && inSeg) {
      const e = getPos(v > 0 ? i : i - 1);
      out.push({ s, e });
      inSeg = false;
    }
  }
  return out;
}

if (has('--rows')) {
  const counts = [], mins = [], maxs = [];
  for (let y = ry; y < Math.min(ry + rh, img.height); y++) {
    let n = 0, mn = Infinity, mx = -Infinity;
    for (let x = rx; x < Math.min(rx + rw, img.width); x++) {
      if (isContent(px(img, x, y))) { n++; if (x < mn) mn = x; if (x > mx) mx = x; }
    }
    counts.push(n); mins.push(mn); maxs.push(mx);
  }
  const segs = segments(counts, (i) => ry + i);
  console.log('\n=== 行段 ===');
  for (const g of segs) {
    let mn = Infinity, mx = -Infinity, sum = 0;
    for (let y = g.s; y <= g.e; y++) {
      sum += counts[y - ry];
      if (mins[y - ry] !== Infinity) { mn = Math.min(mn, mins[y - ry]); mx = Math.max(mx, maxs[y - ry]); }
    }
    console.log(`y ${g.s}-${g.e}  h=${g.e - g.s + 1}  x=[${mn},${mx}]  ink=${sum}`);
  }
} else if (has('--cols')) {
  const counts = [];
  for (let x = rx; x < Math.min(rx + rw, img.width); x++) {
    let n = 0;
    for (let y = ry; y < Math.min(ry + rh, img.height); y++) {
      if (isContent(px(img, x, y))) n++;
    }
    counts.push(n);
  }
  const segs = segments(counts, (i) => rx + i);
  console.log('\n=== 列段 ===');
  for (const g of segs) {
    let sum = 0;
    for (let x = g.s; x <= g.e; x++) sum += counts[x - rx];
    console.log(`x ${g.s}-${g.e}  w=${g.e - g.s + 1}  ink=${sum}`);
  }
}

/* --scan: 打印某一列上每行的颜色变化（用于找边框） */
if (has('--scan')) {
  const col = Number(val('--scan'));
  const from = has('--from') ? Number(val('--from')) : 0;
  const to = has('--to') ? Number(val('--to')) : img.height;
  console.log(`\n=== 列 x=${col} 的颜色变化 (y ${from}-${to}) ===`);
  let prev = null;
  for (let y = from; y < Math.min(to, img.height); y++) {
    const p = px(img, col, y);
    const key = `${p[0]},${p[1]},${p[2]}`;
    if (key !== prev) {
      console.log(`y=${y}  rgb(${key})`);
      prev = key;
    }
  }
}
