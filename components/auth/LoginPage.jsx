'use client';

/**
 * 登录 / 注册 页面
 *
 * 对应 Figma「Pathooon → 登录/注册」画板组（用户 2026-12-03 提供的 3 张窄屏稿）
 *
 * 三种状态（step）：
 *   main   手机号登录   标题 + 「手机号登录」标签 + 手机号 + 验证码/获取验证码
 *                      + 「登录/注册」按钮（3D IP 形象浮在按钮上）
 *                      + 「手机密码登录」切换入口
 *   pwd    手机密码登录 标题 + 「手机密码登录」标签 + 手机号 + 密码（带眼睛图标）
 *                      + 「登录」按钮 + 底部「手机验证码登录」/「忘记密码」
 *   reset  更改密码     标题 + 「更改密码」标签 + 手机号（已带出）+ 验证码/获取验证码
 *                      + 新密码（带眼睛图标）+「更改密码」按钮 +「返回登录」
 *
 * 三种状态共用的底部：
 *   「新用户可直接登录，注册登录即代表同意」+ 四个协议链接
 *
 * 规范：
 *  - [11-03] 手机号输入后默认保存，切换登录模式/找回密码都不清空
 *  - [11-10] 密码修改后，账号自动保存，带到手机号输入框
 *  - [11-12] 只有在设置密码后，才可以进行忘记密码操作
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from './AuthContext';

/* ---------------- 通用零件 ---------------- */

/**
 * 顶部错误提示（设计稿：白色圆角胶囊 + 红色实心圆感叹号 + 深灰文字）
 * 实测：胶囊底 #fff、图标 #ff6565、文字 #1c1c1c
 */
function TopBanner({ text }) {
  if (!text) return null;
  return (
    <div className="lg-banner" role="alert">
      <span className="lg-banner-dot">
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <rect x="1" y="1" width="22" height="22" rx="11" fill="#ff6565" />
          <rect x="11.4" y="6" width="1.8" height="8" rx="0.9" fill="#fff" />
          <circle cx="12.3" cy="17.2" r="1.1" fill="#fff" />
        </svg>
      </span>
      <span>{text}</span>
    </div>
  );
}

/**
 * 3D IP 形象（设计稿：浮在「登录/注册」按钮上，左下角出界）
 * 原型用渐变头像占位
 */
function IpAvatar() {
  return (
    <div className="lg-ip" aria-hidden="true">
      <div className="lg-ip-head" />
      <div className="lg-ip-body" />
    </div>
  );
}

