/**
 * POST /api/auth/password
 * 设置登录密码（弹窗「完成设置」调用）
 *
 * Body: { password: string }
 * 需要已登录（Cookie 或 Bearer token）
 *
 * 规范 [11-12]：点击跳过进入首页，后续在「我的-设置」里设置
 */

import { json, fail, readBody, readToken } from '@/lib/server/api';
import { getUserByToken, hashPassword, publicUser } from '@/lib/server/auth';
import { q } from '@/lib/server/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const token = readToken(req);
  const user = getUserByToken(token);
  if (!user) {
    return fail('登录状态已失效，请重新登录', 401);
  }

  const { password } = await readBody(req);
  if (!password || String(password).length < 8 || String(password).length > 24) {
    return fail('密码长度需为 8–24 位', 400);
  }

  const now = Date.now();
  q('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', hashPassword(password), now, user.id).run();

  const fresh = q('SELECT * FROM users WHERE id = ?', user.id).get();
  return json({
    ok: true,
    message: '密码设置成功',
    user: publicUser(fresh),
  });
}
