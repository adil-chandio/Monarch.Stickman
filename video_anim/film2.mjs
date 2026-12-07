/**
 * film2.mjs — "The Photograph".
 *
 * 30 seconds, silent, 1080x1920. A man wakes to morning light, makes tea, finds a
 * photograph on the table — two figures on a beach, a life before — and looks out
 * the window. Every frame is computed here: the room, the light, the dust, the man.
 *
 * No images. No slides. No voice-over. No captions.
 */

import {createCanvas} from '@napi-rs/canvas';
import {spawn} from 'node:child_process';
import {writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

import {
  clamp01, lerp, paperTexture, vignette, flicker,
} from './lib/draw.mjs';
import {drawHuman, pose, EXPR, blendE} from './lib/body.mjs';
import {
  paintRoomBack, paintTableBack, paintTableFront, paintTeaCup, paintPhoto, paintSteam,
} from './lib/room.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const W = Number(process.env.W ?? 1080);
const H = Number(process.env.H ?? 1920);
const FPS = Number(process.env.FPS ?? 30);
const DUR = 30;
const OUT = join(HERE, 'out');
mkdirSync(OUT, {recursive: true});

const FFMPEG = process.env.FFMPEG
  || (existsSync('/tmp/v/lib/python3.11/site-packages/imageio_ffmpeg/binaries/ffmpeg-linux-x86_64-v9.0.2')
    ? '/tmp/v/lib/python3.11/site-packages/imageio_ffmpeg/binaries/ffmpeg-linux-x86_64-v9.0.2'
    : 'ffmpeg');

const S = 1.24;                    // the man: rig units -> pixels (he owns the frame now)
const FEET = 1780;                 // floor line the boot soles stand on
const BASE_Y = FEET - (740 - 360) * S;   // 1780 - 471 = 1309; head centre ~965
const CHAR_X = 610;                // he stands to the table's right, facing it and the window
const CUP_TABLE = [330, 1308];
const PHOTO_TABLE = [480, 1334];
const flip = -1;                   // he faces the window (screen-left)

const sstep = (a, b, t) => {
  const u = clamp01((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const tri = (t, a, b, c, d) => sstep(a, b, t) * (1 - sstep(c, d, t));   // up, hold, down
const mix2 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];

/* ------------------------------------------------------------------ camera */

function camera(t) {
  // [time, zoom, cx, cy] — the cut is invisible, the light does the editing
  const keys = [
    [0.0, 2.60, 462, 1302],
    [2.4, 2.60, 462, 1302],
    [4.8, 1.17, 532, 1178],
    [6.6, 1.32, 566, 1252],
    [9.0, 1.48, 576, 1268],
    [12.2, 1.57, 552, 1272],
    [13.8, 1.85, 522, 1256],
    [16.4, 2.12, 532, 1012],
    [19.6, 2.00, 532, 1012],
    [21.2, 1.52, 550, 1150],
    [24.2, 1.26, 522, 1180],
    [30.0, 1.33, 528, 1158],
  ];
  let zoom = keys[0][1], cx = keys[0][2], cy = keys[0][3];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, z0, x0, y0] = keys[i];
    const [t1, z1, x1, y1] = keys[i + 1];
    if (t >= t0 && t <= t1) {
      const u = clamp01((t - t0) / (t1 - t0));
      const k = u * u * (3 - 2 * u);
      zoom = lerp(z0, z1, k); cx = lerp(x0, x1, k); cy = lerp(y0, y1, k);
    }
  }
  if (t > keys[keys.length - 1][0]) { zoom = keys[keys.length - 1][1]; cx = keys[keys.length - 1][2]; cy = keys[keys.length - 1][3]; }
  // handheld breath: never a ruler-straight move
  cx += Math.sin(t * 0.55) * 2.3 + Math.sin(t * 1.31 + 1.7) * 1.0;
  cy += Math.cos(t * 0.47 + 0.6) * 2.1 + Math.cos(t * 1.13 + 0.3) * 0.9;
  zoom *= 1 + 0.0035 * Math.sin(t * 1.35 + 0.4);
  return {zoom, cx, cy};
}

/** the grade: warm key, cool fill — cinema contrast without clipping anything */
function grade(ctx, W, H, t) {
  ctx.save();
  // warm key from the upper left
  ctx.globalCompositeOperation = 'soft-light';
  const warm = ctx.createLinearGradient(0, 0, W * 0.72, H * 0.78);
  warm.addColorStop(0, 'rgba(255,196,120,0.55)');
  warm.addColorStop(0.45, 'rgba(220,190,160,0.18)');
  warm.addColorStop(1, 'rgba(90,110,135,0.35)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);
  // cool fill in the lower right so the blacks breathe teal
  const cool = ctx.createRadialGradient(W * 0.95, H * 0.95, 40, W * 0.95, H * 0.95, H * 0.95);
  cool.addColorStop(0, 'rgba(38,62,84,0.5)');
  cool.addColorStop(1, 'rgba(38,62,84,0)');
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/* --------------------------------------------------------------- character */

function charState(t) {
  // --- locomotion: enter from the right edge, stop at the table
  const walkU = sstep(3.4, 6.4, t);
  const x = lerp(1210, CHAR_X, walkU);
  const walking = walkU > 0.005 && walkU < 0.995;
  const phase = ((1210 - x) / 148) * Math.PI;      // stride locked to distance walked
  const settle = sstep(6.1, 7.0, t);               // ease the feet into a standing stance
  const bob = walking ? Math.abs(Math.sin(2 * phase)) * 9 : 0;

  // --- breathing
  const breathe = 1 + 0.02 * Math.sin(t * 1.35);

  // --- arms: IK targets the whole time; rest positions, then tea, then photograph
  const restR = [x - 92, BASE_Y + 168 + Math.sin(t * 1.35) * 2.4];
  const restL = [x + 95, BASE_Y + 168 + Math.sin(t * 1.35 + 0.6) * 2.4];
  const swing = walking ? Math.sin(phase) : 0;
  const walkR = [restR[0] - swing * 46, restR[1] - Math.abs(swing) * 6];
  const walkL = [restL[0] + swing * 46, restL[1] - Math.abs(swing) * 6];

  // tea
  const raise = tri(t, 8.7, 9.5, 10.9, 11.9);
  const cupPos = mix2(CUP_TABLE, [x - 26, BASE_Y - 316], raise);
  const teaTarget = mix2(walkR, cupPos, raise);

  // photograph
  const photoHeld = tri(t, 12.8, 13.9, 19.9, 21.1);
  const photoHold = [x - 142, BASE_Y - 232];
  const photoTarget = mix2(walkR, photoHold, photoHeld);

  // bend stays +1 throughout: the elbow always drops below the shoulder–hand line.
  // Sweeping the bend through zero made the elbow pop above the head (a salute).
  const useRest = raise < 0.02 && photoHeld < 0.02;
  const handR = useRest
    ? (walking ? walkR : mix2(walkR, restR, settle))
    : (photoHeld > 0.02 ? photoTarget : teaTarget);
  const handL = walking ? walkL : mix2(walkL, restL, settle);

  // --- feet: IK always; the final stance is two feet planted in an easy A
  const foot = (ph, off) => {
    const fx = x + flip * Math.cos(ph) * 68;
    const fy = FEET - 18 - Math.max(0, Math.sin(ph)) * 34;
    return [fx, fy];
  };
  const strideR = foot(phase, 1), strideL = foot(phase + Math.PI, -1);
  const footR = mix2(strideR, [x - 88, FEET - 18], settle);
  const footL = mix2(strideL, [x + 92, FEET - 18], settle);
  const liftR = Math.max(0, Math.sin(phase)) * (1 - settle);
  const liftL = Math.max(0, Math.sin(phase + Math.PI)) * (1 - settle);
  const footAR = walking ? lerp(12, 30, clamp01(liftR)) : 12;
  const footAL = walking ? lerp(12, 30, clamp01(liftL)) : 12;

  // --- torso: walks with a touch of forward intent, settles, breathes
  const lean = walking ? lerp(1.5, 5.5, 1 - settle) : lerp(5.5, 1.5, sstep(6.1, 7.4, t));
  const hipTilt = walking ? Math.sin(phase) * 2.6 * (1 - settle) : 0;
  const shoulderTilt = walking ? -Math.sin(phase) * 2.2 * (1 - settle) : 0;

  // --- head: down to the photograph, up to the window at the end
  const toPhoto = tri(t, 11.9, 13.0, 19.9, 20.8);
  const toWindow = tri(t, 20.8, 22.2, 99, 100);
  const headTilt = 2 + toPhoto * 11 - toWindow * 12;
  const gazeY = toPhoto * 0.42 - toWindow * 0.55;
  const gaze = -toWindow * 0.3;

  // --- expression: neutral -> soft (sip) -> wonder (photo) -> soft -> close
  let expr = EXPR.neutral;
  expr = blendE(expr, EXPR.soft, tri(t, 8.8, 9.6, 10.4, 11.6));
  expr = blendE(expr, EXPR.wonder, tri(t, 12.2, 13.3, 14.6, 15.8));
  expr = blendE(expr, EXPR.soft, tri(t, 16.3, 17.5, 19.6, 21.0));
  expr = blendE(expr, EXPR.close, tri(t, 24.3, 26.0, 99, 100));

  // --- hair: strands lag and swing with the walk, then settle
  const hairStrands = [];
  for (let i = 0; i < 10; i++) {
    const sway = walking
      ? Math.sin(phase * 2 - i * 0.45) * 1.15 * (1 - settle)
      : Math.sin(t * 1.35 + i * 0.7) * 0.06;
    hairStrands.push(sway + (i % 3 - 1) * 0.08);
  }

  return {
    x, bob, raise, cupPos, photoHeld, photoHold, expr,
    pose: pose({
      lean, bend: 0, lift: -bob / S * 0 + 0, sway: 0,
      hipTilt, shoulderTilt, headTilt, headTurn: 0, look: 0,
      squash: breathe,
      handR, handL, footR, footL,
      footAR, footAL,
      hairStrands,
    }),
    gaze, gazeY,
  };
}

/* ------------------------------------------------------------------ render */

export function drawFrame(ctx, t) {
  ctx.clearRect(0, 0, W, H);
  const cam = camera(t);
  ctx.save();
  ctx.translate(540, 1150);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.cx, -cam.cy);

  const shaft = 0.9 + 0.38 * sstep(25.5, 29.5, t);   // the light comes up for the ending
  paintRoomBack(ctx, W, H, t, {dust: true, shaft});
  paintTableBack(ctx);
  paintTableFront(ctx);

  const st = charState(t);
  const pelvisY = BASE_Y + st.bob * -1;
  const expr = {...st.expr, gaze: st.gaze, gazeY: st.gazeY};
  drawHuman(ctx, {
    base: [st.x, pelvisY], scale: S, p: st.pose, expr, facing: flip,
  });

  // the photograph: on the table, or held up in both hands at an angle
  const held = sstep(12.8, 13.9, t) * (1 - sstep(19.9, 21.0, t));
  if (held > 0.02) {
    const pos = mix2(PHOTO_TABLE, st.photoHold, held);
    paintPhoto(ctx, pos[0], pos[1], 88, 60, {tilt: lerp(-0.05, flip * 0.52, held), lift: held});
  } else {
    // lying flat on the table, foreshortened into the surface
    ctx.save();
    ctx.translate(PHOTO_TABLE[0], PHOTO_TABLE[1]);
    ctx.scale(1, 0.44);
    paintPhoto(ctx, 0, 0, 88, 80, {tilt: -0.05});
    ctx.restore();
  }

  // the cup, on the table or at his lips
  const cupTilt = st.raise > 0.5 ? -0.5 * st.raise : 0;
  paintTeaCup(ctx, st.cupPos[0], st.cupPos[1], 1.45, cupTilt);
  paintSteam(ctx, st.cupPos[0], st.cupPos[1] - 16, t, {height: 62, n: 3, sway: 8});

  ctx.restore();

  grade(ctx, W, H, t);
  vignette(ctx, W, H, {strength: 0.26 + 0.02 * Math.sin(t * 0.6)});
  // film grain: a scatter of warm and cold flecks, seeded per frame
  const seed = Math.floor(t * FPS);
  for (let i = 0; i < 300; i++) {
    const s = seed * 1.71 + i * 3.33;
    const x = ((Math.sin(s * 127.1) * 43758.5453) % 1 + 1) % 1 * W;
    const y = ((Math.sin(s * 311.7) * 12543.21) % 1 + 1) % 1 * H;
    const a = 0.028 + 0.03 * (((Math.sin(s * 74.7) * 24634.6345) % 1 + 1) % 1);
    ctx.fillStyle = i % 2 ? `rgba(18,15,12,${a})` : `rgba(255,250,238,${a})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  flicker(ctx, W, H, t);
  // fade in from black; fade out to black for the last 0.9s
  if (t < 1.15) {
    ctx.save();
    ctx.fillStyle = `rgba(8,7,6,${1 - sstep(0.15, 1.15, t)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  } else if (t > 29.0) {
    ctx.save();
    ctx.fillStyle = `rgba(8,7,6,${sstep(29.0, 30.0, t)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

/* -------------------------------------------------------------------- main */

const stillsArg = process.argv.find(a => a.startsWith('--stills='));
const stills = stillsArg ? stillsArg.split('=')[1].split(',').map(Number) : null;

const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');

if (stills) {
  for (const t of stills) {
    drawFrame(ctx, t);
    const p = join(OUT, `still2-${t.toFixed(2)}.png`);
    writeFileSync(p, canvas.toBuffer('image/png'));
    console.log('still', p);
  }
} else {
  const out = join(OUT, 'The_Photograph_1080x1920_silent.mp4');
  const total = Math.round(DUR * FPS);
  const enc = spawn(FFMPEG, [
    '-v', 'error', '-y',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    '-x264-params', 'keyint=60:min-keyint=30',
    out,
  ], {stdio: ['pipe', 'inherit', 'inherit']});

  (async () => {
    for (let f = 0; f < total; f++) {
      const t = f / FPS;
      drawFrame(ctx, t);
      const src = ctx.getImageData(0, 0, W, H).data;
      const buf = Buffer.allocUnsafe(src.length);
      buf.set(src);
      if (!enc.stdin.write(buf)) await new Promise(r => enc.stdin.once('drain', r));
      if (f % 60 === 0) console.log(`frame ${f}/${total}  t=${t.toFixed(2)}s`);
    }
    enc.stdin.end();
    await new Promise((res, rej) => enc.on('close', c => (c === 0 ? res() : rej(new Error('encode failed ' + c)))));
    console.log('done', out);
  })().catch(e => { console.error(e); process.exit(1); });
}
