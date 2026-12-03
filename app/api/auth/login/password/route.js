/**
 * POST /api/auth/login/password
 * 手机号 + 密码登录
 *
 * Body: { phone: string, password: string }
 */

import { json, fail, readBody, isValidPhone, setSessionCookie } from '@/lib/server/api';
import { createSession, findUserByPhone, publicUser, verifyPassword } from '@/lib/server/auth';
import { q } from '@/lib/server/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const { phone, password } = await readBody(req);

  if (!isValidPhone(phone)) {
    return fail('请输入正确的手机号码', 400);
  }
  if (!password) {
    return fail('请输入正确密码', 400);
  }

  const user = findUserByPhone(phone);
  if (!user) {
    // 不暴露"用户不存在"，统一按密码错误提示，避免账号枚举
    return fail('密码错误', 401);
  }
  if (!user.password_hash) {
    // 该账号是用验证码注册的，还没设过密码
    return fail('该账号尚未设置密码，请使用验证码登录', 400, { needCodeLogin: true });
  }
  if (!verifyPassword(password, user.password_hash)) {
    return fail('密码错误', 401);
  }

  const now = Date.now();
  q('UPDATE users SET last_login_at = ? WHERE id = ?', now, user.id).run();

  const token = createSession(user.id);
  const res = json({
    ok: true,
    message: '登录成功',
    token,
    user: publicUser(user),
    isNewUser: false,
    needPassword: false,
  });
  return setSessionCookie(res, token);
}
