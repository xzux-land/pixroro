'use client';

/**
 * 登录/注册状态管理
 *
 * 设计依据：Figma「Pathooon → 登录/注册（第一次）」画板
 *          node-id 2557-1970（1920×1080 桌面画板）
 *
 * 该画板的结构（逐像素核对过）：
 *   标题「欢迎使用Pixroro」 → 标签「手机号登录」
 *   → 手机号输入框（+86 ｜ 输入手机号码）
 *   → 验证码输入框（输入验证码） + 「获取验证码」按钮（同一行）
 *   → 黑色「登录/注册」按钮（3D IP 形象浮在按钮上）
 *   → 「手机密码登录」切换入口
 *   → 「新用户可直接登录，注册登录即代表同意」
 *   → 协议链接行：用户服务协议 | 隐私政策 | 会员服务协议 | 授权许可协议
 *
 * 两种登录方式（用户 2026-12-03 补充的设计稿）：
 *   A. 手机号登录（手机号 + 验证码）—— 首次注册走这条
 *   B. 手机密码登录（手机号 + 密码）—— 底部「手机验证码登录」切回 A
 *      └─ 底部右侧「忘记密码」→ 更改密码页（手机号已带出 + 验证码 + 新密码）
 *
 * 相关规范（Figma 评论原文）：
 *  - [11-03] 手机号输入后，默认保存 / 不管是切换登录模式、找回密码等
 *  - [11-03] 点击按钮后，显示"请输入正确的手机号码"，参考手机号输入 toast 提示
 *  - [11-03] 验证码输入错误提示：验证码输入错误
 *  - [11-10] 验证码输入完成后，进入首页并提示用户去设置密码
 *  - [11-10] 密码修改后，账号自动保存，带到手机号输入框
 *  - [11-12] 只有在设置密码后，才可以进行忘记密码操作
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'pixro_login_state';

const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用');
  return ctx;
}

/** 手机号脱敏：138****8000 */
export function maskPhone(phone) {
  const s = String(phone || '');
  if (s.length < 7) return s;
  return `${s.slice(0, 3)}****${s.slice(-4)}`;
}

/** 昵称默认取脱敏手机号 */
export function defaultNickname(phone) {
  return maskPhone(phone);
}

/** 手机号格式校验：中国大陆 11 位 */
export function isValidPhone(phone) {
  return /^1[3-9]\d{9}$/.test(String(phone || '').trim());
}

