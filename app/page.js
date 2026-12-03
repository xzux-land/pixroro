'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import Banner from '../components/Banner';
import CreatorList from '../components/CreatorList';
import Sidebar from '../components/Sidebar';
import TopBar from '../components/TopBar';
import Waterfall from '../components/Waterfall';
import { assets, collections } from '../lib/mock';
import SetPasswordModal from '../components/auth/SetPasswordModal';
import { useAuth } from '../components/auth/AuthContext';

export default function Home() {
  const [keyword, setKeyword] = useState('');
  const [wfTab, setWfTab] = useState('hot');
  const { needPassword, setNeedPassword, saveLoginPassword, showSuccess } = useAuth();

  useEffect(() => {
    // 直接带 ?tab=follow 打开首页时也能切到关注列表
    if (new URLSearchParams(window.location.search).get('tab') === 'follow') setWfTab('follow');
    const onSwitch = (e) => setWfTab(e.detail === 'follow' ? 'follow' : 'hot');
    window.addEventListener('pixro:switch-tab', onSwitch);
    return () => window.removeEventListener('pixro:switch-tab', onSwitch);
  }, []);

  const results = useMemo(() => {
    if (!keyword) return [];
    const k = keyword.toLowerCase();
    return assets.filter((a) => `${a.title} ${a.author} ${a.type}`.toLowerCase().includes(k));
  }, [keyword]);

  return (
    <div className="page-frame">
      <Sidebar />
      <div className="main">
        <TopBar active="home" onSearch={setKeyword} keyword={keyword} />

        <div className="content">
          <div className="hero-row">
            <Banner />
            <div className="combo-col">
              <div className="combo-col-title">热门组合 · 点击查看列表</div>
              {collections.map((c) => (
                <Link
                  key={c.id}
                  className="combo-card"
                  style={{ background: c.gradient }}
                  href={`/market?from=collection&q=${encodeURIComponent(c.title)}`}
                >
                  <div className="combo-title">{c.title}</div>
                  <div className="combo-count">{c.count} 个素材 · 进入列表 →</div>
                </Link>
              ))}
            </div>
          </div>

          <CreatorList />

          {keyword ? (
            <>
              <div className="result-bar">
                <span>「<strong>{keyword}</strong>」的搜索结果 · 共 {results.length} 个素材</span>
                <button className="result-clear" onClick={() => setKeyword('')}>
                  清除搜索，返回首页
                </button>
              </div>

              {results.length > 0 ? (
                <div className="result-grid">
                  {results.map((a) => (
                    <div className="mk-card" key={a.id}>
                      <div className="mk-cover" style={{ background: a.gradient }}>
                        <span className="mk-badge">{a.type}</span>
                      </div>
                      <div className="mk-body">
                        <div className="mk-title">{a.title}</div>
                        <div className="mk-meta">
                          <span className="mk-author">{a.author}</span>
                          <span className="mk-price">{a.price === 0 ? '免费' : `¥${a.price}`}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-placeholder">▧</div>
                  <div className="empty-text">暂无搜索内容</div>
                  <div className="empty-hint">换个关键词试试，或从搜索框的「最近搜索 / 热门搜索」中选择</div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="section-head">
                <div>
                  <span className="section-title">推荐素材</span>
                  <span className="section-sub">瀑布流展示热门素材与关注列表</span>
                </div>
                <Link href="/market" className="section-more">进入素材市场 →</Link>
              </div>
              <Waterfall tab={wfTab} onTabChange={setWfTab} />
            </>
          )}
        </div>
      </div>

      {/* 新注册账号首次登录 → 提示设置登录密码（规范 [11-10]） */}
      {needPassword && (
        <SetPasswordModal
          onComplete={async (password) => {
            const res = await saveLoginPassword(password);
            if (!res.ok) return;
            setNeedPassword(false);
            showSuccess('密码设置成功，下次可用手机号和密码登录');
          }}
          onSkip={() => {
            // 规范 [11-12]：点击跳过进入首页，后续在「我的-设置」里设置
            setNeedPassword(false);
            showSuccess('可在「我的 - 设置」中设置登录密码');
          }}
        />
      )}
    </div>
  );
}
