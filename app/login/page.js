'use client';

import LoginPage from '../../components/auth/LoginPage';

// 登录态由根布局的 AuthProvider 提供，这里直接渲染页面
export default function LoginRoute() {
  return <LoginPage />;
}
