'use client';

/**
 * 全局消息层（参考 Ant Design 的 message 组件）
 *
 * 与表单页面**不在同一图层**：
 *   - 通过 React Portal 挂到 document.body，完全脱离页面文档流与层叠上下文
 *   - position: fixed + 视口水平居中，出现/消失都不会挤动任何页面内容
 *   - 多条消息纵向堆叠，最新的在下方（与 antd 一致）
 *   - 点击单条消息可立即关闭
 *
 * 视觉沿用 Figma 登录页错误态：白色胶囊 + 圆形图标 + 深色文字
 *   错误 → 红色实心圆感叹号（#ff6565，设计稿实测）
 *   成功 → 绿色实心圆对勾
 *   提示 → 品牌紫实心圆感叹号
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const MessageContext = createContext(null);

export function useMessage() {
  const ctx = useContext(MessageContext);
  if (!ctx) throw new Error('useMessage 必须在 MessageProvider 内使用');
  return ctx;
}

/* ---------------- 图标 ---------------- */

function ErrorIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <rect x="1" y="1" width="22" height="22" rx="11" fill="#ff6565" />
      <rect x="11.4" y="6" width="1.8" height="8" rx="0.9" fill="#fff" />
      <circle cx="12.3" cy="17.2" r="1.1" fill="#fff" />
    </svg>
  );
}

function SuccessIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <rect x="1" y="1" width="22" height="22" rx="11" fill="#34c759" />
      <path
        d="M7.2 12.4l3.4 3.4 6.4-6.8"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <rect x="1" y="1" width="22" height="22" rx="11" fill="#5a4ff3" />
      <rect x="11.1" y="10.4" width="1.8" height="7.2" rx="0.9" fill="#fff" />
      <circle cx="12" cy="7.2" r="1.2" fill="#fff" />
    </svg>
  );
}

const ICONS = {
  error: <ErrorIcon />,
  success: <SuccessIcon />,
  info: <InfoIcon />,
};

/* ---------------- Provider ---------------- */

let seq = 0;

export function MessageProvider({ children }) {
  const [messages, setMessages] = useState([]);
  const timers = useRef(new Map());
  const [mounted, setMounted] = useState(false);

  // Portal 需要 document，只在客户端挂载
  useEffect(() => { setMounted(true); }, []);

  const remove = useCallback((id) => {
    setMessages((prev) => prev.filter((m) => m.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const show = useCallback(
    (type, content, duration = 3000) => {
      if (!content) return;
      seq += 1;
      const id = seq;
      setMessages((prev) => [...prev, { id, type, content }]);
      timers.current.set(id, setTimeout(() => remove(id), duration));
    },
    [remove]
  );

  const api = useMemo(
    () => ({
      error: (content, duration) => show('error', content, duration),
      success: (content, duration) => show('success', content, duration),
      info: (content, duration) => show('info', content, duration),
    }),
    [show]
  );

  // 卸载时清掉所有定时器
  useEffect(
    () => () => {
      timers.current.forEach((t) => clearTimeout(t));
      timers.current.clear();
    },
    []
  );

  return (
    <MessageContext.Provider value={api}>
      {children}
      {mounted &&
        createPortal(
          <div className="msg-layer" role="status" aria-live="polite">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`msg msg--${m.type}`}
                onClick={() => remove(m.id)}
                title="点击关闭"
              >
                <span className="msg-icon">{ICONS[m.type]}</span>
                <span className="msg-text">{m.content}</span>
              </div>
            ))}
          </div>,
          document.body
        )}
    </MessageContext.Provider>
  );
}
