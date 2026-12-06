#!/usr/bin/env node
// Dump one still per shot at its hold time straight from the painter (no encoding),
// then tile them into contact sheets. Placement problems (a figure standing on a
// table, a king floating beside his throne) are invisible in numbers but obvious here.
//   node tools/still-grid.mjs [--times hold|before|after] [--shots 0-13] [--out /tmp/stills]
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {painter} from '/home/user/Monarch.Stickman/.agents/skills/directing-stickman-videos/scripts/autopilot-render.mjs';

const require = createRequire(import.meta.url);
const {createCanvas, loadImage} = require('/home/user/Monarch.Stickman/.agents/skills/directing-stickman-videos/node_modules/@napi-rs/canvas');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const phase = arg('times', 'hold');
const outDir = arg('out', '/tmp/stills');
const [lo, hi] = (arg('shots', '0-999')).split('-').map(Number);

const projectPath = arg('project', 'ledger/film-project.json');
const p = JSON.parse(fs.readFileSync(projectPath, 'utf8'));
p.base = path.dirname(path.resolve(projectPath));
const duration = p.shots.at(-1).end;

const plan = p.picture_motion?.shots ?? [];
const times = [];
for (const [i, s] of p.shots.entries()) {
  if (i < lo || i > hi) continue;
  const m = plan.find(x => x.shot === i);
  const t = m?.times?.[phase] ?? (s.start + (s.end - s.start) * 0.7);
  times.push({shot: i, t: Math.min(t, duration - 0.02)});
}

const draw = await painter(p, {boundedAssets: true});
await draw.prepare(times.map(x => x.t));
fs.mkdirSync(outDir, {recursive: true});

const files = [];
for (const {shot, t} of times) {
  const canvas = draw(t, {});
  const file = path.join(outDir, `shot-${String(shot).padStart(2, '0')}.png`);
  fs.writeFileSync(file, canvas.toBuffer('image/png'));
  files.push(file);
  console.log('shot', shot, 'at', t.toFixed(2), '->', file);
}

// Contact sheets, 2 columns.
const cols = 2, rows = Math.ceil(files.length / cols);
if (!rows) process.exit(0);
const first = await loadImage(files[0]);
const scale = 0.42, w = Math.round(first.width * scale), h = Math.round(first.height * scale);
const pad = 6;
for (let page = 0; page * cols * Math.ceil(rows / 2) === -1;) page++;
const perSheet = 4;
for (let start = 0, index = 0; start < files.length; start += perSheet, index++) {
  const slice = files.slice(start, start + perSheet);
  const sheet = createCanvas(cols * w + pad * 3, 2 * h + pad * 3);
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#111417';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  for (const [i, file] of slice.entries()) {
    const img = await loadImage(file);
    const x = pad + (i % cols) * (w + pad), y = pad + Math.floor(i / cols) * (h + pad);
    ctx.drawImage(img, x, y, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.62)';
    ctx.fillRect(x + 6, y + 6, 74, 26);
    ctx.fillStyle = '#ffd9a0';
    ctx.font = '600 17px sans-serif';
    ctx.fillText(`shot ${start + i}`, x + 13, y + 24);
  }
  const out = path.join(outDir, `sheet-${index}.png`);
  fs.writeFileSync(out, sheet.toBuffer('image/png'));
  console.log('sheet ->', out);
}
