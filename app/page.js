'use client';

import { useEffect, useMemo, useState } from 'react';
import Sidebar from '../components/Sidebar';
import HomeDesign from '../components/HomeDesign';
import { assets } from '../lib/mock';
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
      {/* 视觉稿为「导航收起态」，首页默认收起侧栏 */}
      <Sidebar defaultCollapsed />
      <div className="main">
        <HomeDesign
          keyword={keyword}
          onSearch={setKeyword}
          results={results}
          wfTab={wfTab}
          onWfTab={setWfTab}
        />
      </div>

      {/* 新注册账号首次登录 → 提示设置登录密码 */}
      {needPassword && (
        <SetPasswordModal
          onComplete={async (password) => {
            const res = await saveLoginPassword(password);
            if (!res.ok) return;
            setNeedPassword(false);
            showSuccess('密码设置成功，下次可用手机号和密码登录');
          }}
          onSkip={() => {
            setNeedPassword(false);
            showSuccess('可在「我的 - 设置」中设置登录密码');
          }}
        />
      )}
    </div>
  );
}
