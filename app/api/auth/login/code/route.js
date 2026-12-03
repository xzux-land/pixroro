/**
 * POST /api/auth/login/code
 * 手机号 + 验证码登录（未注册则自动注册）
 *
 * Body: { phone: string, code: string }
 *
 * 规范 [11-10]：验证码输入完成后，进入首页并提示用户去设置密码
 *   → 响应里 isNewUser=true 表示需要弹「设置登录密码」
 */

import { json, fail, readBody, isValidPhone, setSessionCookie } from '@/lib/server/api';
import { consumeCode, createSession, findUserByPhone, maskPhone, publicUser } from '@/lib/server/auth';
import { q } from '@/lib/server/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const { phone, code } = await readBody(req);

  if (!isValidPhone(phone)) {
    return fail('请输入正确的手机号码', 400);
  }

  const check = consumeCode(phone, 'login', code);
  if (!check.ok) {
    return fail(check.msg, 400);
  }

  const now = Date.now();
  let user = findUserByPhone(phone);
  let isNewUser = false;

  if (!user) {
    // 新用户：自动注册，未设密码
    isNewUser = true;
    const info = q(
      `INSERT INTO users (phone, password_hash, nickname, avatar, created_at, updated_at, last_login_at)
       VALUES (?, NULL, ?, NULL, ?, ?, ?)`,
      phone, maskPhone(phone), now, now, now
    ).run();
    user = findUserByPhone(phone);
    void info;
  } else {
    q('UPDATE users SET last_login_at = ? WHERE id = ?', now, user.id).run();
    user.last_login_at = now;
  }

  const token = createSession(user.id);
  const res = json({
    ok: true,
    message: '登录成功',
    token,
    user: publicUser(user),
    isNewUser,
    needPassword: isNewUser && !user.password_hash,
  });
  return setSessionCookie(res, token);
}
