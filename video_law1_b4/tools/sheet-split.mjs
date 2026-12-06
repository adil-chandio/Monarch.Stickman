#!/usr/bin/env node
// Split a pose sheet into per-cell cutouts using column-gap segmentation, then key each cell.
// A shared magenta field often leaves no gap between neighbours, so the sheet is cut at the
// column nearest each cell boundary that has the least ink (the true seam), not at a fixed x.
import fs from 'node:fs';
import path from 'node:path';
import {createCanvas, loadImage} from '@napi-rs/canvas';

const [,, sheetPath, outDir, prefix = 'pose', cellsArg = '5x1'] = process.argv;
const [cols, rows] = cellsArg.split('x').map(Number);
fs.mkdirSync(outDir, {recursive: true});

const img = await loadImage(sheetPath);
const W = img.width, H = img.height;
const src = createCanvas(W, H), sx = src.getContext('2d');
sx.drawImage(img, 0, 0);
const data = sx.getImageData(0, 0, W, H).data;

const isBgAt = (x, y) => {
  const i = (y * W + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
  if (r - g > 55 && b - g > 22) return true;                    // magenta
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mn > 232 && mx - mn < 14;                              // white sheet margin
};
// ink per column (how many non-background pixels): used to find the cleanest seam
const inkCol = new Int32Array(W);
for (let x = 0; x < W; x++) for (let y = 0; y < H; y += 2) if (!isBgAt(x, y)) inkCol[x]++;

const bounds = [0];
for (let c = 1; c < cols; c++) {
  const nominal = Math.round(W * c / cols);
  let bestX = nominal, bestInk = Infinity;
  for (let dx = -Math.round(W / cols * 0.22); dx <= Math.round(W / cols * 0.22); dx++) {
    const x = nominal + dx;
    if (x <= 4 || x >= W - 4) continue;
    if (inkCol[x] < bestInk) { bestInk = inkCol[x]; bestX = x; }
  }
  bounds.push(bestX);
}
bounds.push(W);
const rowBounds = [0];
for (let r = 1; r < rows; r++) rowBounds.push(Math.round(H * r / rows));
rowBounds.push(H);

// build a keyed canvas once for the whole sheet
const keyedData = sx.createImageData(W, H);
for (let p = 0; p < W * H; p++) {
  const i = p * 4, x = p % W, y = (p - x) / W;
  let r = data[i], g = data[i + 1], b = data[i + 2], a = 255;
  if (isBgAt(x, y) && (r - g > 55)) { a = 0; r = g; b = g; }
  else if (isBgAt(x, y)) a = 0;
  keyedData.data[i] = r; keyedData.data[i + 1] = g; keyedData.data[i + 2] = b; keyedData.data[i + 3] = a;
}
const keyed = createCanvas(W, H);
keyed.getContext('2d').putImageData(keyedData, 0, 0);

const manifest = [];
let idx = 0;
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    const x0 = bounds[c], x1 = bounds[c + 1];
    const y0 = rowBounds[r], y1 = rowBounds[r + 1];
    const w = x1 - x0, h = y1 - y0;
    if (w < 8 || h < 8) continue;
    const cell = createCanvas(w, h);
    cell.getContext('2d').drawImage(keyed, x0, y0, w, h, 0, 0, w, h);
    const cd = cell.getContext('2d').getImageData(0, 0, w, h).data;
    let tx0 = w, ty0 = h, tx1 = -1, ty1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      if (cd[(y * w + x) * 4 + 3] > 40) {
        if (x < tx0) tx0 = x; if (x > tx1) tx1 = x;
        if (y < ty0) ty0 = y; if (y > ty1) ty1 = y;
      }
    if (tx1 < 0) continue;
    const fw = tx1 - tx0 + 1, fh = ty1 - ty0 + 1;
    const f = createCanvas(fw, fh);
    f.getContext('2d').drawImage(cell, tx0, ty0, fw, fh, 0, 0, fw, fh);
    const name = `${prefix}-${String(idx).padStart(2, '0')}.png`;
    fs.writeFileSync(path.join(outDir, name), f.toBuffer('image/png'));
    manifest.push({name, w: fw, h: fh, cell: [c, r]});
    idx++;
  }
}
fs.writeFileSync(path.join(outDir, `_${prefix}-manifest.json`), JSON.stringify(manifest, null, 1));
console.log(JSON.stringify({sheet: path.basename(sheetPath), cutouts: idx,
  manifest: manifest.map(m => `${m.name}:${m.w}x${m.h}`)}));
