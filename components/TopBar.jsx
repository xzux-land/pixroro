'use client';

import Link from 'next/link';
import SearchBox from './SearchBox';

const menus = [
  { label: '首页', href: '/', key: 'home' },
  { label: '素材市场', href: '/market', key: 'market' },
  { label: '组合', href: '/market?from=collection', key: 'inspire' },
  { label: '找设计师', href: '/market?from=designer', key: 'creator' },
];

export default function TopBar({ active = 'home', onSearch = () => {}, showSearch = true, keyword, avatar }) {
  return (
    <header className="topbar">
      <Link href="/" className="top-brand">
        <img src="/figma/1d5856303a8838a0.svg" alt="" />
        <span className="logo-text" style={{ fontSize: 17 }}>Pixroro</span>
      </Link>

      <nav className="top-menus">
        {menus.map((m) => (
          <Link key={m.key} href={m.href} className={`top-menu ${active === m.key ? 'active' : ''}`} aria-current={active === m.key ? 'page' : undefined}>
            {m.label}
          </Link>
        ))}
      </nav>

      <div className="top-right">
        {showSearch && <SearchBox onSearch={onSearch} externalKeyword={keyword} />}
        <div className="user-area">
          {avatar || <div className="avatar">访</div>}
          <div>
            <div className="user-name">未登录</div>
            <div className="user-role">访客</div>
          </div>
        </div>
      </div>
    </header>
  );
}
