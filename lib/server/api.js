/**
 * 认证 API 的公共工具
 */

import { NextResponse } from 'next/server';

export const COOKIE_NAME = 'pixro_session';

/** 统一 JSON 响应 */
export function json(data, status = 200) {
  return NextResponse.json(data, { status });
}

/** 错误响应 */
export function fail(msg, status = 400, extra = {}) {
  return NextResponse.json({ ok: false, message: msg, ...extra }, { status });
}

/** 读取请求体（容错 JSON 解析） */
export async function readBody(req) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

/** 手机号格式校验 */
export function isValidPhone(phone) {
  return /^1[3-9]\d{9}$/.test(String(phone || '').trim());
}

/** 从 Cookie 或 Authorization 头取 token */
export function readToken(req) {
  const auth = req.headers.get('authorization') || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  const cookie = req.headers.get('cookie') || '';
  const m = cookie.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

/** 设置会话 Cookie */
export function setSessionCookie(res, token, maxAgeSec = 30 * 24 * 3600) {
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeSec,
    secure: process.env.NODE_ENV === 'production',
  });
  return res;
}

export function clearSessionCookie(res) {
  res.cookies.set(COOKIE_NAME, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
