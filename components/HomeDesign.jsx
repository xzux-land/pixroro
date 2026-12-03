'use client';

import Link from 'next/link';
import { useState } from 'react';
import SearchBox from './SearchBox';

// 首页视觉稿（导航收起态）内容数据：图片素材取自设计稿裁切
const ARTISTS = [1, 2, 3, 4].map((i) => ({ id: i, img: `/design/artist${i}.png` }));

const COMBOS = [
  { id: 1, img: '/design/combo1.png', author: '@trannautitarn', title: '幽趣机械浮', meta: '作品合集' },
  { id: 2, img: '/design/combo2.png', author: '@trannautitarn', title: '未来机甲星球', meta: '评论者' },
];

const WORKS = [
  { id: 1, img: '/design/work1.png', title: '树洞生活', author: '@沈清禾', cat: '插画 | 独家 | 原创', price: '249.00', badge: false },
  { id: 2, img: '/design/work2.png', title: '星际机器伙伴', author: '@randomdish', cat: '角色 | 独家 | 原创', price: '620.00', badge: true },
  { id: 3, img: '/design/work3.png', title: '暗夜精灵', author: '@shaifederick', cat: '角色 | 独家 | 原创', price: '299.00', badge: false },
  { id: 4, img: '/design/work4.png', title: '森林秘境', author: '@shaifederick', cat: '场景 | 独家 | 原创', price: '499.00', badge: true },
  { id: 5, img: '/design/work5.png', title: '万千山', author: '@shaifederick', cat: '插画 | 独家 | 原创', price: '199.00', badge: true },
];

const SLIDES = [
  <>让每一份创意，<br />都拥有无限可能</>,
  <>汇聚灵感，<br />让创作更自由</>,
  <>发现属于你的，<br />创意宇宙</>,
];

function SectionHead({ title }) {
  return (
    <div className="dh-sec-head">
      <span className="dh-sec-title">{title}</span>
      <span className="dh-sec-arrow">›</span>
    </div>
  );
}

export default function HomeDesign({ keyword, onSearch, results, wfTab, onWfTab }) {
  const [slide, setSlide] = useState(0);
  const [followed, setFollowed] = useState({});

  const go = (d) => setSlide((s) => (s + d + SLIDES.length) % SLIDES.length);

  return (
    <>
      <header className="dh-topbar">
        <SearchBox onSearch={onSearch} externalKeyword={keyword} placeholder="搜索" />
        <div className="dh-top-right">
          <Link href="/login" className="dh-creator">创作者入驻</Link>
          <span className="dh-msg" title="消息">✉</span>
          <Link href="/login" className="dh-user">
            <img src="/design/user.png" alt="用户头像" />
          </Link>
        </div>
      </header>

      <div className="dh-content">
        {keyword ? (
          <>
            <div className="result-bar">
              <span>「<strong>{keyword}</strong>」的搜索结果 · 共 {results.length} 个素材</span>
              <button className="result-clear" onClick={() => onSearch('')}>清除搜索，返回首页</button>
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
            {/* Banner */}
            <section className="dh-banner">
              <div className="dh-banner-dots">
                {SLIDES.map((_, i) => (
                  <button
                    key={i}
                    className={`dh-dot ${i === slide ? 'active' : ''}`}
                    onClick={() => setSlide(i)}
                    aria-label={`第 ${i + 1} 张`}
                  />
                ))}
              </div>
              <div className="dh-banner-arrows">
                <button className="dh-arrow light" onClick={() => go(-1)} aria-label="上一张">‹</button>
                <button className="dh-arrow dark" onClick={() => go(1)} aria-label="下一张">›</button>
              </div>
              <div className="dh-banner-card">
                <div className="dh-banner-text">{SLIDES[slide]}</div>
                <Link href="/login" className="dh-banner-btn">成为作者 →</Link>
              </div>
            </section>

            {/* 热门艺术家 + 最受欢迎的素材组合 */}
            <div className="dh-row">
              <section className="dh-col-artists">
                <SectionHead title="热门艺术家" />
                <div className="dh-artists">
                  {ARTISTS.map((a) => (
                    <div className="dh-artist" key={a.id}>
                      <img className="dh-artist-cover" src={a.img} alt="艺术家作品拼贴" />
                      <img className="dh-artist-avatar" src="/design/avatar.png" alt="头像" />
                      <div className="dh-artist-name">trannautitarn</div>
                      <div className="dh-artist-tags">平面设计 | 摄影师</div>
                      <div className="dh-artist-stats">
                        <div><b>54</b><span>作品</span></div>
                        <div><b>861</b><span>粉丝</span></div>
                      </div>
                      <button
                        className={`dh-follow ${followed[a.id] ? 'done' : ''}`}
                        onClick={() => setFollowed((f) => ({ ...f, [a.id]: !f[a.id] }))}
                      >
                        {followed[a.id] ? '已关注' : '关注'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="dh-col-combos">
                <SectionHead title="最受欢迎的素材组合" />
                <div className="dh-combos">
                  {COMBOS.map((c) => (
                    <Link className="dh-combo" key={c.id} href={`/market?from=collection&q=${encodeURIComponent(c.title)}`}>
                      <img src={c.img} alt={c.title} />
                      <div className="dh-combo-meta">
                        <span className="dh-combo-author"><i />{c.author}</span>
                        <span className="dh-combo-tag">{c.meta}</span>
                      </div>
                      <div className="dh-combo-title">{c.title}</div>
                    </Link>
                  ))}
                </div>
              </section>
            </div>

            {/* 热门素材 / 我的关注 */}
            <div className="dh-divider" />
            <div className="dh-tabs">
              <button
                className={`dh-tab ${wfTab === 'hot' ? 'active' : ''}`}
                onClick={() => onWfTab('hot')}
              >热门素材</button>
              <button
                className={`dh-tab ${wfTab === 'follow' ? 'active' : ''}`}
                onClick={() => onWfTab('follow')}
              >我的关注</button>
            </div>
            <div className="dh-filters">
              <button className="dh-pill active">综合推荐</button>
              <button className="dh-pill">为你推荐</button>
            </div>
            <div className="dh-works">
              {(wfTab === 'follow' ? WORKS.slice(0, 3) : WORKS).map((w) => (
                <Link className="dh-work" key={w.id} href={`/market?q=${encodeURIComponent(w.title)}`}>
                  <img src={w.img} alt={w.title} />
                  <div className="dh-work-author">
                    <i />{w.author}
                    {w.badge && <span className="dh-badge">已存证</span>}
                  </div>
                  <div className="dh-work-cat">{w.cat}</div>
                  <div className="dh-work-foot">
                    <span className="dh-work-title">{w.title}</span>
                    <span className="dh-work-price">¥{w.price}</span>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
