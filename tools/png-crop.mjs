/**
 * 裁剪 + 放大 PNG，便于肉眼看设计稿细节
 *
 * 用法: node tools/png-crop.mjs <src> <x> <y> <w> <h> <scale> <out>
 */
import fs from 'node:fs';
import { decodePNG, encodePNG, cropScale } from './pnglib.mjs';

const [src, x, y, w, h, scale, out] = process.argv.slice(2);
const img = decodePNG(fs.readFileSync(src));
const c = cropScale(
  img,
  Number(x), Number(y), Number(w), Number(h),
  Number(scale)
);
fs.writeFileSync(out, encodePNG(c.width, c.height, c.data));
console.log(`✓ ${out}  ${c.width}x${c.height}  (源 ${img.width}x${img.height} 区域 ${x},${y} ${w}x${h} ×${scale})`);
