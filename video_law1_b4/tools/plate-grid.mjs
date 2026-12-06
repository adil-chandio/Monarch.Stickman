#!/usr/bin/env node
// Labeled measurement grid over a plate, in DESIGN-PLANE units (1280x720).
// Every x/y I author for a figure or prop is in plane units, and the only reliable
// way to read a floor line or a tabletop off a painted plate is to look at it with
// plane-unit ticks.  node tools/plate-grid.mjs art/p-salon.png [out.png]
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {createCanvas, loadImage} = require('/home/user/Monarch.Stickman/.agents/skills/directing-stickman-videos/node_modules/@napi-rs/canvas');

const [, , input, output = '/tmp/plate-grid.png', colsArg = '8', rowsArg = '6'] = process.argv;
const W = 1280, H = 720;
const cols = Number(colsArg), rows = Number(rowsArg);

const img = await loadImage(input);
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.drawImage(img, 0, 0, W, H);

const stepX = W / cols, stepY = H / rows;
ctx.lineWidth = 1;
for (let i = 1; i < cols; i++) {
  const x = Math.round(i * stepX);
  ctx.strokeStyle = i % 2 ? 'rgba(255,40,90,.5)' : 'rgba(255,220,80,.62)';
  ctx.beginPath(); ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(x - 16, 2, 32, 15);
  ctx.fillStyle = '#ffe9a8'; ctx.font = '600 11px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(String(x), x, 13);
}
for (let i = 1; i < rows; i++) {
  const y = Math.round(i * stepY);
  ctx.strokeStyle = i % 2 ? 'rgba(255,40,90,.5)' : 'rgba(255,220,80,.62)';
  ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(1, y - 8, 30, 15);
  ctx.fillStyle = '#ffe9a8'; ctx.font = '600 11px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(String(y), 4, y + 3);
}
// caption band guide
const band = 610;
ctx.strokeStyle = 'rgba(120,220,255,.9)'; ctx.lineWidth = 2; ctx.setLineDash([7, 5]);
ctx.beginPath(); ctx.moveTo(0, band + .5); ctx.lineTo(W, band + .5); ctx.stroke();
ctx.setLineDash([]);
ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(W - 118, band + 3, 114, 15);
ctx.fillStyle = '#9fe4ff'; ctx.font = '600 11px sans-serif'; ctx.textAlign = 'right';
ctx.fillText('caption band 610', W - 6, band + 15);

ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(2, H - 19, 172, 16);
ctx.fillStyle = '#ffd9a0'; ctx.font = '600 12px sans-serif'; ctx.textAlign = 'left';
ctx.fillText(path.basename(input) + '  1280x720', 6, H - 7);

fs.writeFileSync(output, canvas.toBuffer('image/png'));
console.log(output);
