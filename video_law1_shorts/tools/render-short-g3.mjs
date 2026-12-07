/**
 * Vertical short renderer, generation 3.
 *
 * Generation 1 was a slideshow with captions. Generation 2 fixed sync. This one
 * is built around what the forensic pass on the reference actually found:
 *
 *  - the reference's "animation" is **expression swaps on a held plate**, not
 *    motion (measured: kid mouth region diff 50.6 on swap frames, 1.5 off them;
 *    boss never changes at all). So we composite extracted expression heads onto
 *    a static body plate and swap them on story beats.
 *  - the reference's captions are **phrase groups held ~1.3 s**, not a word-by-
 *    word ticker (measured 6 events in 12.8 s, we were shipping 17 in 13.5 s).
 *  - the reference is **loud** (-8.5 LUFS, LRA 3.2) and the bed never stops.
 *  - the reference's own plate *drifts* (+/-18 px). That is a defect, not a
 *    style, so our plate is rock solid and all motion is intentional camera.
 *
 * The render is a single pass: every frame is drawn to a canvas, encoded as raw
 * RGBA into a libx264 pipe, and the audio (voice + room + bed + SFX + score)
 * is built separately and muxed with `-c:v copy`.
 */

import {spawnSync, spawn} from 'node:child_process';
import {readFileSync, mkdirSync, existsSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {createCanvas, loadImage, GlobalFonts} from '@napi-rs/canvas';

import {buildBeats, lintBeats, loopScore} from './beat-sheet.mjs';
import {planCuts, cameraAt, PLATE_FOCUS} from './camera.mjs';
import {makeKaraoke} from './karaoke-captions.mjs';
import {buildSfx} from './sound-design.mjs';
import {speechRegion, buildCues, lintCues} from './caption-timing.mjs';
import {EXPRESSION_NAMES, BOSS_EXPRESSION_NAMES, BOSS_BEAT_EXPRESSION} from './expressions.mjs';
import {buildRig, auditCoverage} from './rigs.mjs';
import {buildScenes} from './scenes.mjs';
import {warp, poseAt} from './puppet.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const SKILL_FONTS = resolve(ROOT, '../../.agents/skills/directing-stickman-videos/assets/fonts');
const REPO_FONTS = resolve(ROOT, '../video_law1/fonts');
const FONTS = process.env.STICKMAN_FONTS || (existsSync(join(SKILL_FONTS, 'ArchivoBlack.ttf')) ? SKILL_FONTS : REPO_FONTS);
const KARAOKE_FONT = ['ArchivoBlack.ttf', 'Inter_900Black.ttf', 'Inter_800ExtraBold.ttf']
  .map(f => join(FONTS, f)).find(f => existsSync(f));

const W = Number(process.env.W ?? 720);
const H = Number(process.env.H ?? 1280);
const FPS = Number(process.env.FPS ?? 60);
const HANDHELD = Number(process.env.HANDHELD ?? 1);
const TARGET_I = Number(process.env.TARGET_I ?? -9.0);
const OUT = join(ROOT, 'ledger/output');
const AUD = join(ROOT, 'audio');

const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = x => x * x * (3 - 2 * x);

function log(...a) { console.log('[render]', ...a); }

function run(argv, opts = {}) {
  const r = spawnSync(argv[0], argv.slice(1), {encoding: 'utf8', maxBuffer: 1 << 28, ...opts});
  if (r.status !== 0) {
    throw new Error(`${argv.slice(0, 4).join(' ')} failed (${r.status}):\n${r.stderr?.slice(-2000)}`);
  }
  return r;
}

function probeDuration(file) {
  // ffprobe is not guaranteed (imageio-ffmpeg ships only ffmpeg), and the
  // container duration is not needed here — decoding the stream gives it exactly.
  const r = spawnSync(FFMPEG, ['-hide_banner', '-i', file, '-f', 'null', '-'],
    {encoding: 'utf8', maxBuffer: 1 << 28});
  const m = /time=(\d+):(\d+):([\d.]+)/.exec(r.stderr ?? '');
  if (!m) return 0;
  return (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]);
}

// ---------------------------------------------------------------------------
// Plates
// ---------------------------------------------------------------------------
/** Pre-scale a plate to a working buffer and read its pixels once. */
async function plateBuffer(img, outW, outH) {
  const scale = Math.max(outW / img.width, outH / img.height);
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const c = createCanvas(w, h);
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h);
  return {w, h, data: new Uint8ClampedArray(data.data)};
}

async function loadPlates() {
  const dir = join(ROOT, 'art/plates/v2');
  if (!existsSync(join(dir, 'p3-kid.png'))) throw new Error('v2 plates missing p3-kid.png');
  const plates = {};
  for (const [key, file] of Object.entries({
    'p1-wide': 'p1-wide.png',
    'p2-boss': existsSync(join(dir, 'p2-boss-body.png')) ? 'p2-boss-body.png' : 'p2-boss.png',
    'p3-kid': 'p3-kid.png',
  })) {
    plates[key] = await loadImage(join(dir, file));
  }
  return plates;
}

