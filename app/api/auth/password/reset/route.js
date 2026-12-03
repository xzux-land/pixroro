/**
 * POST /api/auth/password/reset
 * 忘记密码 → 短信验证 → 重置密码
 *
 * Body: { phone: string, code: string, password: string }
 *
 * 规范 [11-10]：密码修改后，账号自动保存，带到手机号输入框
 *   → 响应里回传 phone，前端直接带到登录框
 */

import { json, fail, readBody, isValidPhone, setSessionCookie } from '@/lib/server/api';
import {
  consumeCode, createSession, findUserByPhone, hashPassword, publicUser,
} from '@/lib/server/auth';
import { q } from '@/lib/server/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const { phone, code, password } = await readBody(req);

  if (!isValidPhone(phone)) {
    return fail('请输入正确的手机号码', 400);
  }
  if (!password || String(password).length < 8) {
    return fail('密码长度需为 8–24 位', 400);
  }

  const user = findUserByPhone(phone);
  if (!user) {
    // 该手机号还没注册过 —— 引导用户走注册流程，而不是丢一个 404
    return fail('该手机号尚未注册，请先用手机号验证码登录', 404, { notRegistered: true });
  }

  const check = consumeCode(phone, 'reset', code);
  if (!check.ok) {
    return fail(check.msg, 400);
  }

  const now = Date.now();
  q(
    'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
    hashPassword(password), now, user.id
  ).run();

  const fresh = findUserByPhone(phone);

  // 改密成功后直接签发会话，省得用户再登一次
  const token = createSession(user.id);
  const res = json({
    ok: true,
    message: '密码修改成功',
    token,
    user: publicUser(fresh),
    phone, // 前端带回手机号输入框
  });
  return setSessionCookie(res, token);
}
