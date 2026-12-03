/**
 * POST /api/auth/sms/send
 * 下发短信验证码
 *
 * Body: { phone: string, scene?: 'login' | 'reset' }
 *
 * ⚠️ 演示环境：验证码直接返回在响应里（devCode）。
 *    生产环境必须移除该字段，改为对接短信服务商。
 */

import { json, fail, readBody, isValidPhone } from '@/lib/server/api';
import { canResend, issueCode } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const { phone, scene = 'login' } = await readBody(req);

  if (!isValidPhone(phone)) {
    return fail('请输入正确的手机号码', 400);
  }
  if (!['login', 'reset'].includes(scene)) {
    return fail('非法的验证码用途', 400);
  }

  // 频率限制：同一手机号 60 秒内只能发一次
  const gate = canResend(phone, scene);
  if (!gate.ok) {
    return fail(`请 ${gate.remain} 秒后再试`, 429, { remain: gate.remain });
  }

  const code = issueCode(phone, scene);

  // 演示环境直接回传验证码，方便验收；生产环境删除此行
  const isDev = process.env.NODE_ENV !== 'production' || process.env.PIXRO_EXPOSE_CODE === '1';

  return json({
    ok: true,
    message: '验证码已发送',
    ...(isDev ? { devCode: code } : {}),
  });
}