const FACE_META = existsSync(join(ROOT, 'art/plates/v3/boss-heads/meta.json'))
  ? JSON.parse(readFileSync(join(ROOT, 'art/plates/v3/boss-heads/meta.json'), 'utf8'))
  : null;

async function loadFaces(set, names) {
  // `boss-heads/` is the head-only set produced by tools/cut-faces.py: the raw
  // expression cells still carry the suit collar, which lands on the body plate's
  // own collar as a dark blob. Prefer the cut set when it exists.
  const raw = join(ROOT, 'art/plates/v3', set);
  const dir = existsSync(raw.replace(/boss-faces$/, 'boss-heads')) && set === 'boss-faces'
    ? raw.replace(/boss-faces$/, 'boss-heads') : raw;
  const out = {};
  for (const name of names) {
    const p = join(dir, `${name}.png`);
    if (existsSync(p)) out[name] = await loadImage(p);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

/**
 * Cover-fit a plate into the frame while the camera zooms and pans.
 *
 * `zoom` is relative to "plate exactly covers frame": 1.0 means cover-fit at
 * rest. Panning is clamped against the overscan that zoom actually creates, so
 * the camera can never reveal a plate edge — which is the bug that produced
 * black bars in generation 1.
 */
function drawPlate(ctx, img, cam, roll, shakeX, shakeY) {
  const scale = Math.max(W / img.width, H / img.height) * cam.zoom;
  const dw = img.width * scale;
  const dh = img.height * scale;

  // available overscan at this zoom, in destination pixels
  const overX = Math.max(0, (dw - W) / 2);
  const overY = Math.max(0, (dh - H) / 2);

  // Focus point of the plate should sit at the centre of the frame, offset by
  // the authored pan. Clamped so we never expose an edge.
  const [fx, fy] = cam.focus;
  let dx = W / 2 - fx * dw - cam.panX * overX;
  let dy = H / 2 - fy * dh - cam.panY * overY;
  dx = Math.min(0, Math.max(W - dw, dx));
  dy = Math.min(0, Math.max(H - dh, dy));

  ctx.save();
  // Roll about the frame centre. 0.0016 rad max = 0.09 deg, enough to read as
  // a real camera rather than a scan.
  ctx.translate(W / 2, H / 2);
  ctx.rotate(roll);
  ctx.translate(-W / 2, -H / 2);
  ctx.drawImage(img, dx + shakeX * W, dy + shakeY * H, dw, dh);
  ctx.restore();

  return {dw, dh, dx, dy, scale};
}

/**
 * Where the composited head sits on a plate. Values are fractions of the plate
 * image, measured once from the artwork, so the sprite lands on the drawn neck.
 */
const HEAD_ANCHOR = {
  // Measured from art/plates/v2/p3-kid.png (1152x2048):
  //   shirt/collar top y = 0.477, shirt centre x = 0.523
  //   the shoulder span is x 0.309..0.736 = 0.427 W, and on the wide plate the
  //   kid's head is 0.155 of the *frame* width, so head/plate is proportional
  // From the expression sprite (832x832): head spans y 0.10..0.83 and its neck
  // meets the collar at y 0.875.
  'p2-boss': {
    // Measured off art/plates/v2/p2-boss.png — the SAME close-up framing with the
    // boss's head still on (768x1376). In that plate the head+hair box is
    //   0.398 W wide, its centre is x 0.4987, and the chin sits at y 0.5785
    // which is the target the composited head has to hit. (The headless plate's
    // socket runs x 0.434..0.539 wide, centre 0.486, top edge y 0.545 — so the
    // head also has to be wide enough to cover that socket, and 0.398 W is.)
    //
    // The sprite is head-only and cropped to its ink, so it is fitted by WIDTH:
    // the boss's head+hair is 342 px of a 343 px canvas, i.e. one sprite W is one
    // head W. Fitting by canvas height (what this used to do) scaled the skull by
    // 307/214 and dropped its shoulders onto the collar.
    x: 0.4987, y: 0.5785, headW: 0.3984, headOnly: true, rotate: 0.0,
  },
  'p3-kid': {
    x: 0.523, y: 0.478,
    // The sprite is mostly air: head occupies y 0.10..0.83 (0.73 of its height)
    // and the neck tip is at y 0.875. Target head height is 0.245 of the plate
    // (measured on p1-wide where the composition is authored), so the whole
    // sprite is 0.245/0.73 = 0.3356 plate-heights tall.
    spriteH: 0.3356, spriteNeckY: 0.875,
    rotate: -0.02,
  },
};

function drawFace(ctx, plate, faceMap, plateKey, expression, geom, cam) {
  const anchor = HEAD_ANCHOR[plateKey];
  if (!anchor || !faceMap) return;
  // A plate that was drawn WITH a face (p2-boss, p1-wide) must never get a second
  // one: only the headless body plate takes a composited head.
  if (!String(plate?.src ?? '').includes('body') && plateKey === 'p2-boss') return;
  const face = faceMap[expression] ?? faceMap.neutral;
  if (!face) return;

  // Scale the sprite by HEIGHT, not width. The sheet cells carry different
  // amounts of air around the head (the grin cells are wider), so a height
  // match is the only one that keeps the skull the same size across all six
  // expressions. Then seat the sprite's neck on the plate's collar.
  // `boss-heads/` is cropped to the union of the six sprites' ink, so the canvas
  // IS the head box: fitting its width is fitting the skull's width, and the chin
  // is its bottom row. (Fitting by canvas *height* — what this used to do — made
  // the skull 2.6x life size and dropped its shoulders onto the collar.)
  // Per-expression registration (boss-heads/meta.json): the six cells were drawn
  // at slightly different heights and sizes, so each sprite carries its own chin
  // row and its own head width. Fitting the width and anchoring the chin keeps the
  // skull identical across expressions *and* the jaw on the plate's jaw line.
  const cell = anchor.headOnly ? FACE_META?.cells?.[expression] : null;
  // head width in DESTINATION px, then the sprite scale that produces it
  const destW = anchor.headOnly
    ? (anchor.headW * geom.dw) * (face.width / (cell?.headW ?? face.width))
    : face.width * (anchor.spriteH * geom.dh / face.height);
  const destH = face.height * (destW / face.width);

  const px = geom.dx + anchor.x * geom.dw;
  const py = geom.dy + anchor.y * geom.dh;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(anchor.rotate + (geom.roll ?? 0) * 0.35);
  if (anchor.headOnly) {
    // CHIN on the anchor point: the plate's socket jaw line (0.5785 H), which is
    // exactly where the episode's own boss has his chin.
    ctx.drawImage(face, -0.5 * destW, -(cell?.chinY ?? 1) * destH, destW, destH);
  } else {
    // Sprite neck is at fraction `spriteNeckY`; sink it 0.022H below the collar so
    // the collar overlaps the jaw instead of leaving a seam.
    ctx.drawImage(face, -0.5 * destW, -anchor.spriteNeckY * destH + 0.022 * geom.dh, destW, destH);
  }
  ctx.restore();
}

/**
 * Colour grade. The reference is warm, slightly lifted, and has a soft vignette
 * that keeps the eye on the faces. A full-frame canvas filter per frame is far
 * too slow (measured in generation 2), so the grade is two cheap passes:
 * a multiply-warm overlay and a pre-rendered radial vignette.
 */
let vignette = null;
function makeVignette() {
  const c = createCanvas(W, H);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(W / 2, H * 0.46, H * 0.20, W / 2, H * 0.46, H * 0.78);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.62, 'rgba(0,0,0,0.05)');
  grad.addColorStop(1, 'rgba(0,0,0,0.30)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  return c;
}

function grade(ctx, energy) {
  // warm lift
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = `rgba(255,214,170,${0.055 + 0.05 * energy})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  if (!vignette) vignette = makeVignette();
  ctx.drawImage(vignette, 0, 0);

  // a cool shadow tint on the low end, so the vignette does not read as grey
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgba(238,246,255,1)';
  ctx.globalAlpha = 0.10;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/**
 * A hard flash frame at every cut. One frame at 65% white is what makes a cut
 * feel like a hit instead of a splice. Measured against the reference: it has
 * none, which is one of the reasons it reads flat.
 */
function cutFlash(ctx, t, cuts, {dur = 0.075, peak = 0.62} = {}) {
  for (const c of cuts) {
    const dt = t - c;
    if (dt >= 0 && dt < dur) {
      const a = peak * Math.pow(1 - dt / dur, 2);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,250,240,${a})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      return;
    }
  }
}

/**
 * Speed lines behind the punchline. Drawn as thin radial wedges from the centre,
 * alpha-scrolled so they crawl outward — the cheapest way to add kinetic energy
 * to a frame that cannot move.
 */
function speedLines(ctx, t, intensity) {
  if (intensity <= 0.001) return;
  const cx = W / 2, cy = H * 0.46;
  const n = 44;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const seed = Math.sin(i * 91.7) * 43758.5453;
    const rnd = seed - Math.floor(seed);
    const ang = (i / n) * Math.PI * 2 + rnd * 0.05;
    const phase = ((t * (0.9 + rnd * 0.7) + rnd) % 1);
    const r0 = H * (0.22 + phase * 0.52);
    const len = H * (0.05 + rnd * 0.10);
    const a = intensity * (1 - phase) * 0.30 * (0.4 + rnd * 0.6);
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.lineWidth = 1 + rnd * 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0 * 0.92);
    ctx.lineTo(cx + Math.cos(ang) * (r0 + len), cy + Math.sin(ang) * (r0 + len) * 0.92);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Hook card. The premise has to be legible in the first 0.6 s to a muted
 * scroller, so it is a composed title, not a caption.
 */
function drawHook(ctx, t, hook, {inDur = 0.0, hold = 1.05, outDur = 0.34} = {}) {
  // No entrance animation. The title is the anchor frame of the loop, so it is
  // fully present at t = 0 rather than fading up over the first 0.42 s (which
  // made frame 0 a blank room and broke the match with the closing frame).
  const total = inDur + hold + outDur;
  if (t > total) return;
  let a = 1, scale = 1;
  if (t > inDur + hold) { const k = (t - inDur - hold) / outDur; a = 1 - smooth(k); scale = 1 + 0.04 * k; }

  const cx = W / 2, cy = H * 0.335;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Fit the hook to a safe width. A fixed pt size overflowed the frame
  // ("40 saal ka experience" is 25 characters and the previous pass ran off
  // both edges at 0.115 W).
  const SAFE = W * 0.90;
  let big = Math.round(W * 0.125);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = hook.text.split('\n');
  for (const ln of lines) {
    do {
      ctx.font = `700 ${big}px Karaoke`;
      if (ctx.measureText(ln).width <= SAFE) break;
      big -= 2;
    } while (big > 24);
  }
  ctx.font = `700 ${big}px Karaoke`;
  const lh = big * 1.06;
  lines.forEach((ln, i) => {
    const y = (i - (lines.length - 1) / 2) * lh;
    ctx.lineWidth = big * 0.16;
    ctx.strokeStyle = '#101010';
    ctx.lineJoin = 'round';
    ctx.strokeText(ln, 0, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ln, 0, y);
  });

  if (hook.sub) {
    let sb = Math.round(big * 0.66);
    do {
      ctx.font = `700 ${sb}px Karaoke`;
      if (ctx.measureText(hook.sub).width <= SAFE) break;
      sb -= 1;
    } while (sb > 18);
    ctx.font = `700 ${sb}px Karaoke`;
    const y = ((lines.length - 1) / 2) * lh + big * 0.92;
    ctx.lineWidth = sb * 0.18;
    ctx.strokeStyle = '#101010';
    ctx.strokeText(hook.sub, 0, y);
    ctx.fillStyle = '#39e04a';
    ctx.fillText(hook.sub, 0, y);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Audio
// ---------------------------------------------------------------------------

async function buildVoice(script, cues, speechEnd, out) {
  const inputs = [];
  const filters = [];
  const perLine = [];
  // cue.line is a 0-based INDEX into script.lines (see caption-timing.mjs), not
  // the script's `id` string. Resolving by id silently produced zero input
  // streams and amix=inputs=0.
  script.lines.forEach((line, idx) => {
    const firstCue = cues.find(c => c.line === idx);
    if (!firstCue) return;
    const region = speechRegion(join(ROOT, line.file));
    perLine.push({line, region, start: firstCue.start});
  });
  if (!perLine.length) throw new Error('no cue resolved to a voice line');

  perLine.forEach(({line, region, start}, i) => {
    inputs.push('-i', join(ROOT, line.file));
    // Trim the TTS leading pad before placing, or every line lands a pad late
    // (this was the 270 ms sync error fixed in generation 2).
    filters.push(
      `[${i}:a]atrim=start=${region.start.toFixed(4)},asetpts=PTS-STARTPTS,`
      + `aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=mono,`
      + `adelay=${Math.round(start * 1000)}|${Math.round(start * 1000)},`
      + `volume=1.0[v${i}]`
    );
  });

  const roomIdx = perLine.length;
  inputs.push('-i', join(AUD, 'sfx/room.wav'));

  const labels = perLine.map((_, i) => `[v${i}]`).join('');
  filters.push(`${labels}amix=inputs=${perLine.length}:duration=longest:normalize=0,`
    + `apad=whole_dur=${(speechEnd + 3).toFixed(3)},`
    + `highpass=f=85,acompressor=threshold=0.12:ratio=3.2:attack=6:release=120:makeup=1.6,`
    + `asplit=2[dry][toRoom]`);

  // The room. `afir` takes its impulse response as a *second input stream*, not
  // as an option (this build has no `ir_file`). Mixed back at 15 % so the
  // characters sit in a space instead of a vacuum, without a bathroom tail.
  filters.push(`[toRoom][${roomIdx}:a]afir=dry=0.6:wet=0.4:length=0.55,volume=0.15[wet]`);
  filters.push(`[dry][wet]amix=inputs=2:duration=longest:normalize=0[voice]`);

  run([FFMPEG, '-v', 'error', '-y',
    ...inputs,
    '-filter_complex', filters.join(';'),
    '-map', '[voice]', '-ac', '2', '-ar', '48000', out]);
  return out;
}


/**
 * Master: voice + bed + sfx, sidechained so the bed ducks under speech, then
 * loudness-raised to the reference's -9 LUFS with a true-peak ceiling.
 */
async function mixAndMaster({voice, sfx, bed, duration, out}) {
  // ffmpeg's `alimiter` is broken in this build (verified: a 0 dBFS sine in,
  // 0 dBFS out, regardless of `limit`). So the mix is rendered flat here and
  // the gain + limiting are done in Node, where the peak is measurable and the
  // ceiling is a guarantee rather than a request.
  const pre = out.replace(/\.wav$/, '-pre.wav');
  const fc = [
    `[0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,`
      + `equalizer=f=180:t=q:w=1.0:g=-2.2,equalizer=f=3100:t=q:w=1.2:g=+1.8[vox]`,
    `[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,`
      + `volume=0.40,highpass=f=42[bedraw]`,
    `[2:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.80[fx]`,
    `[bedraw][vox]sidechaincompress=threshold=0.045:ratio=3.2:attack=6:release=240:level_sc=1.0[bed]`,
    `[vox][bed][fx]amix=inputs=3:duration=longest:normalize=0,`
      + `highpass=f=30,`
      + `acompressor=threshold=0.20:ratio=2.2:attack=8:release=200:makeup=1.25,`
      + `atrim=0:${duration.toFixed(3)}[mix]`,
  ].join(';');

  run([FFMPEG, '-v', 'error', '-y',
    '-i', voice, '-i', bed, '-i', sfx,
    '-filter_complex', fc, '-map', '[mix]',
    '-ac', '2', '-ar', '48000', '-c:a', 'pcm_f32le', pre]);

  const {readWav, writeWav, limit, applyGain, peakOf, truePeakOf, lufs} = await import('./limiter.mjs');
  const src = readWav(readFileSync(pre));
  const sr = src.sampleRate;

  let I = lufs(src.channels, sr);
  let p = peakOf(src.channels), tp = truePeakOf(src.channels);
  log(`pre  ${I.toFixed(2)} LUFS  sample ${(20 * Math.log10(p)).toFixed(2)}  true ${(20 * Math.log10(tp)).toFixed(2)} dBTP`);

  // Gain to the loudness target, then let the limiter take whatever peak that
  // produces. Because the limiter is real, this converges instead of fighting
  // itself.
  let gain = TARGET_I - I;
  let outCh = null, res = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const g = applyGain(src.channels, gain);
    res = limit(g, {ceiling: 0.891, sampleRate: sr, lookaheadMs: 4, releaseMs: 90});
    outCh = res.channels;
    const I2 = lufs(outCh, sr);
    const tp2 = truePeakOf(outCh);
    log(`try${attempt} gain ${gain.toFixed(2)}dB -> ${I2.toFixed(2)} LUFS, true ${(20 * Math.log10(tp2)).toFixed(2)} dBTP, GR ${res.reducedDb.toFixed(1)} dB`);
    if (Math.abs(I2 - TARGET_I) < 0.4) break;
    gain += TARGET_I - I2;
  }

  writeFileSync(out, writeWav(outCh, sr));
  const finalTp = truePeakOf(outCh);
  log(`master ${lufs(outCh, sr).toFixed(2)} LUFS  true peak ${(20 * Math.log10(finalTp)).toFixed(2)} dBTP`);
  return out;
}


function makeBed(out, duration) {
  // 55 Hz root with a fifth and a detuned partial, tremolo-locked to 96 BPM.
  // Written with single quotes so the ternary `:` does not break filter parsing.
  const d = (duration + 0.5).toFixed(3);
  const expr = '0.50*sin(2*PI*55*t)+0.28*sin(2*PI*82.5*t)+0.18*sin(2*PI*110.4*t)+0.10*sin(2*PI*164.8*t)';
  run([FFMPEG, '-v', 'error', '-y',
    '-f', 'lavfi', '-i', `aevalsrc='${expr}':s=48000:d=${d}`,
    '-af', `tremolo=f=1.6:d=0.30,lowpass=f=760,volume=0.30,`
      + `afade=t=in:st=0:d=0.30,afade=t=out:st=${(duration - 0.9).toFixed(3)}:d=0.9`,
    '-ac', '2', '-ar', '48000', out]);
  return out;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

/**
 * Cue sheet loader.
 *
 * `ledger/cues.json` is never committed (it is decoded from the per-line voice
 * files, which are not in the repo either). Without it the renderer died on a
 * fresh clone — so when it is missing we rebuild the cue *grid* from the
 * published cut: total speech length and line boundaries are measured off
 * `ledger/output/short-g3.mp4`, then the authored cue weights in script.json
 * distribute each line's words across its measured region. Same grouping, same
 * karaoke holds, same caption timing the cut was built with.
 */
function loadCues(script) {
  const p = join(ROOT, 'ledger/cues.json');
  if (existsSync(p)) return JSON.parse(readFileSync(p, 'utf8')).cues;
  // A duration-only guess put every shot and caption in the wrong place (measured:
  // the cut's speech is 15.3 s inside a 17.6 s file, and it is 11 phrases, not 7 even
  // splits). So the grid is measured — see tools/build-cues.py.
  throw new Error('ledger/cues.json is missing: run `python tools/build-cues.py` (measures the grid from ledger/output/short-g3.mp4)');
  return [];
}

async function main() {
  const stillsArg = process.argv.find(a => a.startsWith('--stills='));
  const stills = stillsArg ? stillsArg.split('=')[1].split(',').map(Number) : null;

  mkdirSync(OUT, {recursive: true});
  mkdirSync(join(OUT, 'stills'), {recursive: true});
  if (!KARAOKE_FONT) throw new Error('no karaoke font found in ' + FONTS);
  GlobalFonts.registerFromPath(KARAOKE_FONT, 'Karaoke');
  log('font', KARAOKE_FONT);

  const script = JSON.parse(readFileSync(join(ROOT, 'ledger/script.json'), 'utf8'));
  const cues = loadCues(script);

  // attach line/plate metadata to each cue
  for (const c of cues) {
    const line = script.lines[c.line];
    if (line) { c.plate = line.plate; c.speaker = line.speaker; }
  }
  const speechEnd = cues.at(-1).end;
  // 1.70 s, not 2.6: the published mix is 17.64 s and the last spoken word ends at
  // 15.94, so this is exactly the room that cut gives the bookend. Any longer and
  // the picture runs past its own soundtrack.
  const TAIL = Number(process.env.TAIL ?? 1.70);
  let duration = speechEnd + TAIL;     // replaced by the scene plan below

  const beats = buildBeats(script, cues);
  const lint = lintBeats(beats, {totalDur: duration});
  log('beats', beats.map(b => `${b.role}:${b.text}`).join(' | '));
  if (!lint.ok) log('LINT PROBLEMS:', lint.problems);
  log('loop score', loopScore(beats).toFixed(2));

  // Scenes, not lines: wide to establish, close-ups where they are earned, a
  // wide before the reversal, and a bookend that lands on the opening frame.
  const scene = buildScenes(cues, script.lines, {tail: TAIL});
  const shots = scene.shots;
  duration = scene.total;
  log('shots', shots.length, shots.map(s => `${s.plate}:${s.move}@${s.start.toFixed(2)}`).join(' '));
  const platesUsed = new Set(shots.map(s => s.plate));
  log('plates used', [...platesUsed].join(','),
      '| unused', ['p1-wide', 'p2-boss', 'p3-kid'].filter(p => !platesUsed.has(p)).join(',') || 'none');

  const plates = await loadPlates();

  // ---- puppet rigs -------------------------------------------------------
  // The plate is bent, not slid. Each plate gets a pre-scaled pixel buffer and a
  // mesh whose rest pose covers it exactly (asserted, not assumed).
  const USE_RIG = process.env.RIG !== '0';
  const rigged = {};
  if (USE_RIG) {
    for (const [key, img] of Object.entries(plates)) {
      const buf = await plateBuffer(img, W * 2, H * 2);
      const rig = buildRig(key, buf.w, buf.h, W * 2, H * 2);
      const cov = auditCoverage(rig, buf.w, buf.h, 4);
      if (cov.coverage < 0.995) throw new Error(`rig ${key} covers only ${(cov.coverage * 100).toFixed(2)}% — it will tear`);
      rigged[key] = {
        buf, rig,
        warped: createCanvas(buf.w, buf.h),
        out: new Uint8ClampedArray(buf.w * buf.h * 4),
      };
      log(`rig ${key}: ${rig.nt} tris, coverage ${(cov.coverage * 100).toFixed(1)}%`);
    }
  }

  /** Warp a plate to this frame's pose and return a drawable canvas. */
  function posed(key, t, {speaker = 'idle', energy = 0, sinceOnset = 99, gesture = null} = {}) {
    const R = rigged[key];
    if (!R) return plates[key];
    R.out.fill(0);
    const pose = poseAt(t, {speaker, energy, sinceOnset, gesture});
    warp(R.buf.data, R.buf.w, R.buf.h, R.rig, pose, R.out);
    const g = R.warped.getContext('2d');
    // `ImageData` is not exposed by this canvas build; createImageData is.
    const id = g.createImageData(R.buf.w, R.buf.h);
    id.data.set(R.out);
    g.putImageData(id, 0, 0);
    return R.warped;
  }
  const kidFaces = await loadFaces('kid-faces', EXPRESSION_NAMES);
  const bossFaces = await loadFaces('boss-faces', BOSS_EXPRESSION_NAMES);
  const faces = {'p3-kid': kidFaces, 'p2-boss': bossFaces};
  log('faces', Object.keys(kidFaces).length, 'kid /', Object.keys(bossFaces).length, 'boss');
  const karaoke = makeKaraoke({width: W, height: H, font: 'Karaoke'});

  // cut times for the flash pass
  const cutTimes = shots.slice(1).map(s => s.start);

  // Gesture schedule. Authored per shot so the arms do something on the beat:
  // the kid throws his hands up on "Bilkul", the boss shrugs when he breaks.
  const GESTURES = {
    raiseOne: ['l2'],
    raiseBoth: ['l4'],
    shrug: ['l5'],
    leanIn: ['l1', 'l3'],
  };
  const gestureFor = (shot, t) => {
    const id = script.lines[shot.line]?.id;
    for (const [kind, ids] of Object.entries(GESTURES)) {
      if (ids.includes(id)) return {kind, since: t - shot.start - 0.18, dur: 1.10};
    }
    return null;
  };

  // Expression keyed by time. Each speaker has their own sheet, and each
  // defaults to something that is not the neutral face, because a close-up of a
  // character with no reaction is the thing that reads as a still image.
  const exprAt = (t, plate) => {
    if (plate === 'p2-boss') {
      let e = BOSS_BEAT_EXPRESSION[script.lines[0]?.id] ?? 'flat';
      for (const b of beats) {
        if (t >= b.start - 0.05) {
          const id = script.lines[b.line]?.id;
          e = BOSS_BEAT_EXPRESSION[id] ?? e;
        }
      }
      return bossFaces[e] ? e : 'flat';
    }
    let e = 'neutral';
    for (const b of beats) {
      if (t >= b.start - 0.05) {
        const beatLine = script.lines[b.line];
        if (beatLine?.expression) e = beatLine.expression;
      }
    }
    return e;
  };

  const sfx = buildSfx(join(AUD, 'sfx'), {shots, cues, totalDur: duration});
  const bed = makeBed(join(AUD, 'bed-g3.wav'), duration);
  log('sfx', sfx, 'bed', bed);

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const totalFrames = Math.round(duration * FPS);

  async function renderFrame(f) {
    const t = f / FPS;
    const shot = shots.find(s => t >= s.start && t < s.end) ?? shots.at(-1);

    ctx.clearRect(0, 0, W, H);

    const cam = cameraAt(shot, t, {handheld: HANDHELD, fps: FPS});

    // seconds since this shot's line started, so body language has an attack
    // and a settle instead of looping
    const sinceOnset = Math.max(0, t - shot.start);
    const drawn = USE_RIG
      ? posed(shot.plate, t, {speaker: shot.speaker, energy: 0, sinceOnset, gesture: gestureFor(shot, t)})
      : plates[shot.plate];
    const geom = drawPlate(ctx, drawn, cam, cam.roll, cam.shakeX, cam.shakeY);
    geom.roll = cam.roll;

    // expression swap: every close-up plate carries a head sprite now, so the
    // listener reacts on their own close-up instead of holding one face for the
    // whole film (the boss was static for 5.1 s of a 16 s cut).
    if (process.env.FACE !== '0' && faces[shot.plate]) {
      const expr = exprAt(t, shot.plate);
      drawFace(ctx, plates[shot.plate], faces[shot.plate], shot.plate, expr, geom, cam);
    }

    // energy: how "hot" this moment is, drives grade + speed lines
    const isClimax = beats.find(b => b.role === 'CLIMAX');
    let energy = 0;
    if (isClimax && t >= isClimax.start - 0.05) energy = clamp01((t - isClimax.start + 0.05) / 0.5);
    const nearCut = cutTimes.some(c => Math.abs(t - c) < 0.5);
    if (nearCut) energy = Math.max(energy, 0.45);

    speedLines(ctx, t, energy * (isClimax && t >= isClimax.start ? 1 : 0.0));
    grade(ctx, energy);
    cutFlash(ctx, t, cutTimes);

    // captions: one group at a time, held for its full duration. The karaoke
    // builder draws a single cue; the *grouping* is what makes it read like the
    // reference instead of a word ticker.
    const active = shot.bookend ? null : cues.find(c => t >= c.start && t < c.end);
    if (active) karaoke(ctx, active, t);
    else {
      // keep the last group on screen through its trailing gap so a line never
      // blinks off between words
      const prev = [...cues].reverse().find(c => c.end <= t);
      const next = cues.find(c => c.start > t);
      if (prev && (!next || next.start - prev.end < 0.55) && t - prev.end < 0.62) {
        karaoke(ctx, {...prev, start: Math.min(prev.start, t)}, t);
      }
    }

    // Hook card over the opening beat, and again over the bookend. The second
    // showing is not decoration: the closing shot is framed identically to the
    // opening one, so without the title the last frame differs from the first by
    // the title itself and the loop reads as a jump.
    if (t < 3.4) drawHook(ctx, t, script.hook);
    if (shot.bookend) {
      // Draw the title again, frozen, so the final frame carries the same
      // composition the first frame did. `drawHook` is time-driven, so it is
      // called at a time inside its own hold window rather than at 0.
      ctx.save();
      ctx.globalAlpha = 1;
      drawHook(ctx, 0.75, script.hook);
      ctx.restore();
    }

    // end button card
    const btn = beats.find(b => b.role === 'BUTTON');
    if (btn && t > btn.start + 0.18) {
      const k = smooth(clamp01((t - btn.start - 0.18) / 0.45));
      ctx.save();
      // bottom-only vignette: darkest at the very bottom of frame, gone by 0.62H
      const g = ctx.createLinearGradient(0, H * 0.62, 0, H);
      g.addColorStop(0, 'rgba(6,8,10,0)');
      g.addColorStop(1, `rgba(6,8,10,${0.22 * k})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, H * 0.62, W, H * 0.38);
      ctx.restore();
    }

    // Subtitle button card over the tail: "Overtime." alone is not an ending, it
    // is a line that stops. This is the reference's own device — a small
    // lower-third card that states the offer while the wide shot holds — so the
    // loop has something to *land* on. It sits above the caption band so it never
    // fights a lyric, and it is drawn only once the last line is off screen.
    const cardIn = duration - 1.55;
    if (t >= cardIn) {
      const k = smooth(clamp01((t - cardIn) / 0.35));
      const label = script.end_card?.text ?? 'FULL VIDEO';
      const sub = script.end_card?.sub ?? '';
      const pw = W * 0.56, ph = H * 0.062;
      const x = W / 2, y = H * 0.775;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.translate(0, (1 - k) * H * 0.012);
      // plate
      ctx.fillStyle = 'rgba(12,14,16,.82)';
      ctx.strokeStyle = 'rgba(255,255,255,.16)';
      ctx.lineWidth = Math.max(1.5, W * 0.0035);
      const r = ph * 0.5;
      ctx.beginPath();
      ctx.moveTo(x - pw / 2 + r, y - ph / 2);
      ctx.lineTo(x + pw / 2 - r, y - ph / 2);
      ctx.quadraticCurveTo(x + pw / 2, y - ph / 2, x + pw / 2, y);
      ctx.quadraticCurveTo(x + pw / 2, y + ph / 2, x + pw / 2 - r, y + ph / 2);
      ctx.lineTo(x - pw / 2 + r, y + ph / 2);
      ctx.quadraticCurveTo(x - pw / 2, y + ph / 2, x - pw / 2, y);
      ctx.quadraticCurveTo(x - pw / 2, y - ph / 2, x - pw / 2 + r, y - ph / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // type
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(ph * 0.40)}px Karaoke`;
      ctx.fillStyle = '#39e04a';
      const lw = ctx.measureText(label).width;
      ctx.font = `700 ${Math.round(ph * 0.26)}px Karaoke`;
      ctx.fillStyle = 'rgba(255,255,255,.86)';
      const sw = ctx.measureText(sub).width;
      const gap = ph * 0.22;
      const total = lw + gap + sw;
      ctx.textAlign = 'left';
      ctx.font = `700 ${Math.round(ph * 0.40)}px Karaoke`;
      ctx.fillStyle = '#39e04a';
      ctx.fillText(label, x - total / 2, y + 1);
      ctx.font = `700 ${Math.round(ph * 0.26)}px Karaoke`;
      ctx.fillStyle = 'rgba(255,255,255,.86)';
      ctx.fillText(sub, x - total / 2 + lw + gap, y + 2);
      ctx.restore();
    }

    return ctx;
  }

  if (stills) {
    for (const t of stills) {
      const f = Math.round(t * FPS);
      await renderFrame(f);
      const p = join(OUT, 'stills', `g3-${t.toFixed(2)}.png`);
      writeFileSync(p, canvas.toBuffer('image/png'));
      log('still', p);
    }
    return;
  }

  // ---- silent video pass ---------------------------------------------------
  const silent = join(OUT, 'silent-g3.mp4');
  const audioOnly = process.argv.includes('--audio-only') && existsSync(silent);
  if (!audioOnly) {
  const enc = spawn(FFMPEG, [
    '-v', 'error', '-y',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    silent,
  ], {stdio: ['pipe', 'inherit', 'inherit']});

  for (let f = 0; f < totalFrames; f++) {
    await renderFrame(f);
    const src = ctx.getImageData(0, 0, W, H).data;
    // The canvas detaches its backing store on the next draw, so the bytes must
    // be copied before they are written (this cost generation 2 a day: EFAULT).
    const buf = Buffer.allocUnsafe(src.length);
    buf.set(src);
    if (!enc.stdin.write(buf)) {
      await new Promise(r => enc.stdin.once('drain', r));
    }
    if (f % 60 === 0) log(`frame ${f}/${totalFrames}`);
  }
  enc.stdin.end();
  await new Promise((res, rej) => enc.on('close', c => (c === 0 ? res() : rej(new Error('encode failed ' + c)))));
  } else {
    log('reusing', silent);
  }

  // ---- audio ---------------------------------------------------------------
  if (process.env.PLAYBACK === '1') {
    // The per-line TTS files are not in the repo, so a fresh clone cannot rebuild
    // the voice. For picture review the published mix is reused as the track,
    // which also makes the new cut A/B-able against the old one.
    const srcMix = join(OUT, 'short-g3.mp4');
    const track = join(OUT, 'playback-src.m4a');
    run([FFMPEG, '-v', 'error', '-y', '-i', srcMix, '-vn', '-c:a', 'aac', '-b:a', '192k', track]);
    const final = join(OUT, 'short-g4.mp4');
    run([FFMPEG, '-v', 'error', '-y',
      '-i', silent, '-i', track,
      '-map', '0:v', '-map', '1:a',
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
      '-movflags', '+faststart', '-shortest', final]);
    log('PLAYBACK ->', final, probeDuration(final));
    return;
  }
  const voice = await buildVoice(script, cues, speechEnd, join(OUT, 'voice-g3.wav'));
  log('voice', voice);
  const master = await mixAndMaster({
    voice, sfx, bed: bed, duration,
    out: join(OUT, 'master-g3.wav'),
  });
  log('master', master);

  // ---- mux -----------------------------------------------------------------
  const final = join(OUT, 'short-g3.mp4');
  run([FFMPEG, '-v', 'error', '-y',
    '-i', silent, '-i', master,
    '-map', '0:v', '-map', '1:a',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-movflags', '+faststart', '-shortest', final]);

  log(JSON.stringify({out: final, duration: probeDuration(final), frames: totalFrames, fps: FPS, cues: cues.length, shots: shots.length}, null, 0));
}

main().catch(e => { console.error(e); process.exit(1); });
