'use client';

import Link from 'next/link';
import { useState } from 'react';
import SearchBox from './SearchBox';
import Sidebar from './Sidebar';
import styles from './FigmaHome.module.css';

const art = {
  "151": "1dabd14e5ec71712.png",
  "152": "71d72ab3a28fa44d.png",
  "Dot": "ba25b72b15e3a268.svg",
  "Dot1": "767e6227cb11f661.svg",
  "Message": "7c7252b1dc0355f9.svg",
  "Eb996Ee0E6Ed4728Af9C2C942C64Bc8D2": "f7b872d1740f56f6.png",
  "Image": "0caf4d2b9f8a55e7.png",
  "Image1": "004a3a9b9f36c078.png",
  "Frame1150": "682a0cb503700241.png",
  "Frame1151": "13a99711b0358e4e.png",
  "Frame1152": "5e9ef7fb8f633d17.png",
  "Frame1153": "d9fe9a890a978596.png",
  "Frame1135": "de3fab3d747e1da6.png",
  "Avatar": "b4b97ab4b4f0dbd2.png",
  "Frame1136": "7140d72c0d305bab.png",
  "Frame1137": "5abf4424b3d8f3d6.png",
  "Frame1138": "bd196cd143c168e6.png",
  "SidebarClose": "5d86e2b4c245c585.svg",
  "Home": "9b5e7cd52cd821c1.svg",
  "UploadAlt": "17f49ebd0c83962d.svg",
  "Prime": "3ac51bcb58794c05.svg",
  "Wallet": "da62a291a990fddf.svg",
  "CursorsLinkStatus": "6b32ee4e5bfa40c2.svg",
  "Search": "09e1bb4f376ac39f.svg",
  "Vector1": "4a2d5efc627201a3.svg",
  "Eb996Ee0E6Ed4728Af9C2C942C64Bc8D1": "4e799f457762a1d5.svg",
  "ArrowForward1": "4e56e3993b0ed16d.svg",
  "ArrowForward2": "6e11a55774c01aa0.svg",
  "ArrowForward3": "105d7fb3f32b38ac.svg",
  "IconsChevronRight": "c042e07fd53e1db4.svg"
};

function Picture({ name, alt = '', ...props }) {
  return <img src={'/figma/' + art[name]} alt={alt} {...props} />;
}

const featured = [
  ['Frame1135', '沈青禾', '插画｜非独家 · 原创', '树间生活', '249', false],
  ['Frame1153', '@randomdash', '角色｜独家 · 原创', '星际机械伙伴', '620', true],
  ['Frame1136', '@elnafrederick', '角色｜独家 · 原创', '暗夜精灵', '299', false],
  ['Frame1137', '@elnafrederick', '场景｜独家 · 原创', '枫林秘境', '499', true],
  ['Frame1138', '@elnafrederick', '插画｜非独家 · 原创', '月下山野', '199', true],
];

const collections = [
  ['Frame1150', 'Frame1151', '萌趣机械伙伴', '角色合集'],
  ['Frame1152', 'Frame1153', '未来机甲星球', 'IP合集'],
];

const market = (title = '', from = '') =>
  '/market?' + new URLSearchParams({ q: title, from });

function SectionTitle({ children, href }) {
  return <h2 className={styles.heading}>{children}<Link href={href} aria-label={'查看更多' + children}><Picture name="IconsChevronRight" /></Link></h2>;
}