/** 眼睛图标（带斜杠 = 隐藏态） */
function EyeIcon({ off }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="lg-eye">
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

/**
 * 底部协议区（设计稿：按钮下方两行小字，无勾选框）
 * 「注册登录即代表同意」——点登录即视为同意，不做勾选拦截
 */
const AGREEMENT_LINKS = [
  { key: 'service', label: '用户服务协议' },
  { key: 'privacy', label: '隐私政策' },
  { key: 'member', label: '会员服务协议' },
  { key: 'license', label: '授权许可协议' },
];

function AgreementRow() {
  return (
    <div className="lg-agreement">
      <span className="lg-notice">新用户可直接登录，注册登录即代表同意</span>
      <div className="lg-agreement-text">
        {AGREEMENT_LINKS.map((l, i) => (
          <span key={l.key} className="lg-agreement-item">
            {i > 0 && <span className="lg-agreement-sep">|</span>}
            <Link href="#">{l.label}</Link>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 状态一：手机号登录（手机号 + 验证码） ---------------- */

function PhoneCodeStep({ onNext, onSwitch }) {
  const {
    phone, savePhone, code, setCode,
    validatePhone, validateCode, fieldError,
    sendCode,
  } = useAuth();
  const [seconds, setSeconds] = useState(0);
  const [touched, setTouched] = useState(false);
  const [hint, setHint] = useState('');
  const timerRef = useRef(null);

  useEffect(() => () => clearInterval(timerRef.current), []);

  const requestCode = () => {
    if (seconds > 0) return;
    // 规范 [11-03]：先验证手机号，通过后才允许发验证码
    if (!validatePhone(phone)) return;
    const sent = sendCode();
    // 原型演示：直接展示验证码；真实项目由短信下发
    setHint(sent);
    setSeconds(60);
    timerRef.current = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) { clearInterval(timerRef.current); return 0; }
        return s - 1;
      });
    }, 1000);
  };

  const submit = () => {
    setTouched(true);
    if (!validatePhone(phone)) return;
    if (!validateCode(code)) return;
    onNext();
  };

  return (
    <>
      <h1 className="lg-title">欢迎使用Pixroro</h1>

      <div className="lg-label">手机号登录</div>

      <div className={`lg-input-wrap ${touched && fieldError.phone ? 'has-error' : ''}`}>
        <span className="lg-prefix">+86</span>
        <span className="lg-prefix-divider" />
        <input
          className="lg-input"
          type="tel"
          inputMode="numeric"
          maxLength={11}
          placeholder="输入手机号码"
          value={phone}
          onChange={(e) => savePhone(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
      </div>

      <div className="lg-code-row">
        <div className={`lg-input-wrap lg-code-wrap ${fieldError.code ? 'has-error' : ''}`}>
          <input
            className="lg-input"
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="输入验证码"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
        </div>
        <button type="button" className="lg-code-btn" onClick={requestCode} disabled={seconds > 0}>
          {seconds > 0 ? `${seconds}s` : '获取验证码'}
        </button>
      </div>

      {hint && <div className="lg-code-hint">演示环境验证码：{hint}</div>}

      <div className="lg-btn-ip">
        <button type="button" className="lg-primary" onClick={submit}>
          登录/注册
        </button>
        <IpAvatar />
      </div>

      {/* 切换到手机密码登录 */}
      <div className="lg-switch-row">
        <button type="button" className="lg-switch-link" onClick={onSwitch}>
          手机密码登录
        </button>
      </div>

      <AgreementRow />
    </>
  );
}

/* ---------------- 状态二：手机密码登录 ---------------- */

function PasswordStep({ onSwitch, onForgot }) {
  const {
    phone, savePhone,
    validatePhone, validateLoginPassword, fieldError,
  } = useAuth();
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [touched, setTouched] = useState(false);

  const submit = () => {
    setTouched(true);
    if (!validatePhone(phone)) return;
    if (!validateLoginPassword(password)) return;
    onSwitch('done');
  };

  return (
    <>
      <h1 className="lg-title">欢迎使用Pixroro</h1>

      <div className="lg-label">手机密码登录</div>

      <div className={`lg-input-wrap ${touched && fieldError.phone ? 'has-error' : ''}`}>
        <span className="lg-prefix">+86</span>
        <span className="lg-prefix-divider" />
        <input
          className="lg-input"
          type="tel"
          inputMode="numeric"
          maxLength={11}
          placeholder="输入手机号码"
          value={phone}
          onChange={(e) => savePhone(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
      </div>

      <div className={`lg-input-wrap lg-pwd-wrap ${fieldError.password ? 'has-error' : ''}`}>
        <input
          className="lg-input"
          type={showPwd ? 'text' : 'password'}
          placeholder="输入8–24位密码，至少包含1个大写/1个符号"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <button type="button"
          className="lg-eye-btn"
          onClick={() => setShowPwd((v) => !v)}
          tabIndex={-1}
          aria-label={showPwd ? '隐藏密码' : '显示密码'}
        >
          <EyeIcon off={!showPwd} />
        </button>
      </div>

      <button type="button" className="lg-primary" onClick={submit}>
        登录
      </button>

      {/* 切换方式 / 忘记密码 */}
      <div className="lg-switch-row lg-switch-row--split">
        <button type="button" className="lg-switch-link" onClick={() => onSwitch('main')}>
          手机验证码登录
        </button>
        <button type="button" className="lg-switch-link" onClick={onForgot}>
          忘记密码
        </button>
      </div>

      <AgreementRow />
    </>
  );
}

/* ---------------- 状态三：更改密码 ---------------- */

function ResetPasswordStep({ onBack, onDone }) {
  const {
    phone, savePhone, code, setCode,
    validateCode, validatePassword, fieldError, showToast, sendCode,
    saveLoginPassword,
  } = useAuth();
  const [password, setPassword] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [showPwd, setShowPwd] = useState(false);
  const [hint, setHint] = useState('');
  const timerRef = useRef(null);

  useEffect(() => () => clearInterval(timerRef.current), []);

  const isPhoneOk = (v) => /^1[3-9]\d{9}$/.test(String(v || '').trim());

  const requestCode = () => {
    if (seconds > 0) return;
    if (!isPhoneOk(phone)) {
      showToast('请输入正确的手机号码');
      return;
    }
    const sent = sendCode();
    setHint(sent);
    setSeconds(60);
    timerRef.current = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) { clearInterval(timerRef.current); return 0; }
        return s - 1;
      });
    }, 1000);
  };

  const submit = () => {
    if (!isPhoneOk(phone)) {
      showToast('请输入正确的手机号码');
      return;
    }
    if (!validateCode(code)) return;
    if (!validatePassword(password)) return;
    // 规范 [11-10]：密码修改后，账号自动保存，带到手机号输入框
    saveLoginPassword(password);
    onDone();
  };

  return (
    <>
      <h1 className="lg-title">欢迎使用Pixroro</h1>

      <div className="lg-label">更改密码</div>

      <div className="lg-input-wrap">
        <span className="lg-prefix">+86</span>
        <span className="lg-prefix-divider" />
        <input
          className="lg-input"
          type="tel"
          inputMode="numeric"
          maxLength={11}
          placeholder="输入手机号码"
          value={phone}
          onChange={(e) => savePhone(e.target.value.replace(/\D/g, ''))}
        />
      </div>

      <div className="lg-code-row">
        <div className={`lg-input-wrap lg-code-wrap ${fieldError.code ? 'has-error' : ''}`}>
          <input
            className="lg-input"
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="输入验证码"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
        </div>
        <button type="button" className="lg-code-btn" onClick={requestCode} disabled={seconds > 0}>
          {seconds > 0 ? `${seconds}s` : '获取验证码'}
        </button>
      </div>

      {hint && <div className="lg-code-hint">演示环境验证码：{hint}</div>}

      <div className={`lg-input-wrap lg-pwd-wrap lg-pwd-wrap--reset ${fieldError.password ? 'has-error' : ''}`}>
        <input
          className="lg-input"
          type={showPwd ? 'text' : 'password'}
          placeholder="输入8–24位密码，至少包含1个大写/1个符号"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <button type="button"
          className="lg-eye-btn"
          onClick={() => setShowPwd((v) => !v)}
          tabIndex={-1}
          aria-label={showPwd ? '隐藏密码' : '显示密码'}
        >
          <EyeIcon off={!showPwd} />
        </button>
      </div>

      <button type="button" className="lg-primary" onClick={submit}>
        更改密码
      </button>

      <button type="button" className="lg-link" onClick={onBack}>返回登录</button>

      <AgreementRow />
    </>
  );
}

