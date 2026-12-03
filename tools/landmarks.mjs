/**
 * 登录页元素测量器：把一张图里的「墨迹行段」+「长横线（输入框边框）」抽成结构化数据
 *
 * 用法: node tools/landmarks.mjs <png> <colX0> <colX1>
 */
import fs from 'node:fs';
import { decodePNG } from './pnglib.mjs';

export function analyze(file, colX0, colX1) {
  const img = decodePNG(fs.readFileSync(file));
  const W = img.width, H = img.height;
  const at = (x, y) => {
    const i = (y * W + x) * 4;
    return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
  };
  const lum = (p) => 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];

  const inkRows = [];
  for (let y = 0; y < H; y++) {
    let n = 0, x0 = Infinity, x1 = -Infinity;
    for (let x = colX0; x < colX1; x++) {
      if (lum(at(x, y)) < 150) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    }
    inkRows.push({ y, n, x0: n ? x0 : 0, x1: n ? x1 : 0 });
  }

  // 长横线 = 输入框/按钮的上下边框（浅色）
  const borderRows = [];
  const span = colX1 - colX0;
  for (let y = 0; y < H; y++) {
    let n = 0;
    for (let x = colX0; x < colX1; x++) {
      const p = at(x, y);
      if (lum(p) < 245) n++;
    }
    if (n > span * 0.6) borderRows.push(y);
  }

  // 合并连续 ink 行
  const segs = [];
  let start = null, agg = null;
  for (const r of inkRows) {
    if (r.n > 0) {
      if (start === null) { start = r.y; agg = { y0: r.y, y1: r.y, x0: r.x0, x1: r.x1, ink: r.n }; }
      else {
        agg.y1 = r.y; agg.ink += r.n;
        agg.x0 = Math.min(agg.x0, r.x0); agg.x1 = Math.max(agg.x1, r.x1);
      }
    } else if (start !== null) {
      segs.push(agg); start = null; agg = null;
    }
  }
  if (start !== null) segs.push(agg);

  return { width: W, height: H, ink: segs, borders: borderRows };
}

if (process.argv[1].endsWith('landmarks.mjs')) {
  const [file, x0, x1] = process.argv.slice(2);
  const r = analyze(file, Number(x0), Number(x1));
  console.log(`\n=== ${file.split('/').pop()}  ${r.width}x${r.height}  列 x[${x0},${x1}] ===`);
  console.log('墨迹行段:');
  for (const s of r.ink) {
    console.log(`  y ${String(s.y0).padStart(4)}-${String(s.y1).padStart(4)}  h=${String(s.y1 - s.y0 + 1).padStart(3)}  x=[${s.x0},${s.x1}]  w=${s.x1 - s.x0 + 1}`);
  }
  console.log('长横线(边框):', r.borders.join(' '));
}
