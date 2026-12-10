'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import styles from './Sidebar.module.css';

const groups = [
  { title: '创作有帮手', icon: '3ac51bcb58794c05', links: [
    ['素材市场', '888d1019a3b71d96', '/market'],
    ['组合', '975c439917f143a5', '/market?from=collection'],
  ] },
  { title: '作品能变现', icon: 'da62a291a990fddf', links: [
    ['找设计师', 'a9b0e7f5c9b6da51', '/market?from=designer'],
  ] },
];

function Icon({ file }) {
  return <img alt="" src={'/figma/' + file + '.svg'} />;
}

export default function Sidebar() {
  return <Suspense fallback={<SidebarNavigation />}><ActiveSidebar /></Suspense>;
}

function ActiveSidebar() {
  const pathname = usePathname();
  const from = useSearchParams().get('from');
  const active = pathname === '/' ? '/' :
    from === 'collection' || from === 'designer' ? '/market?from=' + from : '/market';
  return <SidebarNavigation active={active} />;
}

function SidebarNavigation({ active }) {
  const [pinned, setPinned] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [expanded, setExpanded] = useState([true, true]);
  const [publishNotice, setPublishNotice] = useState(false);
  const open = pinned || hovered;

  function toggleGroup(index) {
    if (!open) {
      setPinned(true);
      setExpanded(items => items.map((value, i) => i === index || value));
    } else {
      setExpanded(items => items.map((value, i) => i === index ? !value : value));
    }
  }

  return <aside className={styles.sidebar} data-open={open}
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
    <header className={styles.head}>
      {open && <Link href="/" className={styles.brand}><Icon file="1d5856303a8838a0" />Logo</Link>}
      <button aria-label={open ? '收起导航' : '展开导航'} aria-expanded={open}
        onClick={() => { setPinned(!open); setHovered(false); }}>
        <Icon file={open ? '9d849d6ac7724e08' : '5d86e2b4c245c585'} />
      </button>
    </header>
    <nav aria-label="主导航" className={styles.nav}>
      <Link href="/" aria-label="首页" aria-current={active === '/' ? 'page' : undefined}><Icon file="9b5e7cd52cd821c1" />{open && '首页'}</Link>
      <button aria-label="发布" onClick={() => setPublishNotice(!publishNotice)}><Icon file="17f49ebd0c83962d" />{open && '发布'}</button>
      {publishNotice && <p className="nav-toast" role="status">发布功能暂未开放</p>}
      {groups.map(({ title, icon, links }, i) => <div className={styles.group} key={title}>
        <button aria-label={title} aria-expanded={open && expanded[i]} onClick={() => toggleGroup(i)}>
          <Icon file={icon} />{open && <>{title}<span className={styles.chevron} data-expanded={expanded[i]}><Icon file="4bc94b77b63323cc" /></span></>}
        </button>
        {open && expanded[i] && <div className={styles.children}>
          {links.map(([label, file, href]) => <Link key={label} href={href} aria-current={active === href ? 'page' : undefined}><Icon file={file} />{label}</Link>)}
        </div>}
      </div>)}
    </nav>
  </aside>;
}