/* ---------------- 主体 ---------------- */

export default function LoginPage() {
  const { step, setStep, completeLogin, toast, user, setNeedPassword } = useAuth();
  const router = useRouter();

  // 已登录则直接回首页
  useEffect(() => {
    if (user) router.replace('/');
  }, [user, router]);

  /**
   * 验证码登录成功 → 新账号需设置登录密码
   * 规范 [11-10]：验证码输入完成后，进入首页并提示用户去设置密码
   */
  const afterCodeLogin = () => {
    completeLogin({ isNewUser: true, hasPassword: false });
    setNeedPassword(true);
    router.push('/');
  };

  const body = (() => {
    if (step === 'pwd') {
      return (
        <PasswordStep
          onSwitch={(to) => {
            if (to === 'done') {
              completeLogin({ hasPassword: true });
              router.push('/');
            } else {
              setStep(to);
            }
          }}
          onForgot={() => setStep('reset')}
        />
      );
    }
    if (step === 'reset') {
      return (
        <ResetPasswordStep
          onBack={() => setStep('pwd')}
          onDone={() => {
            // 规范 [11-10]：密码修改后账号自动保存，带回手机号输入框
            setStep('pwd');
          }}
        />
      );
    }
    return <PhoneCodeStep onNext={afterCodeLogin} onSwitch={() => setStep('pwd')} />;
  })();

  return (
    <div className="login-page">
      <div className="login-bg" />
      <div className="login-card">
        <TopBanner text={toast} />
        <div className="login-form">{body}</div>
      </div>
    </div>
  );
}
