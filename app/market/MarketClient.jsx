'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import SearchBox from '../../components/SearchBox';
import Sidebar from '../../components/Sidebar';
import TopBar from '../../components/TopBar';
import { assets, featuredCollections, filterLabels, filterOptions, marketTabs, tabToTypes } from '../../lib/mock';

const DEFAULTS = {
  sort: '最新发布',
  license: '全部',
  budget: '全部',
  feature: '全部',
  designer: '全部',
  leadTime: '全部',
};

const budgetMatch = (price, budget) => {
  if (budget === '免费') return price === 0;
  if (budget === '¥0-100') return price > 0 && price <= 100;
  if (budget === '¥100-500') return price > 100 && price <= 500;
  if (budget === '¥500 以上') return price > 500;
  return true;
};

const directoryNames = {
  collection: '组合列表',
  designer: '设计师列表',
};

const designers = [...new Set(assets.map(asset => asset.author))].map(title => ({ title }));

export default function MarketClient({ from, q }) {
  const [tab, setTab] = useState('全部素材');
  const directoryName = directoryNames[from];
  const isDirectory = Boolean(directoryName && !q);
  const [keyword, setKeyword] = useState(directoryName ? '' : q);
  const [filters, setFilters] = useState(DEFAULTS);

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));

  const base = useMemo(() => {
    if (from === 'designer' && q) return assets.filter((a) => a.author === q);
    if (from === 'collection' && q) {
      const works = featuredCollections.find(collection => collection.title === q)?.works ?? [];
      return assets.filter(asset => works.includes(asset.title));
    }
    return assets;
  }, [from, q]);

  const list = useMemo(() => {
    let r = [...base];
    const types = tabToTypes[tab];
    if (types) r = r.filter((a) => types.includes(a.type));
    if (keyword) {
      const k = keyword.toLowerCase();
      r = r.filter((a) => `${a.title} ${a.author} ${a.type}`.toLowerCase().includes(k));
    }
    if (filters.license !== '全部') r = r.filter((a) => a.license === filters.license);
    if (filters.feature !== '全部') r = r.filter((a) => a.featured === filters.feature);
    if (filters.designer !== '全部') r = r.filter((a) => a.designerType === filters.designer);
    if (filters.leadTime !== '全部') r = r.filter((a) => a.leadTime === filters.leadTime);
    if (filters.budget !== '全部') r = r.filter((a) => budgetMatch(a.price, filters.budget));

    if (filters.sort === '最新发布') r.sort((a, b) => b.id - a.id);
    if (filters.sort === '最受欢迎') r.sort((a, b) => b.likes - a.likes);
    if (filters.sort === '价格从低到高') r.sort((a, b) => a.price - b.price);
    return r;
  }, [base, tab, keyword, filters]);

  const title = isDirectory ? directoryName : directoryName ? q : '素材市场';
  const directoryItems = (from === 'collection' ? featuredCollections : designers).filter(
    entry => entry.title.toLowerCase().includes(keyword.toLowerCase()),
  );

  return (
    <div className="page-frame">
      <Sidebar />
      <div className="main">
        <TopBar active={from === 'collection' ? 'inspire' : from === 'designer' ? 'creator' : 'market'} showSearch={false} />

        <div className="content">
          <h1 className="market-title">{title}</h1>

          {directoryName && q && (
            <div className="from-banner">
              <Link href={'/market?from=' + from}>返回{directoryName}</Link>
            </div>
          )}

          {/* 顶部搜索功能，交互与首页一致 */}
          <div className="market-search">
            <SearchBox
              onSearch={setKeyword}
              externalKeyword={keyword}
              placeholder={isDirectory ? `搜索${from === 'collection' ? '组合' : '设计师'}…` : '搜索素材…'}
            />
          </div>

          {isDirectory ? (
            <div className="market-grid">
              {directoryItems.map(entry => (
                <Link key={entry.title} className="mk-card mk-body"
                  href={'/market?' + new URLSearchParams({ from, q: entry.title })}>
                  <strong className="mk-title">{entry.title}</strong>
                  {entry.type && <span className="mk-tag">{entry.type}</span>}
                </Link>
              ))}
              {!directoryItems.length && <p>暂无匹配结果</p>}
            </div>
          ) : <>
          <div className="market-tabs">
            {marketTabs.map((t) => (
              <button
                key={t}
                className={`mtab ${tab === t ? 'active' : ''}`}
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>

          {/* 6 类筛选条件 */}
          <div className="filter-bar">
            {Object.keys(DEFAULTS).map((key) => (
              <div className="filter-item" key={key}>
                <label htmlFor={'filter-' + key}>{filterLabels[key]}</label>
                <select id={'filter-' + key} value={filters[key]} onChange={(e) => setFilter(key, e.target.value)}>
                  {filterOptions[key].map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
            ))}
            <button
              className="filter-reset"
              onClick={() => { setFilters(DEFAULTS); setKeyword(''); setTab('全部素材'); }}
            >
              重置筛选
            </button>
          </div>

          <div className="market-result-info">
            <span>共 <strong>{list.length}</strong> 个素材{keyword ? ` · 关键词「${keyword}」` : ''}</span>
            <span>当前标签：{tab}</span>
          </div>

          {list.length > 0 ? (
            <div className="market-grid">
              {list.map((a) => (
                <div className="mk-card" key={a.id}>
                  <div className="mk-cover" style={{ background: a.gradient }}>
                    {a.image && <img src={'/figma/' + a.image} alt="" />}
                    <span className="mk-badge">{a.type}</span>
                  </div>
                  <div className="mk-body">
                    <div className="mk-title">{a.title}</div>
                    <div className="mk-meta">
                      <span className="mk-author">{a.author}</span>
                      <span className="mk-price">{a.price === 0 ? '免费' : `¥${a.price}`}</span>
                    </div>
                    <div className="mk-tags">
                      <span className="mk-tag">{a.license}</span>
                      <span className="mk-tag">{a.featured}</span>
                      <span className="mk-tag">{a.designerType}</span>
                      <span className="mk-tag">{a.leadTime}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-placeholder">▧</div>
              <div className="empty-text">暂无搜索内容</div>
              <div className="empty-hint">当前筛选条件下没有素材，试试调整标签或筛选条件</div>
            </div>
          )}
          </>}
        </div>
      </div>
    </div>
  );
}
