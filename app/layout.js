import './globals.css';
import './design-home.css';
import { AuthProvider } from '../components/auth/AuthContext';
import { MessageProvider } from '../components/MessageProvider';

export const metadata = {
  title: 'Pixroro',
  description: 'pixro 首页与素材市场原型，基于 Next.js App Router',
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>
        {/* 全局消息层：在 AuthProvider 外层，供登录态等全局状态共用 */}
        <MessageProvider>
          {/* 全局登录态：顶栏、侧栏、登录页共用同一份状态 */}
          <AuthProvider>{children}</AuthProvider>
        </MessageProvider>
      </body>
    </html>
  );
}
