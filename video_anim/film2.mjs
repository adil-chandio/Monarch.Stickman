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
  clamp01, lerp, paperTexture, vignette, flicker, setInkJitter, noise1,
} from './lib/draw.mjs';
import {drawHuman, pose, EXPR, blendE, skeleton, P as BODY_P} from './lib/body.mjs';
import {
  paintRoomBack, paintTableBack, paintTableFront, paintTeaCup, paintPhoto, paintSteam,
  paintCurtain, paintDust, ROOM,
} from './lib/room.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const W = Number(process.env.W ?? 1080);
const H = Number(process.env.H ?? 1920);
const FPS = Number(process.env.FPS ?? 24);   // v4: locked 24 fps, on-twos cadence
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
  // focus breathing: the gate's weave in glass — only in the ECU holds
  const ecuBreath = tri(t, 0.15, 0.8, 1.9, 2.55) + tri(t, 14.0, 14.7, 18.2, 19.0);
  zoom *= 1 + ecuBreath * 0.012 * Math.sin(2 * Math.PI * 0.13 * t + 0.7);
  // handheld breath, tuned down 30%; gate weave ±1.5px @ 0.8 Hz on top
  cx += Math.sin(t * Math.PI * 2 * 0.8) * 1.5;
  cx += Math.sin(t * 0.55) * 1.6 + Math.sin(t * 1.31 + 1.7) * 0.7;
  cy += Math.cos(t * 0.47 + 0.6) * 1.5 + Math.cos(t * 1.13 + 0.3) * 0.6;
  zoom *= 1 + 0.0035 * Math.sin(t * 1.35 + 0.4);
  return {zoom, cx, cy};
}

