'use client';

/**
 * 「设置登录密码」弹窗
 *
 * 设计依据：Figma「Pathooon → 设置登录密码」画板（用户 2026-12-01 提供截图）
 *
 * 规格（按 1660×978 截图逐像素测量）：
 *   弹窗      白色大圆角卡片，左下角定位；圆角 ≈ 24px
 *   标题      「设置登录密码」#1c1c1c，字号 ≈ 34px/700
 *   副标题    「设置密码后，下次可使用手机号和密码快捷登录」#a4a4a4，≈ 24px
 *   右上角    「跳过」深灰 #606060，无下划线
 *   输入框①   placeholder「输入8–24位密码，至少包含1个大写/1个符号」
 *   输入框②   同上（第二个密码框）
 *   眼睛图标   灰色 #6d6d6d，带斜杠（隐藏态）
 *   按钮      「完成设置」黑色 #1c1c1c，圆角 ≈ 12px
 *
 * 规范 [11-10]：验证码输入完成后，进入首页并提示用户去设置密码
 * 规范 [11-12]：点击跳过进入首页，后续如果想输入密码时，需要在「我的-设置」里进行设置
 */

import { useRef, useState } from 'react';

/** 密码强度校验：8–24 位，至少包含 1 个大写字母和 1 个符号 */
export function checkPasswordStrength(pwd) {
  const v = String(pwd || '');
  if (v.length < 8 || v.length > 24) return '密码长度需为 8–24 位';
  if (!/[A-Z]/.test(v)) return '密码至少需包含 1 个大写字母';
  if (!/[^A-Za-z0-9]/.test(v)) return '密码至少需包含 1 个符号';
  return '';
}

function EyeIcon({ off }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className={off ? 'pw-eye is-off' : 'pw-eye'}>
      <path
        d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      {off && <path d="M4 20 20 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
    </svg>
  );
}

export default function SetPasswordModal({ onComplete, onSkip }) {
  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [show1, setShow1] = useState(false);
  const [show2, setShow2] = useState(false);
  const [error, setError] = useState('');
  const pwdRef = useRef(null);

  const submit = async () => {
    const strength = checkPasswordStrength(pwd);
    if (strength) { setError(strength); return; }
    if (pwd !== pwd2) { setError('两次输入的密码不一致'); return; }
    setError('');
    const res = await onComplete(pwd);
    // 后端返回失败时保留弹窗，显示错误
    if (res && res.ok === false) setError(res.msg || '密码设置失败');
  };

  return (
    <div className="pw-modal-mask">
      <div className="pw-modal" role="dialog" aria-modal="true" aria-label="设置登录密码">
        <button className="pw-skip" onClick={onSkip}>跳过</button>

        <h2 className="pw-title">设置登录密码</h2>
        <p className="pw-subtitle">设置密码后，下次可使用手机号和密码快捷登录</p>

        <div className="pw-field">
          <input
            ref={pwdRef}
            className="pw-input"
            type={show1 ? 'text' : 'password'}
            placeholder="输入8–24位密码，至少包含1个大写/1个符号"
            value={pwd}
            onChange={(e) => { setPwd(e.target.value); setError(''); }}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
          <button className="pw-eye-btn" onClick={() => setShow1((v) => !v)} tabIndex={-1} aria-label={show1 ? '隐藏密码' : '显示密码'}>
            <EyeIcon off={!show1} />
          </button>
        </div>

        <div className="pw-field">
          <input
            className="pw-input"
            type={show2 ? 'text' : 'password'}
            placeholder="输入8–24位密码，至少包含1个大写/1个符号"
            value={pwd2}
            onChange={(e) => { setPwd2(e.target.value); setError(''); }}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
          <button className="pw-eye-btn" onClick={() => setShow2((v) => !v)} tabIndex={-1} aria-label={show2 ? '隐藏密码' : '显示密码'}>
            <EyeIcon off={!show2} />
          </button>
        </div>

        {error && <div className="pw-error">{error}</div>}

        <button className="pw-submit" onClick={submit}>完成设置</button>
      </div>
    </div>
  );
}