export function AuthProvider({ children }) {
  // 步骤：main（手机号+验证码）→ pwd（手机号+密码）→ reset（更改密码）
  const [step, setStep] = useState('main');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState(null);
  // 已设置的登录密码（演示环境本地保存；真实项目由服务端保管）
  const [loginPassword, setLoginPassword] = useState('');
  const [user, setUser] = useState(null); // 登录成功后的用户信息
  // 新注册账号首次登录 → 需要弹出「设置登录密码」弹窗（规范 [11-10]）
  // 用 localStorage 持久化：登录页跳转首页会整页刷新，内存态会丢
  const [needPassword, setNeedPasswordState] = useState(false);

  const setNeedPassword = useCallback((v) => {
    setNeedPasswordState(v);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const prev = raw ? JSON.parse(raw) : {};
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prev, needPassword: Boolean(v) }));
    } catch {
      /* ignore */
    }
  }, []);
  const [toast, setToast] = useState('');
  const [fieldError, setFieldError] = useState({}); // { phone, code }

  // 恢复上次登录态
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      // 规范 [11-03]：手机号输入后默认保存 —— 即使已退出登录，切换回登录页仍保留
      if (saved.phone) setPhone(saved.phone);
      if (saved.nickname) setNickname(saved.nickname);
      if (saved.loginPassword) setLoginPassword(saved.loginPassword);
      if (saved.user) {
        setUser(saved.user);
        setAvatar(saved.avatar || null);
      }
      if (saved.needPassword) setNeedPasswordState(true);
    } catch {
      /* 忽略解析错误 */
    }
  }, []);

  /** 顶部提示条（设计稿：错误时显示白色胶囊 + 红色感叹号） */
  const showToast = useCallback((msg) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  /** 规范 [11-03]：手机号输入后默认保存，切换登录模式/找回密码等都不清空 */
  const savePhone = useCallback((value) => {
    setPhone(value);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const prev = raw ? JSON.parse(raw) : {};
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prev, phone: value }));
    } catch {
      /* localStorage 不可用时忽略 */
    }
  }, []);

  const clearErrors = useCallback(() => setFieldError({}), []);

  /** 手机号格式错误 → "请输入正确的手机号码"（设计稿错误胶囊文案） */
  const validatePhone = useCallback(
    (value) => {
      if (!isValidPhone(value)) {
        setFieldError((e) => ({ ...e, phone: '请输入正确的手机号码' }));
        showToast('请输入正确的手机号码');
        return false;
      }
      setFieldError((e) => ({ ...e, phone: undefined }));
      return true;
    },
    [showToast]
  );

  /** 验证码错误提示（设计稿文案：「验证码错误」）
   *  演示环境用本地下发的验证码做比对（真实项目走服务端校验）。
   *  注意：只查格式是错的 —— 任意 6 位数字都能通过，等于没校验。
   */
  const [sentCode, setSentCode] = useState('');

  const sendCode = useCallback(() => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setSentCode(code);
    return code;
  }, []);

  const validateCode = useCallback(
    (value) => {
      const v = String(value || '').trim();
      if (!/^\d{6}$/.test(v) || (sentCode && v !== sentCode)) {
        setFieldError((e) => ({ ...e, code: '验证码错误' }));
        showToast('验证码错误');
        return false;
      }
      setFieldError((e) => ({ ...e, code: undefined }));
      return true;
    },
    [showToast, sentCode]
  );

  /** 密码强度校验：8–24 位，至少包含 1 个大写字母和 1 个符号 */
  const validatePassword = useCallback(
    (value) => {
      const v = String(value || '');
      let msg = '';
      if (v.length < 8 || v.length > 24) msg = '密码长度需为 8–24 位';
      else if (!/[A-Z]/.test(v)) msg = '密码至少需包含 1 个大写字母';
      else if (!/[^A-Za-z0-9]/.test(v)) msg = '密码至少需包含 1 个符号';
      if (msg) {
        setFieldError((e) => ({ ...e, password: msg }));
        showToast(msg);
        return false;
      }
      setFieldError((e) => ({ ...e, password: undefined }));
      return true;
    },
    [showToast]
  );

  /** 密码登录校验 */
  const validateLoginPassword = useCallback(
    (value) => {
      if (!validatePassword(value)) return false;
      if (loginPassword && value !== loginPassword) {
        setFieldError((e) => ({ ...e, password: '密码错误' }));
        showToast('密码错误');
        return false;
      }
      return true;
    },
    [validatePassword, loginPassword, showToast]
  );

  /**
   * 设置登录密码（弹窗「完成设置」或「更改密码」页提交时调用）
   * 规范 [11-10]：密码修改后，账号自动保存，带到手机号输入框
   */
  const saveLoginPassword = useCallback(
    (value) => {
      setLoginPassword(value);
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const prev = raw ? JSON.parse(raw) : {};
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prev, loginPassword: value }));
      } catch {
        /* ignore */
      }
    },
    []
  );

  /** 完成登录，写入本地登录态 */
  const completeLogin = useCallback(
    (extra = {}) => {
      const finalNickname = nickname || defaultNickname(phone);
      const nextUser = {
        phone,
        nickname: finalNickname,
        avatar,
        ...extra,
      };
      setUser(nextUser);
      setNickname(finalNickname);
      try {
        // 保留已有字段（如 needPassword），不要整对象覆盖
        const raw = localStorage.getItem(STORAGE_KEY);
        const prev = raw ? JSON.parse(raw) : {};
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...prev, user: nextUser, phone, nickname: finalNickname, avatar })
        );
      } catch {
        /* ignore */
      }
    },
    [phone, nickname, avatar]
  );

  /** 退出登录：清空登录态并回到登录页 */
  const logout = useCallback(() => {
    setUser(null);
    setStep('main');
    setCode('');
    setFieldError({});
    setNeedPassword(false);
    try {
      // 规范 [11-03]：手机号默认保存 —— 退出登录只清身份，手机号/昵称保留
      const raw = localStorage.getItem(STORAGE_KEY);
      const prev = raw ? JSON.parse(raw) : {};
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ phone: prev.phone || phone, nickname: prev.nickname || nickname })
      );
    } catch {
      /* ignore */
    }
    // 回到登录页（AuthProvider 在根布局，拿不到 useRouter，这里直接跳转）
    if (typeof window !== 'undefined') window.location.href = '/login';
  }, [phone, nickname]);

  const value = useMemo(
    () => ({
      step,
      setStep,
      phone,
      savePhone,
      code,
      setCode,
      nickname,
      setNickname,
      avatar,
      setAvatar,
      loginPassword,
      saveLoginPassword,
      validatePassword,
      validateLoginPassword,
      user,
      needPassword,
      setNeedPassword,
      completeLogin,
      logout,
      toast,
      showToast,
      fieldError,
      clearErrors,
      validatePhone,
      validateCode,
      sendCode,
      sentCode,
      hasPassword: Boolean(user?.hasPassword),
    }),
    [
      step, phone, savePhone, code, nickname, avatar, loginPassword, user, needPassword, setNeedPassword,
      completeLogin, logout, toast, showToast, fieldError, clearErrors,
      validatePhone, validateCode, validatePassword, validateLoginPassword,
      saveLoginPassword, sendCode, sentCode,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