export default function FigmaHome({ keyword, onSearch, tab, onTabChange, searchResults, following }) {
  const [slide, setSlide] = useState(0);
  const [recommendation, setRecommendation] = useState(0);
  const [isFollowing, setFollowing] = useState(false);
  const slides = ['Eb996Ee0E6Ed4728Af9C2C942C64Bc8D2', 'Frame1135', 'Frame1137', 'Frame1138'];
  const cards = recommendation ? [...featured].reverse() : featured;

  return (
    <div className={styles.page}>
      <Sidebar />
      <main className={styles.main}>
        <header className={styles.header}>
          <SearchBox onSearch={onSearch} externalKeyword={keyword} placeholder="搜索" />
          <div className={styles.account}>
            <Link className={styles.pill} href={market('', 'designer')}>创作者入驻</Link>
            <Picture name="Vector1" />
            <Link href="/?tab=follow" onClick={() => onTabChange('follow')} aria-label="消息"><Picture name="Message" /></Link>
            <Picture name="151" className={styles.profile} />
          </div>
        </header>
        {keyword ? searchResults : <>
          <section className={styles.hero} aria-label="精选作品">
            <Picture className={styles.heroArt} name={slides[slide]} />
            <div className={styles.controls}>
              <div className={styles.dots}>
                {slides.map((name, i) => <button key={name} onClick={() => setSlide(i)} aria-label={'第 ' + (i + 1) + ' 张'} aria-pressed={slide === i}><Picture name={slide === i ? 'Dot' : 'Dot1'} /></button>)}
              </div>
              <button className={styles.previous} aria-label="上一张" onClick={() => setSlide((slide + 3) % slides.length)}><Picture name="ArrowForward1" /></button>
              <button className={styles.next} aria-label="下一张" onClick={() => setSlide((slide + 1) % slides.length)}><Picture name="ArrowForward2" /></button>
            </div>
            <div className={styles.heroText}>
              <h1>让每一份创意，都拥有无限可能</h1>
              <Link className={styles.pill} href={market('', 'designer')}>成为创作者 <Picture name="ArrowForward3" /></Link>
            </div>
          </section>

          <div className={styles.discovery}>
            <section>
              <SectionTitle href={market('', 'designer')}>热门艺术家</SectionTitle>
              <div className={styles.artists}>
                {[0, 1, 2, 3].map((card) => <article className={styles.artist} key={card}>
                  <div className={styles.artistTiles}><Picture name="Image" /><Picture name="Image" /><Picture name="Image1" /></div>
                  <Picture name="152" className={styles.artistAvatar} />
                  <Link href={market('tranmautritam', 'designer')}><strong>tranmautritam</strong></Link>
                  <small>平面设计师　 深圳</small>
                  <div className={styles.stats}><span>54<small>作品</small></span><span>{isFollowing ? 862 : 861}<small>粉丝</small></span></div>
                  <button className={styles.follow} aria-pressed={isFollowing} onClick={() => setFollowing(!isFollowing)}>{isFollowing ? '已关注' : '关注'}</button>
                </article>)}
              </div>
            </section>
            <section>
              <SectionTitle href={market('', 'collection')}>最受欢迎的素材组合</SectionTitle>
              <div className={styles.collections}>
                {collections.map(([cover, detail, title, type]) => <Link key={title} className={styles.collection} href={market(title, 'collection')}>
                  <div className={styles.collectionTiles}><Picture name={cover} /><Picture name={detail} /><strong>+4</strong></div>
                  <div className={styles.byline}><Picture name="152" /><span>@tranmautritam</span></div>
                  <div className={styles.collectionTitle}><strong>{title}</strong><small>{type}</small></div>
                </Link>)}
              </div>
            </section>
          </div>

          <section className={styles.catalog}>
            <div className={styles.tabs}>
              <button aria-pressed={tab === 'hot'} onClick={() => onTabChange('hot')}>热门素材</button>
              <button aria-pressed={tab === 'follow'} onClick={() => onTabChange('follow')}>我的关注</button>
            </div>
            {tab === 'follow' ? following : <>
              <div className={styles.filters}>
                {['首页推荐', '为你推荐'].map((label, i) => <button key={label} aria-pressed={i === recommendation} onClick={() => setRecommendation(i)}>{label}</button>)}
              </div>
              <div className={styles.products}>
                {cards.map(([cover, author, type, title, price, verified]) => <Link className={styles.product} key={title} href={market(title)}>
                  <Picture name={cover} className={styles.productCover} />
                  <div className={styles.byline}><Picture name="Avatar" /><span>{author}</span>{verified && <small className={styles.verified}>已存证</small>}</div>
                  <div className={styles.productInfo}><span><small>{type}</small><strong>{title}</strong></span><b>¥{price}.00</b></div>
                </Link>)}
              </div>
            </>}
          </section>
        </>}
      </main>
    </div>
  );
}
