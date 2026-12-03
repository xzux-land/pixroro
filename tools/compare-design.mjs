/**
 * 登录页设计稿 vs 实现 逐项几何对比
 *
 * 用法:
 *   node tools/compare-design.mjs            # 用内置基准表
 *   node tools/compare-design.mjs --live     # 实测当前实现截图后再对比
 *
 * 设计稿基准来自 Figma 窄屏三稿（1:1 像素），实测值由 tools/measure-login.mjs 渲染截图后
 * 用 tools/landmarks.mjs 提取。
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const DESIGN = {
  '状态1_验证码登录': {
    file: '/Users/liuxiaofan/.workbuddy/clipboard-images/clipboard-2026-12-03T01-35-19-123Z-4e262f37.png',
    col: [55, 465],
    // ink 段 [y0,y1] 与边框行
    ink: { title: [44, 78], label: [202, 218], p86: [262, 273], code: [320, 334],
           btn: [397, 442], sw: [463, 475], notice: [588, 602], link: [628, 641] },
    borders: [245, 290, 305, 349],
    widths: { title: 261, code: 78, notice: 287, btn: 399, codeInput: 274, codeBtn: 118 },
  },
  '状态2_密码登录': {
    file: '/Users/liuxiaofan/.workbuddy/clipboard-images/clipboard-2026-12-03T01-35-19-124Z-0fe36c16.png',
    col: [120, 530],
    ink: { title: [100, 134], label: [258, 274], p86: [318, 329],
           btn: [450, 495], sw: [517, 529], notice: [639, 653], link: [680, 693] },
    borders: [301, 346],
    widths: { notice: 287, sw: 397 },
  },
  '状态3_更改密码': {
    file: '/Users/liuxiaofan/.workbuddy/clipboard-images/clipboard-2026-12-03T01-35-19-124Z-6ac3ce04.png',
    col: [155, 565],
    ink: { title: [70, 104], label: [228, 244], p86: [288, 299], code: [346, 360],
           btn: [480, 525], back: [547, 558] },
    borders: [271, 316, 331, 376, 390, 433],
    widths: { back: 52 },
  },
};

const LIVE = process.argv.includes('--live');
const IMPL = {
  '状态1_验证码登录': { img: '/tmp/final_state1.png', col: [295, 705] },
  '状态2_密码登录': { img: '/tmp/state2_pwd.png', col: [295, 705] },
  '状态3_更改密码': { img: '/tmp/state3_reset.png', col: [295, 705] },
};

const { analyze } = await import('./landmarks.mjs');
const gap = (m, a, b) => m[b][0] - m[a][1];

if (LIVE) {
  for (const [k, v] of Object.entries(IMPL)) {
    if (!fs.existsSync(v.img)) {
      console.error(`缺少 ${v.img}，先运行 tools/measure-login.mjs 与 tools/measure-states.mjs`);
      process.exit(1);
    }
  }
}

let allPass = true;
for (const [name, d] of Object.entries(DESIGN)) {
  console.log(`\n═══ ${name} ═══`);
  if (LIVE) {
    const I = analyze(IMPL[name].img, IMPL[name].col[0], IMPL[name].col[1]);
    const pick = (k) => {
      // 按顺序匹配设计稿的 ink 段
      const idx = Object.keys(d.ink).indexOf(k);
      return I.ink[idx] ? [I.ink[idx].y0, I.ink[idx].y1] : null;
    };
    const keys = Object.keys(d.ink);
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      const da = gap(d.ink, a, b);
      const ia = pick(a), ib = pick(b);
      if (!ia || !ib) continue;
      const dv = gap({ [a]: ia, [b]: ib }, a, b);
      const ok = Math.abs(dv - da) <= 4;
      if (!ok) allPass = false;
      console.log(`  ${a}→${b}`.padEnd(22) + `设计${String(da).padStart(5)} 实现${String(dv).padStart(5)} 差${String(dv - da).padStart(4)} ${ok ? '✓' : '✗'}`);
    }
  } else {
    for (const [k, v] of Object.entries(d.ink)) {
      console.log(`  ${k.padEnd(10)} ink y=${v[0]}-${v[1]}  h=${v[1] - v[0] + 1}`);
    }
    console.log(`  边框行: ${d.borders.join(' ')}`);
    console.log(`  宽度: ${JSON.stringify(d.widths)}`);
  }
}
console.log('\n结论:', LIVE ? (allPass ? '全部吻合 ✓' : '存在偏差 ✗') : '（加 --live 实测对比）');
