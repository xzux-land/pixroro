'use client';

import { assets, followAssets } from '../lib/mock';

export default function Waterfall({ tab = 'hot', onTabChange = () => {}, hideTabs = false, excludeFeatured = false, recommendation = 0, addedAuthor }) {
  const list = tab === 'follow'
    ? [...assets.filter(asset => asset.author === addedAuthor), ...followAssets]
    : assets.filter(asset => !excludeFeatured || !asset.image).sort((a, b) => (
      recommendation ? b.likes - a.likes : b.id - a.id
    ));

  return (
    <>
      {!hideTabs && <div className="tabs">
        <button className={`tab ${tab === 'hot' ? 'active' : ''}`} onClick={() => onTabChange('hot')}>
          热门素材
        </button>
        <button className={`tab ${tab === 'follow' ? 'active' : ''}`} onClick={() => onTabChange('follow')}>
          关注列表
        </button>
      </div>}
      <div className="waterfall">
        {list.map((a) => (
          <div className="wf-card" key={a.id}>
            <div className="wf-cover" style={{ height: a.height, background: a.gradient }}>
              {a.image && <img src={'/figma/' + a.image} alt="" />}
              <span className="wf-type">{a.type}</span>
            </div>
            <div className="wf-body">
              <div className="wf-title">{a.title}</div>
              <div className="wf-foot">
                <span className="wf-author">{a.author}</span>
                <span className="wf-likes">♡ {a.likes}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
