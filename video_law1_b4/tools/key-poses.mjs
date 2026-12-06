#!/usr/bin/env node
// Key a flat-magenta sheet into trimmed RGBA cutouts — background-connected only.
// Sheets have TWO backgrounds: a flat magenta cell field (including enclosed areas such as
// key bows / prison bars) and a plain white sheet margin. Both must go; cream paper and pale
// props must survive. Fragments are grouped by sheet cell so a firework stays one cutout.
import fs from 'node:fs';
import path from 'node:path';
import {createCanvas, loadImage} from '@napi-rs/canvas';

const [,, sheetPath, outDir, prefix = 'pose'] = process.argv;
if (!sheetPath || !outDir) { console.error('usage: key-poses.mjs SHEET OUTDIR [PREFIX]'); process.exit(1); }
fs.mkdirSync(outDir, {recursive: true});

const img = await loadImage(sheetPath);
const W = img.width, H = img.height;
const src = createCanvas(W, H), sx = src.getContext('2d');
sx.drawImage(img, 0, 0);
const data = sx.getImageData(0, 0, W, H).data;

const isBg = new Uint8Array(W * H);       // 2 = solid background, 1 = soft fringe
const nearWhite = new Uint8Array(W * H);
for (let p = 0; p < W * H; p++) {
  const i = p * 4, r = data[i], g = data[i + 1], b = data[i + 2];
  if (r - g > 55 && b - g > 22) {
    const m = Math.min(r - g, (b - g) * 1.6);
    isBg[p] = m > 60 ? 2 : m > 28 ? 1 : 0;
  }
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mn > 232 && mx - mn < 14) nearWhite[p] = 1;
}

// flood the white margin from the sheet border so enclosed pale shapes stay intact
const margin = new Uint8Array(W * H);
{
  const stack = [];
  const push = p => { if (!margin[p] && nearWhite[p]) { margin[p] = 1; stack.push(p); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (stack.length) {
    const p = stack.pop(), x = p % W, y = (p - x) / W;
    if (x > 0) push(p - 1);
    if (x < W - 1) push(p + 1);
    if (y > 0) push(p - W);
    if (y < H - 1) push(p + W);
  }
}

const out = sx.createImageData(W, H);
for (let p = 0; p < W * H; p++) {
  const i = p * 4;
  let r = data[i], g = data[i + 1], b = data[i + 2], a = 255;
  if (margin[p]) a = 0;
  else if (isBg[p] === 2) { a = 0; r = g; b = g; }
  else if (isBg[p] === 1) a = 96;
  out.data[i] = r; out.data[i + 1] = g; out.data[i + 2] = b; out.data[i + 3] = a;
}
// punch the sheet margin out of the keyed image too, else the cell boxes become rectangles
for (let p = 0; p < W * H; p++) if (margin[p]) out.data[p * 4 + 3] = 0;
const keyed = createCanvas(W, H);
keyed.getContext('2d').putImageData(out, 0, 0);

// blob detect, then group by sheet cell
const step = 4, gw = Math.ceil(W / step), gh = Math.ceil(H / step);
const solid = new Uint8Array(gw * gh);
for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
  let n = 0;
  for (let yy = y * step; yy < Math.min(H, (y + 1) * step); yy += 2)
    for (let xx = x * step; xx < Math.min(W, (x + 1) * step); xx += 2)
      if (out.data[(yy * W + xx) * 4 + 3] > 40) n++;
  solid[y * gw + x] = n >= 2 ? 1 : 0;
}
const seen = new Uint8Array(gw * gh), blobs = [];
for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
  const k = y * gw + x;
  if (!solid[k] || seen[k]) continue;
  const st = [k]; seen[k] = 1;
  let x0 = x, x1 = x, y0 = y, y1 = y, n = 0;
  while (st.length) {
    const c = st.pop(), cx = c % gw, cy = (c - cx) / gw; n++;
    x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
      const nk = ny * gw + nx;
      if (solid[nk] && !seen[nk]) { seen[nk] = 1; st.push(nk); }
    }
  }
  if (n > (Number(process.env.MINBLOB) || 12)) blobs.push({x0: x0 * step, x1: (x1 + 1) * step, y0: y0 * step, y1: (y1 + 1) * step, n});
}

if (process.env.CELLS) {
  const [cols, rows] = process.env.CELLS.split('x').map(Number);
  const cw = W / cols, ch = H / rows;
  const cells = new Map();
  for (const b of blobs) {
    // assign by CENTRE, never merge across cells, so a hand that bleeds over a cell edge
    // stays with its own figure instead of being swallowed by its neighbour
    const cx = Math.min(cols - 1, Math.max(0, Math.floor((b.x0 + b.x1) / 2 / cw)));
    const cy = Math.min(rows - 1, Math.max(0, Math.floor((b.y0 + b.y1) / 2 / ch)));
    const key = cy * cols + cx;
    const cur = cells.get(key);
    if (!cur) cells.set(key, {...b});
    else {
      cur.x0 = Math.min(cur.x0, b.x0); cur.x1 = Math.max(cur.x1, b.x1);
      cur.y0 = Math.min(cur.y0, b.y0); cur.y1 = Math.max(cur.y1, b.y1); cur.n += b.n;
    }
  }
  blobs.length = 0;
  blobs.push(...[...cells.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v));
} else {
  for (let i = blobs.length - 1; i >= 0; i--) if (blobs[i].n < 80) blobs.splice(i, 1);
}

let idx = 0;
const manifest = [];
for (const b of blobs) {
  const w = Math.min(W, b.x1) - b.x0, h = Math.min(H, b.y1) - b.y0;
  if (w <= 0 || h <= 0) continue;
  const c = createCanvas(w, h);
  c.getContext('2d').drawImage(keyed, b.x0, b.y0, w, h, 0, 0, w, h);
  const cd = c.getContext('2d').getImageData(0, 0, w, h).data;
  let tx0 = w, ty0 = h, tx1 = 0, ty1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    if (cd[(y * w + x) * 4 + 3] > 24) { tx0 = Math.min(tx0, x); tx1 = Math.max(tx1, x); ty0 = Math.min(ty0, y); ty1 = Math.max(ty1, y); }
  if (tx1 < tx0) continue;
  const fw = tx1 - tx0 + 1, fh = ty1 - ty0 + 1;
  const f = createCanvas(fw, fh);
  f.getContext('2d').drawImage(c, tx0, ty0, fw, fh, 0, 0, fw, fh);
  const name = `${prefix}-${String(idx).padStart(2, '0')}.png`;
  fs.writeFileSync(path.join(outDir, name), f.toBuffer('image/png'));
  manifest.push({name, w: fw, h: fh});
  idx++;
}
fs.writeFileSync(path.join(outDir, `_${prefix}-manifest.json`), JSON.stringify(manifest, null, 1));
console.log(JSON.stringify({sheet: path.basename(sheetPath), blobs: idx,
  manifest: manifest.map(m => `${m.name}:${m.w}x${m.h}`)}));
