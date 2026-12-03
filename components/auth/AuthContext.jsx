'use client';

/**
 * 登录/注册状态管理
 *
 * 数据来源：真实后端 API（app/api/auth/*）
 *   - POST /api/auth/sms/send       发短信验证码
 *   - POST /api/auth/login/code     手机号 + 验证码登录（未注册自动注册）
 *   - POST /api/auth/login/password 手机号 + 密码登录
 *   - POST /api/auth/password/reset 忘记密码 → 重置
 *   - POST /api/auth/password       设置登录密码
 *   - GET/POST /api/auth/session    查询当前用户 / 退出登录
 *
 * 会话用 HttpOnly Cookie 承载 token，前端不直接接触 token。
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
import { useMessage } from '../MessageProvider';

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
  const [user, setUser] = useState(null); // 登录成功后的用户信息
  // 新注册账号首次登录 → 需要弹出「设置登录密码」弹窗（规范 [11-10]）
  const [needPassword, setNeedPasswordState] = useState(false);
  const [fieldError, setFieldError] = useState({}); // { phone, code, password }
  const [loading, setLoading] = useState(false);

  // 全局消息层（参考 antd message）：独立图层，不挤动页面内容
  const message = useMessage();

  const setNeedPassword = useCallback((v) => {
    setNeedPasswordState(v);
  }, []);

  /**
   * 启动时恢复会话
   * 优先用 Cookie 里的 token 问后端要用户信息；失败则退回本地保存的手机号。
   */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      // 先恢复本地保存的手机号（规范 [11-03]：切换登录方式/找回密码都不清空）
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved.phone) setPhone(saved.phone);
        }
      } catch { /* ignore */ }

      // 再问后端当前是否已登录
      try {
        const r = await fetch('/api/auth/session', { credentials: 'include' });
        const data = await r.json();
        if (!cancelled && data?.user) {
          setUser(data.user);
          setNickname(data.user.nickname || '');
          setAvatar(data.user.avatar || null);
          if (data.user.phone) setPhone(data.user.phone);
        }
      } catch {
        /* 后端不可用时保持未登录态 */
      }
    })();
    return () => { cancelled = true; };
  }, []);

  /**
   * 顶部提示（设计稿：错误时显示白色胶囊 + 红色感叹号）
   * 走全局消息层 —— 与当前页面不在同一图层，不会把表单往下挤。
   */
  const showToast = useCallback((msg) => {
    message.error(msg);
  }, [message]);

  /** 成功提示：白色胶囊 + 绿色对勾 */
  const showSuccess = useCallback((msg) => {
    message.success(msg);
  }, [message]);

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

  /**
   * 发送短信验证码
   * @param scene 'login' 登录/注册 | 'reset' 忘记密码
   * @returns {Promise<{ok:boolean, code?:string, msg?:string}>}
   */
  const sendCode = useCallback(
    async (scene = 'login') => {
      if (!isValidPhone(phone)) {
        setFieldError((e) => ({ ...e, phone: '请输入正确的手机号码' }));
        showToast('请输入正确的手机号码');
        return { ok: false };
      }
      setLoading(true);
      try {
        const r = await fetch('/api/auth/sms/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ phone, scene }),
        });
        const data = await r.json();
        if (!r.ok || !data.ok) {
          showToast(data.message || '验证码发送失败');
          return { ok: false, msg: data.message };
        }
        return { ok: true, code: data.devCode };
      } catch {
        showToast('网络异常，请稍后再试');
        return { ok: false, msg: '网络异常' };
      } finally {
        setLoading(false);
      }
    },
    [phone, showToast]
  );

  /** 验证码格式校验（真正的正确性由后端校验） */
  const validateCode = useCallback(
    (value) => {
      if (!/^\d{6}$/.test(String(value || '').trim())) {
        setFieldError((e) => ({ ...e, code: '验证码错误' }));
        showToast('验证码错误');
        return false;
      }
      setFieldError((e) => ({ ...e, code: undefined }));
      return true;
    },
    [showToast]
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

  /**
   * 设置登录密码（弹窗「完成设置」调用）→ POST /api/auth/password
   * 规范 [11-10]：密码修改后，账号自动保存
   */
  const saveLoginPassword = useCallback(
    async (value) => {
      if (!validatePassword(value)) return { ok: false };
      setLoading(true);
      try {
        const r = await fetch('/api/auth/password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ password: value }),
        });
        const data = await r.json();
        if (!r.ok || !data.ok) {
          showToast(data.message || '密码设置失败');
          return { ok: false, msg: data.message };
        }
        if (data.user) setUser(data.user);
        return { ok: true };
      } catch {
        showToast('网络异常，请稍后再试');
        return { ok: false, msg: '网络异常' };
      } finally {
        setLoading(false);
      }
    },
    [validatePassword, showToast]
  );

  /** 完成登录，写入本地登录态 */
  /**
   * 登录成功后写入前端状态
   * @param serverUser 后端返回的用户信息
   */
  const applySession = useCallback((serverUser) => {
    if (!serverUser) return;
    setUser(serverUser);
    setNickname(serverUser.nickname || defaultNickname(serverUser.phone));
    setAvatar(serverUser.avatar || null);
    if (serverUser.phone) setPhone(serverUser.phone);
  }, []);

  /**
   * 验证码登录 / 注册
   * 规范 [11-10]：新账号登录后提示去设置登录密码
   * @returns {Promise<{ok:boolean, isNewUser?:boolean, needPassword?:boolean}>}
   */
  const loginWithCode = useCallback(
    async (codeValue) => {
      if (!validatePhone(phone)) return { ok: false };
      if (!validateCode(codeValue)) return { ok: false };
      setLoading(true);
      try {
        const r = await fetch('/api/auth/login/code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ phone, code: codeValue }),
        });
        const data = await r.json();
        if (!r.ok || !data.ok) {
          setFieldError((e) => ({ ...e, code: data.message || '验证码错误' }));
          showToast(data.message || '验证码错误');
          return { ok: false, msg: data.message };
        }
        applySession(data.user);
        setNeedPasswordState(Boolean(data.needPassword));
        return { ok: true, isNewUser: data.isNewUser, needPassword: data.needPassword };
      } catch {
        showToast('网络异常，请稍后再试');
        return { ok: false, msg: '网络异常' };
      } finally {
        setLoading(false);
      }
    },
    [phone, validatePhone, validateCode, showToast, applySession]
  );

  /**
   * 密码登录
   */
  const loginWithPassword = useCallback(
    async (password) => {
      if (!validatePhone(phone)) return { ok: false };
      if (!validatePassword(password)) return { ok: false };
      setLoading(true);
      try {
        const r = await fetch('/api/auth/login/password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ phone, password }),
        });
        const data = await r.json();
        if (!r.ok || !data.ok) {
          setFieldError((e) => ({ ...e, password: data.message || '密码错误' }));
          showToast(data.message || '密码错误');
          return { ok: false, msg: data.message, needCodeLogin: data.needCodeLogin };
        }
        applySession(data.user);
        setNeedPasswordState(false);
        return { ok: true };
      } catch {
        showToast('网络异常，请稍后再试');
        return { ok: false, msg: '网络异常' };
      } finally {
        setLoading(false);
      }
    },
    [phone, validatePhone, validatePassword, showToast, applySession]
  );

  /**
   * 忘记密码 → 短信验证 → 重置密码
   * 规范 [11-10]：密码修改后，账号自动保存，带到手机号输入框
   */
  const resetPassword = useCallback(
    async (codeValue, password) => {
      if (!isValidPhone(phone)) {
        showToast('请输入正确的手机号码');
        return { ok: false };
      }
      if (!validatePassword(password)) return { ok: false };
      setLoading(true);
      try {
        const r = await fetch('/api/auth/password/reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ phone, code: codeValue, password }),
        });
        const data = await r.json();
        if (!r.ok || !data.ok) {
          setFieldError((e) => ({ ...e, code: data.message || '验证码错误' }));
          showToast(data.message || '验证码错误');
          return { ok: false, msg: data.message };
        }
        // 改密成功后回到登录页，用新密码登录
        // （不写入 user 态，否则 LoginPage 会直接跳首页）
        if (data.phone) setPhone(data.phone);
        try {
          await fetch('/api/auth/session', { method: 'POST', credentials: 'include' });
        } catch { /* ignore */ }
        setUser(null);
        // 成功提示走全局消息层（与表单不在同一图层）
        showSuccess('密码修改成功，请使用新密码登录');
        return { ok: true };
      } catch {
        showToast('网络异常，请稍后再试');
        return { ok: false, msg: '网络异常' };
      } finally {
        setLoading(false);
      }
    },
    [phone, validatePassword, showToast, showSuccess, applySession]
  );

  /** 退出登录：通知后端销毁会话，清空本地状态并回到登录页 */
  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/session', { method: 'POST', credentials: 'include' });
    } catch {
      /* 后端不可用也照常清本地态 */
    }
    setUser(null);
    setStep('main');
    setCode('');
    setFieldError({});
    setNeedPassword(false);
    try {
      // 规范 [11-03]：手机号默认保存 —— 退出登录只清身份，手机号保留
      const raw = localStorage.getItem(STORAGE_KEY);
      const prev = raw ? JSON.parse(raw) : {};
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ phone: prev.phone || phone }));
    } catch {
      /* ignore */
    }
    // 回到登录页（AuthProvider 在根布局，拿不到 useRouter，这里直接跳转）
    if (typeof window !== 'undefined') window.location.href = '/login';
  }, [phone]);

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
      saveLoginPassword,
      validatePassword,
      user,
      needPassword,
      setNeedPassword,
      applySession,
      loginWithCode,
      loginWithPassword,
      resetPassword,
      logout,
      loading,
      showToast,
      showSuccess,
      fieldError,
      clearErrors,
      validatePhone,
      validateCode,
      sendCode,
      hasPassword: Boolean(user?.hasPassword),
    }),
    [
      step, phone, savePhone, code, nickname, avatar, user, needPassword, setNeedPassword, loading,
      applySession, loginWithCode, loginWithPassword, resetPassword,
      logout, showToast, showSuccess, fieldError, clearErrors,
      validatePhone, validateCode, validatePassword,
      saveLoginPassword, sendCode,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
