'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import SearchBox from './SearchBox';
import { useAuth, maskPhone } from './auth/AuthContext';

const menus = [
  { label: '首页', href: '/', key: 'home' },
  { label: '素材市场', href: '/market', key: 'market' },
  { label: '灵感发现', href: '/market?from=collection&q=灵感发现', key: 'inspire' },
  { label: '创作者社区', href: '/market?from=designer&q=林夕工作室', key: 'creator' },
];

export default function TopBar({ active = 'home', onSearch = () => {}, showSearch = true, keyword }) {
  const { user, logout, toast } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDocDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [menuOpen]);

  return (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <div className="logo-mark" style={{ width: 30, height: 30, flexBasis: 30, fontSize: 16 }}>p</div>
        <span className="logo-text" style={{ fontSize: 17 }}>Pixroro</span>
      </div>

      <nav className="top-menus">
        {menus.map((m) => (
          <Link key={m.key} href={m.href} className={`top-menu ${active === m.key ? 'active' : ''}`}>
            {m.label}
          </Link>
        ))}
      </nav>

      <div className="top-right">
        {showSearch && <SearchBox onSearch={onSearch} externalKeyword={keyword} />}

        {user ? (
          <div className="user-area" ref={menuRef}>
            <button className="user-trigger" onClick={() => setMenuOpen((v) => !v)}>
              <div className="avatar">
                {user.avatar ? <img src={user.avatar} alt="" /> : (user.nickname || '访').slice(0, 1)}
              </div>
              <div className="user-meta">
                <div className="user-name">{user.nickname || maskPhone(user.phone)}</div>
                <div className="user-role">{user.phone ? maskPhone(user.phone) : '已登录'}</div>
              </div>
            </button>

            {menuOpen && (
              <div className="user-menu">
                <div className="um-phone">{maskPhone(user.phone)}</div>
                {/* 规范 [11-12]：设置密码入口在「我的 - 设置」里 */}
                <Link href="/market?from=mine&tab=setting" className="um-item" onClick={() => setMenuOpen(false)}>
                  我的 - 设置
                </Link>
                <Link href="/market?from=mine&tab=fav" className="um-item" onClick={() => setMenuOpen(false)}>
                  我的收藏
                </Link>
                <Link href="/market?from=mine&tab=follow" className="um-item" onClick={() => setMenuOpen(false)}>
                  我的关注
                </Link>
                <button className="um-item um-logout" onClick={logout}>
                  退出登录
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="user-area">
            <div className="avatar">访</div>
            <div>
              <div className="user-name">未登录</div>
              <div className="user-role">登录解锁收藏与下载</div>
            </div>
            <Link className="btn-login" href="/login">
              登录 / 注册
            </Link>
          </div>
        )}
      </div>

      {/* 全局提示条 */}
      {toast && <div className="nav-toast">{toast}</div>}
    </header>
  );
}
