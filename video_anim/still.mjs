/**
 * still.mjs — v4 M1 gate: 12 forced stress poses, rendered as stills.
 * Sliver hunt: zoom 2x on the sheets and check every joint has no
 * background showing through. Also the phone-screen legibility check.
 */
import {createCanvas} from '@napi-rs/canvas';
import {writeFileSync, mkdirSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {drawHuman, pose, EXPR} from './lib/body.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'out');
mkdirSync(OUT, {recursive: true});
const W = 1080, H = 1920;
const S = 1.24, FEET = 1780;
const BASE_Y = FEET - (740 - 360) * S;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');

function backdrop(label) {
  // neutral grey-green wall + floor, close in value to the film set
  ctx.fillStyle = '#6E7267';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#4E4238';
  ctx.fillRect(0, 1290, W, H - 1290);
  ctx.fillStyle = 'rgba(20,18,16,0.35)';
  ctx.fillRect(0, 1286, W, 8);
  ctx.fillStyle = '#F3EDE0';
  ctx.font = '600 30px sans-serif';
  ctx.globalAlpha = 0.85;
  ctx.fillText(label, 40, 90);
  ctx.globalAlpha = 1;
}

const B = [540, BASE_Y];
const rest = (dx, dy) => [B[0] + dx, BASE_Y + dy];
const POSES = [
  {n: '01-arm90',      p: {handR: [390, BASE_Y - 330], handL: rest(+95, 168)}, e: 'neutral'},
  {n: '02-arm45',      p: {handR: [330, BASE_Y + 30],  handL: rest(+95, 168)}, e: 'neutral'},
  {n: '03-reach-acros',p: {handR: [640, BASE_Y - 200], handL: rest(+95, 168)}, e: 'neutral'},
  {n: '04-photo-chest',p: {handR: [462, BASE_Y - 150], handL: [600, BASE_Y - 158]}, e: 'soft', curl: 0.3},
  {n: '05-sip',        p: {handR: [516, BASE_Y - 300], handL: rest(+95, 168)}, e: 'soft', curl: 0.55, grip: 1},
  {n: '06-crouch',     p: {lift: 85, footR: [430, FEET - 18], footL: [672, FEET - 18], handR: [370, BASE_Y + 320], handL: rest(+120, 260)}, e: 'strain'},
  {n: '07-max-lean',   p: {lean: 13, bend: 0.4, headTilt: 9, handR: rest(-70, 150), handL: rest(+95, 168)}, e: 'strain'},
  {n: '08-reach-down', p: {handR: [392, FEET - 130], handL: rest(+95, 168)}, e: 'neutral'},
  {n: '09-hand-hip',   p: {handR: [610, BASE_Y + 150], handL: rest(+95, 168)}, e: 'neutral'},
  {n: '10-wide-stance',p: {footR: [352, FEET - 18], footL: [728, FEET - 18], handR: rest(-92, 168), handL: rest(+95, 168)}, e: 'neutral'},
  {n: '11-flat-low',   p: {handR: [408, BASE_Y + 315], handL: rest(+95, 168)}, e: 'neutral', curl: 0.12},
  {n: '12-photo-gaze', p: {handR: [468, BASE_Y - 236], handL: [610, BASE_Y - 244], headTilt: 9}, e: 'wonder', curl: 0.3},
];

for (const {n, p, e, curl, grip} of POSES) {
  backdrop('v4 M1 — ' + n);
  drawHuman(ctx, {
    base: B, scale: S, facing: -1,
    p: pose(p),
    expr: EXPR[e] ?? EXPR.neutral,
    curlNear: curl ?? 0.3, gripNear: grip ?? 0, curlFar: 0.22,
  });
  const out = join(OUT, `still4-${n}.png`);
  writeFileSync(out, canvas.toBuffer('image/png'));
  console.log('still', out);
}