/** the grade: warm key, cool fill — cinema contrast without clipping anything */
function grade(ctx, W, H, t) {
  ctx.save();
  // warm key from the upper left
  ctx.globalCompositeOperation = 'soft-light';
  const warm = ctx.createLinearGradient(0, 0, W * 0.72, H * 0.78);
  warm.addColorStop(0, 'rgba(255,196,120,0.45)');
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
  // anticipation: the hand dips before it rises — sell the intention
  const anticSip = sstep(8.05, 8.68, t) * (1 - sstep(8.72, 9.3, t));
  const teaTarget = mix2(walkR, cupPos, raise);
  teaTarget[1] += anticSip * 22; teaTarget[0] += anticSip * 8;

  // photograph
  const photoHeld = tri(t, 12.8, 13.9, 19.9, 21.1);
  const photoHold = [x - 142, BASE_Y - 232];
  // anticipation: drop first, then commit — the body reaches before the mind does
  const anticReach = sstep(11.5, 12.25, t) * (1 - sstep(12.35, 12.95, t));
  const photoTarget = mix2(walkR, photoHold, photoHeld);
  photoTarget[1] += anticReach * 30; photoTarget[0] += anticReach * 10;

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

  // --- moving hold: blinks on a seeded cadence — dead eyes never read as alive
  const BLINKS = [[2.9, .19], [6.35, .17], [9.75, .21], [13.15, .16], [19.35, .22], [22.85, .18], [26.3, .22]];
  let lidBoost = 0;
  for (const [bt, dur] of BLINKS) {
    const u = (t - bt) / dur;
    if (u > 0 && u < 1) {
      const tri2 = u < 0.42 ? u / 0.42 : 1 - (u - 0.42) / 0.58;
      if (tri2 > lidBoost) lidBoost = tri2;
    }
  }
  if (lidBoost > 0) expr = {...expr, lid: Math.min(1, (expr.lid ?? 0.06) + lidBoost * 0.92)};
  // --- micro-saccades while he holds the photograph — the eyes keep living
  const sac = sstep(11.4, 12.4, t) * (1 - sstep(20.6, 21.4, t));
  expr = {...expr, gaze: (expr.gaze ?? 0) + (noise1(t * 1.7 + 7.3) - 0.5) * 0.22 * sac,
                   gazeY: (expr.gazeY ?? 0) + (noise1(t * 2.3 + 3.1) - 0.5) * 0.14 * sac};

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

let farScratch = null;
export function drawFrame(ctx, t) {
  const fIdx = Math.round(t * FPS);
  setInkJitter(fIdx % 2 === 0 ? 0.35 : 0, fIdx);
  ctx.clearRect(0, 0, W, H);
  const cam = camera(t);
  ctx.save();
  ctx.translate(540, 1150);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.cx, -cam.cy);

  const shaft = 0.85 + 0.5 * sstep(0, 30, t);          // v4: the dawn arc, 0.85 -> 1.35 over 30 s
  // 2.5D parallax without a scene split: the far room renders into a scratch
  // canvas and is stamped back at 0.88 of the zoom about the camera pivot;
  // the underlay fills the 1% border the shrink leaves open
  if (!farScratch) farScratch = createCanvas(W, H);
  const fctx = farScratch.getContext('2d');
  fctx.clearRect(0, 0, W, H);
  fctx.fillStyle = '#5E6259';
  fctx.fillRect(0, 0, W, H);
  paintRoomBack(fctx, W, H, t, {dust: false, shaft});
  const zf = Math.pow(cam.zoom, -0.14);   // far layer lags the zoom (apparent = zoom^0.86)
  ctx.save();
  ctx.translate(cam.cx, cam.cy); ctx.scale(zf, zf); ctx.translate(-cam.cx, -cam.cy);
  ctx.drawImage(farScratch, 0, 0);
  ctx.restore();
  // dust rides nearer the lens than the wall
  const zd = Math.pow(cam.zoom, -0.05);   // dust almost rides with the room
  ctx.save();
  ctx.translate(cam.cx, cam.cy); ctx.scale(zd, zd); ctx.translate(-cam.cx, -cam.cy);
  paintDust(ctx, t, {boost: 0.75 + 0.55 * Math.max(0, Math.min(1, (shaft - 0.85) / 0.5))});
  ctx.restore();
  // the curtain is closest of the three — it leads the light
  const zg = Math.pow(cam.zoom, 0.18);    // curtain leads the zoom (apparent = zoom^1.18)
  ctx.save();
  ctx.translate(cam.cx, cam.cy); ctx.scale(zg, zg); ctx.translate(-cam.cx, -cam.cy);
  if (process.env.NOCURTAIN !== '1') paintCurtain(ctx, t, 0.75 + 0.5 * Math.max(0, Math.min(1, (shaft - 0.85) / 0.5)));
  ctx.restore();
  if (process.env.FILM_DEBUG === 'stamp') { return; }
  paintTableBack(ctx);
  paintTableFront(ctx);

  const st = charState(t);
  const pelvisY = BASE_Y + st.bob * -1;
  const expr = {...st.expr, gaze: st.gaze, gazeY: st.gazeY};
  // solve the actual rig for prop anchoring — the cup and the photograph
  // ride the palm, never a blended guess (v4 §1.4)
  const sk = skeleton([st.x, pelvisY], st.pose, S, flip);
  const faDx = sk.handR[0] - sk.elbowR[0], faDy = sk.handR[1] - sk.elbowR[1];
  const faLen = Math.hypot(faDx, faDy) || 1;
  const faNx = faDx / faLen, faNy = faDy / faLen;
  const palm = [sk.handR[0] + faNx * BODY_P.hand * 0.62 * S,
                sk.handR[1] + faNy * BODY_P.hand * 0.62 * S];
  st.cupPos = mix2(CUP_TABLE, palm, st.raise);
  st.cupTilt = st.raise > 0.02 ? Math.atan2(faNy, faNx) * 0.35 : 0;
  st.palm = palm;
  drawHuman(ctx, {
    base: [st.x, pelvisY], scale: S, p: st.pose, expr, facing: flip,
    curlNear: 0.3 + 0.25 * st.raise, gripNear: st.raise, curlFar: 0.22,
  });

  // the photograph: on the table, or held up in both hands at an angle
  const held = sstep(12.8, 13.9, t) * (1 - sstep(19.9, 21.0, t));
  if (held > 0.02) {
    const tr = held * held;   // tremble lives only in the held state
    const pos = mix2(PHOTO_TABLE, [st.palm[0], st.palm[1] - 12], held);
    pos[0] += Math.sin(t * Math.PI * 2 * 4.5) * 0.6 * tr;
    pos[1] += Math.cos(t * Math.PI * 2 * 3.9) * 0.45 * tr;
    paintPhoto(ctx, pos[0], pos[1], 88, 60, {tilt: lerp(-0.05, flip * 0.52, held), lift: held});
    // specular sweep — the photograph answers the light
    const sw = sstep(15.05, 15.9, t) * (1 - sstep(17.0, 17.9, t));
    if (sw > 0.02) {
      const env = Math.sin(sw * Math.PI);
      ctx.save();
      ctx.translate(pos[0], pos[1]);
      ctx.rotate(lerp(-0.05, flip * 0.52, held));
      ctx.beginPath(); ctx.rect(-36, -22, 72, 44); ctx.clip();
      const sx = -95 + sw * 190;
      const gg = ctx.createLinearGradient(sx - 24, 0, sx + 24, 0);
      gg.addColorStop(0, 'rgba(255,255,240,0)');
      gg.addColorStop(0.5, `rgba(255,255,240,${0.55 * env})`);
      gg.addColorStop(1, 'rgba(255,255,240,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = gg;
      ctx.fillRect(-44, -30, 88, 60);
      ctx.restore();
    }
  } else {
    // lying flat on the table, foreshortened into the surface
    ctx.save();
    ctx.translate(PHOTO_TABLE[0], PHOTO_TABLE[1]);
    ctx.scale(1, 0.44);
    paintPhoto(ctx, 0, 0, 88, 80, {tilt: -0.05});
    ctx.restore();
  }

  // the cup, on the table or at his lips
  paintTeaCup(ctx, st.cupPos[0], st.cupPos[1], 1.15, st.cupTilt);
  // steam rides his exhale in the 21.3–24.3 s window
  const exhale = Math.exp(-(((t - 22.3) ** 2) / 1.4));
  paintSteam(ctx, st.cupPos[0], st.cupPos[1] - 16, t, {height: 62 * (1 + 0.5 * exhale), n: 3, sway: 8 + 3 * exhale});

  // halation — bright sources bleed like real film stock
  {
    const sunX = ROOM.windowRect[0] + (ROOM.windowRect[2] - ROOM.windowRect[0]) * 0.66;
    const sunY = ROOM.windowRect[3] - (ROOM.windowRect[3] - ROOM.windowRect[1]) * 0.16;
    const sunPulse = 0.16 + 0.11 * sstep(24.5, 29.5, t);
    const bloom = (x, y, r, rgb, a) => {
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, rgb.replace('A', a.toFixed(3)));
      g.addColorStop(1, rgb.replace('A', '0'));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bloom(sunX, sunY, 165, 'rgba(255,226,160,A)', sunPulse);
    bloom(sunX, sunY, 60, 'rgba(255,244,214,A)', sunPulse * 0.9);
    bloom(838, 1000, 62, 'rgba(120,255,214,A)', 0.09 + 0.03 * Math.sin(t * 1.1));
    if (held > 0.4) {
      const glint = sstep(15.0, 15.9, t) * (1 - sstep(17.0, 17.9, t));
      if (glint > 0.02) bloom(st.palm[0] - 6, st.palm[1] - 10, 52, 'rgba(255,244,214,A)', 0.28 * Math.sin(glint * Math.PI));
    }
    ctx.restore();
  }

  ctx.restore();

  grade(ctx, W, H, t);
  // rack focus on the push toward the eyes: cross-dissolved periphery haze,
  // peaking inside the CU — never per-frame convolution
  const rf = tri(t, 13.9, 15.6, 17.6, 20.6);
  if (rf > 0.02) {
    const rfg = ctx.createRadialGradient(540, 1050, 280, 540, 1050, 1150);
    rfg.addColorStop(0, 'rgba(196,206,222,0)');
    rfg.addColorStop(1, `rgba(196,206,222,${0.5 * rf})`);
    ctx.save(); ctx.fillStyle = rfg; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  vignette(ctx, W, H, {strength: 0.22 + 0.02 * Math.sin(t * 0.6)});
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
  // black floor: nothing in the scene prints below #141010 — only the fades own black
  ctx.save();
  ctx.globalCompositeOperation = 'lighten';
  ctx.fillStyle = '#141010';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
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
  const out = join(OUT, 'The_Photograph_1080x1920_v4_silent.mp4');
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
