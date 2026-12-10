'use client';

import { useEffect, useMemo, useState } from 'react';
import FigmaHome from '../components/FigmaHome';
import Waterfall from '../components/Waterfall';
import { assets } from '../lib/mock';

export default function Home() {
  const [keyword, setKeyword] = useState('');
  const [wfTab, setWfTab] = useState('hot');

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
    <FigmaHome
      keyword={keyword}
      onSearch={setKeyword}
      tab={wfTab}
      onTabChange={setWfTab}
      following={<Waterfall tab={wfTab} onTabChange={setWfTab} hideTabs />}
      searchResults={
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
      }
    />
  );
}
