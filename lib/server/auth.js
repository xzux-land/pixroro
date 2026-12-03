/**
 * 认证核心逻辑
 *
 * 零第三方依赖：
 *   - 密码哈希：node:crypto 的 scrypt（N=16384, 8字节盐, 64字节密钥）
 *   - token：node:crypto 的 randomBytes(32) + base64url
 *   - 验证码：node:crypto 的 randomInt(100000, 1000000)
 */

import crypto from 'node:crypto';
import { q } from './db';

/* ---------------- 常量 ---------------- */

export const CODE_TTL_MS = 5 * 60 * 1000;        // 验证码有效期 5 分钟
export const SESSION_TTL_MS = 30 * 24 * 3600 * 1000; // 会话有效期 30 天
export const CODE_RESEND_INTERVAL_MS = 60 * 1000;  // 同一手机号重发间隔 60 秒
export const CODE_MAX_ATTEMPTS = 5;                // 单条验证码最多尝试次数

/* ---------------- 密码 ---------------- */

/**
 * 生成密码哈希
 * @returns {string} 格式 `scrypt$N$r$p$salt$hash`，全部 base64url
 */
export function hashPassword(password) {
  const N = 16384, r = 8, p = 1;
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 64, { N, r, p, maxmem: 64 * 1024 * 1024 });
  return ['scrypt', N, r, p, salt.toString('base64url'), hash.toString('base64url')].join('$');
}

/** 校验密码（用 timingSafeEqual 防时序攻击） */
export function verifyPassword(password, stored) {
  if (!stored) return false;
  const parts = String(stored).split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, n, r, p, saltB64, hashB64] = parts;
  const salt = Buffer.from(saltB64, 'base64url');
  const expected = Buffer.from(hashB64, 'base64url');
  const actual = crypto.scryptSync(String(password), salt, expected.length, {
    N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024,
  });
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/* ---------------- 验证码 ---------------- */

export function generateCode() {
  return String(crypto.randomInt(100000, 1000000));
}

/** 检查是否允许重发（距上次发送不足 60 秒则拒绝） */
export function canResend(phone, scene) {
  const row = q(
    'SELECT created_at FROM sms_codes WHERE phone = ? AND scene = ? ORDER BY created_at DESC LIMIT 1',
    phone, scene
  ).get();
  if (!row) return { ok: true, remain: 0 };
  const elapsed = Date.now() - Number(row.created_at);
  if (elapsed < CODE_RESEND_INTERVAL_MS) {
    return { ok: false, remain: Math.ceil((CODE_RESEND_INTERVAL_MS - elapsed) / 1000) };
  }
  return { ok: true, remain: 0 };
}

/** 下发验证码（同一手机号+场景的旧验证码作废） */
export function issueCode(phone, scene, code = generateCode()) {
  const now = Date.now();
  q('UPDATE sms_codes SET used_at = ? WHERE phone = ? AND scene = ? AND used_at IS NULL', now, phone, scene).run();
  q(
    'INSERT INTO sms_codes (phone, code, scene, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
    phone, code, scene, now + CODE_TTL_MS, now
  ).run();
  return code;
}

/**
 * 校验并消费验证码
 * @returns {{ok: boolean, msg?: string}}
 */
export function consumeCode(phone, scene, input) {
  const v = String(input || '').trim();
  if (!/^\d{6}$/.test(v)) return { ok: false, msg: '验证码错误' };

  const row = q(
    'SELECT * FROM sms_codes WHERE phone = ? AND scene = ? AND used_at IS NULL ORDER BY created_at DESC LIMIT 1',
    phone, scene
  ).get();

  if (!row) return { ok: false, msg: '验证码错误' };
  if (Number(row.expires_at) < Date.now()) return { ok: false, msg: '验证码已过期' };

  // 常量时间比较，防时序侧信道
  const a = Buffer.from(String(row.code));
  const b = Buffer.from(v);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    // 失败计数：超过上限直接作废，防止暴力枚举
    const attempts = Number(q(
      'SELECT COUNT(*) AS c FROM sms_codes WHERE phone = ? AND scene = ? AND used_at IS NULL',
      phone, scene
    ).get()?.c || 0);
    if (attempts >= CODE_MAX_ATTEMPTS) {
      q('UPDATE sms_codes SET used_at = ? WHERE phone = ? AND scene = ? AND used_at IS NULL', Date.now(), phone, scene).run();
      return { ok: false, msg: '验证码错误次数过多，请重新获取' };
    }
    return { ok: false, msg: '验证码错误' };
  }

  q('UPDATE sms_codes SET used_at = ? WHERE id = ?', Date.now(), row.id).run();
  return { ok: true };
}

/* ---------------- 会话 ---------------- */

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  q(
    'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    token, userId, now + SESSION_TTL_MS, now
  ).run();
  return token;
}

export function getUserByToken(token) {
  if (!token) return null;
  const row = q(
    `SELECT u.* FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > ?`,
    token, Date.now()
  ).get();
  return row || null;
}

export function destroySession(token) {
  if (token) q('DELETE FROM sessions WHERE token = ?', token).run();
}

/* ---------------- 用户 ---------------- */

export function findUserByPhone(phone) {
  return q('SELECT * FROM users WHERE phone = ?', phone).get() || null;
}

/** 昵称默认取脱敏手机号 */
export function maskPhone(phone) {
  const s = String(phone || '');
  if (s.length < 7) return s;
  return `${s.slice(0, 3)}****${s.slice(-4)}`;
}

/** 脱敏后的用户信息（对外输出，不含 password_hash） */
export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    phone: user.phone,
    nickname: user.nickname || maskPhone(user.phone),
    avatar: user.avatar || null,
    hasPassword: Boolean(user.password_hash),
    createdAt: user.created_at,
  };
}
