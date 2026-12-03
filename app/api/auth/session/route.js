/**
 * GET  /api/auth/me    获取当前登录用户
 * POST /api/auth/logout 退出登录
 */

import { json, fail, readToken, setSessionCookie, clearSessionCookie } from '@/lib/server/api';
import { destroySession, getUserByToken, publicUser } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req) {
  const token = readToken(req);
  const user = getUserByToken(token);
  if (!user) {
    return json({ ok: true, user: null });
  }
  return json({ ok: true, user: publicUser(user) });
}

export async function POST(req) {
  const token = readToken(req);
  destroySession(token);
  return clearSessionCookie(json({ ok: true, message: '已退出登录' }));
}

export function PUT() {
  return fail('方法不支持', 405);
}
