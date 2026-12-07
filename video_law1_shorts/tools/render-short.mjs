#!/usr/bin/env node
// Render the vertical short: plates + camera + karaoke + voice + score.
//
// Deliberately independent of the 61-second film's renderer. That one is built
// around a layered scene graph, per-shot caches and a B4 finish stack; a vertical
// short is three stills, a push, and a caption track. Sharing the code would mean
// bringing the whole graph along for six shots, so this renders straight to
// ffmpeg over a raw pipe and keeps the karaoke/audio rules in modules we own.
//
// Usage:
//   node tools/render-short.mjs                 # full render
//   node tools/render-short.mjs --stills 2.0,7.5   # PNG stills at those times

import {createCanvas, loadImage, GlobalFonts} from '@napi-rs/canvas';
import {spawn} from 'node:child_process';
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {makeKaraoke} from './karaoke-captions.mjs';
import {shotPlan} from './shot-plan.mjs';
import {buildCues, speechRegion} from './caption-timing.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const FONTS = process.env.STICKMAN_FONTS || resolve(ROOT, '../../.agents/skills/directing-stickman-videos/assets/fonts');

const W = Number(process.env.W ?? 1080), H = Number(process.env.H ?? 1920);
const FPS = Number(process.env.FPS ?? 60);   // the reference ships 60 fps
const OUT = join(ROOT, 'ledger/output');

const smooth = x => x * x * (3 - 2 * x);
const clamp01 = x => Math.max(0, Math.min(1, x));

function probe(file) {
  const r = spawnSyncSafe('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Number((r ?? '0').trim());
}
import {spawnSync as spawnSyncSafe} from 'node:child_process';

async function main() {
  const args = process.argv.slice(2);
  const stillIdx = args.indexOf('--stills');

  const script = JSON.parse(readFileSync(join(ROOT, 'ledger/script.json'), 'utf8'));
  const {cues, duration: speechEnd} = buildCues(script.lines, script);
  const endCard = script.end_card;
  const {shots, duration} = shotPlan(cues, {tail: 2.6});

  // ---- fonts -----------------------------------------------------------------
  GlobalFonts.registerFromPath(join(FONTS, 'ArchivoBlack.ttf'), 'Karaoke');
  const drawKaraoke = makeKaraoke({width: W, height: H, font: 'Karaoke', spec: {weight: 400}});

  // ---- plates ----------------------------------------------------------------
  const plates = new Map();
  for (const [id, rel] of Object.entries(PLATES_OF(script))) {
    const file = join(ROOT, rel);
    if (!existsSync(file)) throw new Error(`missing plate ${id} (${rel})`);
    plates.set(id, await loadImage(file));
  }

  const shotAt = t => shots.find(s => t >= s.start && t < s.end) ?? shots.at(-1);

  function drawShot(ctx, t, shot) {
    const img = plates.get(shot.plate);
    const p = smooth(clamp01((t - shot.start) / Math.max(0.001, shot.duration)));
    // Start wide and push in to exactly 1.0: the composition the illustrator
    // drew is the *end* of the move, so the camera never crops past it.
    const zoom = (1 - shot.amount) + shot.amount * p;
    const [fx, fy] = FOCUS_OF(shot.focus);
    // COVER the frame: the plates are 768x1376 (0.558) and the frame is 720x1280
    // (0.5625), so the aspect mismatch is a percent or two and must be absorbed by
    // cropping, never by letterboxing. Scale to the larger ratio, then clamp the
    // offset so no background can show through at the edges.
    const scale = Math.max(W / img.width, H / img.height) * zoom;
    const dw = img.width * scale, dh = img.height * scale;
    const dx = Math.min(0, Math.max(W - dw, W / 2 - fx * dw));
    const dy = Math.min(0, Math.max(H - dh, H / 2 - fy * dh));
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  const cardStart = speechEnd + 0.15;
  function drawEndCard(ctx, t) {
    const local = clamp01((t - cardStart) / 0.45);
    if (local <= 0) return;
    const ease = 1 - (1 - local) ** 3;
    // Push the plate back and darken its lower third: the joke is told, so the
    // final beat is a title card over the reaction, not more action.
    ctx.save();
    // The plate is bright cream, so a subtle scrim disappears into it. This is a
    // real lower-third: opaque enough at the bottom (0.90) that white type reads
    // without a box, transparent at the top so the face stays uncovered.
    const grad = ctx.createLinearGradient(0, H * 0.52, 0, H);
    grad.addColorStop(0, 'rgba(6,7,9,0)');
    grad.addColorStop(0.32, `rgba(6,7,9,${0.55 * ease})`);
    grad.addColorStop(1, `rgba(6,7,9,${0.93 * ease})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, H * 0.52, W, H * 0.48);

    ctx.globalAlpha = ease;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 10 * (W / 720);
    ctx.shadowOffsetY = 4 * (W / 720);

    ctx.font = `400 ${Math.round(58 * W / 720)}px Karaoke`;
    ctx.fillStyle = '#ffffff';
    const titleLines = wrapText(ctx, endCard.text, W * 0.86);
    let y = H * 0.70;
    for (const line of titleLines) { ctx.fillText(line, W / 2, y); y += 66 * (W / 720); }

    ctx.font = `400 ${Math.round(34 * W / 720)}px Karaoke`;
    ctx.fillStyle = '#39e04a';
    y += 14 * (W / 720);
    for (const line of wrapText(ctx, endCard.sub, W * 0.86)) { ctx.fillText(line, W / 2, y); y += 44 * (W / 720); }
    ctx.restore();
  }

  function wrapText(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = w; }
      else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }

  function renderFrame(t) {
    const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0d0f11';
    ctx.fillRect(0, 0, W, H);
    const shot = shotAt(t);
    drawShot(ctx, t, shot);
    const cue = cues.find(c => t >= c.start && t < c.end);
    if (cue) drawKaraoke(ctx, cue, t);
    drawEndCard(ctx, t);
    return canvas;
  }

  // ---- stills branch ---------------------------------------------------------
  if (stillIdx >= 0) {
    const times = args[stillIdx + 1].split(',').map(Number);
    mkdirSync(join(OUT, 'stills'), {recursive: true});
    for (const t of times) {
      const file = join(OUT, `stills/short-${t.toFixed(2)}.png`);
      writeFileSync(file, renderFrame(t).toBuffer('image/png'));
      console.log(file);
    }
    return;
  }

  // ---- audio -----------------------------------------------------------------
  // Voice: lay the six lines at their computed offsets, then a bed and the joke
  // button (a short riser into "Overtime", a sting on it, and room tone under the
  // end card). Everything is generated, so the short has no licensed material.
  mkdirSync(OUT, {recursive: true});
  const voice = join(OUT, 'voice.wav');
  await buildVoice(script, cues, speechEnd, voice);

  // ---- video -----------------------------------------------------------------
  const silent = join(OUT, 'silent.mp4');
  const frames = Math.round(duration * FPS);
  await encode(silent, frames, renderFrame);

  const final = join(OUT, 'short.mp4');
  await mixAndMaster({silent, voice, duration, out: final});
  console.log(JSON.stringify({out: final, duration: +duration.toFixed(3), frames, fps: FPS, size: `${W}x${H}`, cues: cues.length, shots: shots.length}));
}

function PLATES_OF() {
  return {
    'p1-wide': 'art/plates/p1-wide.png',
    'p2-boss': 'art/plates/p2-boss.png',
    'p3-kid': 'art/plates/p3-kid.png',
  };
}
function FOCUS_OF(key) {
  return ({
    'p1-wide-boss': [0.34, 0.50],
    'p1-wide-kid':  [0.72, 0.54],
    'p2-boss':      [0.50, 0.42],
    'p3-kid':       [0.50, 0.38],
  })[key];
}

function run(cmd, argv, opts = {}) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, argv, {stdio: ['pipe', 'ignore', 'pipe'], ...opts});
    let err = '';
    p.stderr.on('data', d => { err += d; });
    p.on('close', code => code === 0 ? res() : rej(new Error(`${cmd} exit ${code}\n${err.slice(-2000)}`)));
  });
}

async function encode(target, frames, renderFrame) {
  const p = spawn(FFMPEG, ['-v', 'error', '-y', '-f', 'rawvideo', '-pixel_format', 'rgba',
    '-video_size', `${W}x${H}`, '-framerate', String(FPS), '-i', 'pipe:0',
    '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', target], {stdio: ['pipe', 'ignore', 'pipe']});
  let err = '';
  p.stderr.on('data', d => { err += d; });
  for (let f = 0; f < frames; f++) {
    // copy out of the canvas: node:canvas detaches its pixel buffer on the next
    // draw, so writing the view directly into the pipe fails with EFAULT
    const src = renderFrame(f / FPS).data();
    const buf = Buffer.allocUnsafe(src.length);
    buf.set(src);
    if (!p.stdin.write(buf)) await new Promise(r => p.stdin.once('drain', r));
    if (f % 60 === 0) process.stdout.write(`\rframe ${f}/${frames}`);
  }
  p.stdin.end();
  await new Promise((res, rej) => p.on('close', c => c === 0 ? res() : rej(new Error(`encode exit ${c}\n${err.slice(-2000)}`))));
  process.stdout.write(`\rframe ${frames}/${frames}\n`);
}

async function buildVoice(script, cues, speechEnd, out) {
  // Place each line so its SPOKEN ONSET lands on the line's schedule slot. The
  // file has leading silence (TTS pads it), and the cues are measured from the
  // onset, so the file must be trimmed by that pad — otherwise the voice starts
  // late by the pad while the caption starts on time, which reads as a lip-sync
  // error even though nothing is moving.
  const lines = script.lines.map((line, i) => {
    const first = cues.find(c => c.line === i);
    const region = speechRegion(join(ROOT, line.file));
    // cue.start is already absolute speech time: the timing pass measured each
    // word from the line's spoken onset and scheduled the onset at `cursor`. So
    // the file only needs its leading pad trimmed; the pad must NOT be subtracted
    // again from the slot, or the voice lands a pad late (which is exactly the
    // 0.27 s lead the first caption showed before this fix).
    return {file: join(ROOT, line.file), start: first.start, pad: region.start, speaker: line.speaker};
  });
  const filters = [], inputs = [];
  lines.forEach((l, i) => {
    inputs.push('-i', l.file);
    // trim the file's leading pad, delay to the slot, then pad the tail to a
    // common length so amix has aligned ends
    filters.push(`[${i}:a]atrim=start=${l.pad.toFixed(4)},asetpts=PTS-STARTPTS,` +
      `adelay=${Math.round(l.start * 1000)}|${Math.round(l.start * 1000)},` +
      `apad=whole_dur=${(speechEnd + 3).toFixed(3)}[v${i}]`);
  });
  const chain = lines.map((_, i) => `[v${i}]`).join('');
  filters.push(`${chain}amix=inputs=${lines.length}:normalize=0:dropout_transition=0,volume=1.0[voice]`);
  await run(FFMPEG, ['-v', 'error', '-y', ...inputs, '-filter_complex', filters.join(';'), '-map', '[voice]',
    '-ar', '48000', '-ac', '2', out]);
}

async function mixAndMaster({silent, voice, duration, out}) {
  // Score: a low sine bed with a two-chord alternation, a riser into the button,
  // and a sting under the end card. -14 LUFS integrated, TP -1.5, which is the
  // shorts/streaming target (the reference sits at -8.5, but that is punishing on
  // phone speakers; -14 reads as loud without clipping).
  const total = duration;
  const riserStart = 10.75, sting = 11.95;
  // Build the score as its own file first. One graph that generates three
  // aevalsrc beds, mixes them, mixes that against the voice and then loudnorms
  // is a lot of state for one filtergraph string; splitting the generation from
  // the mix keeps each failure legible and lets the score be auditioned alone.
  const scoreFile = join(OUT, 'score.wav');
  const fade = `min(1,max(0,(t-${riserStart})/1.2))`;
  const gen = [
    `aevalsrc='0.055*sin(2*PI*55*t)*(0.5+0.5*sin(2*PI*0.11*t))+0.030*sin(2*PI*82.5*t)*(0.5+0.5*sin(2*PI*0.17*t+1))':s=48000:d=${total.toFixed(3)}[bed]`,
    `aevalsrc='0.05*sin(2*PI*(220+330*${fade})*t)*between(t,${riserStart},${sting})':s=48000:d=${total.toFixed(3)}[ris]`,
    `aevalsrc='0.10*sin(2*PI*440*t)*exp(-11*max(0,t-${sting}))*between(t,${sting},${total.toFixed(3)})':s=48000:d=${total.toFixed(3)}[sting]`,
    `[bed][ris][sting]amix=inputs=3:normalize=0,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[score]`,
  ].join(';');
  await run(FFMPEG, ['-v', 'error', '-y', '-filter_complex', gen, '-map', '[score]', '-ar', '48000', '-ac', '2', scoreFile]);

  // Voice sits on top of the bed at unity; the bed is already quiet, so a plain
  // sum is the mix. loudnorm then targets -14 LUFS / -1.5 dBTP for short-form.
  const fc = `[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[voice];` +
    `[voice][0:a]amix=inputs=2:normalize=0:dropout_transition=0[all];` +
    `[all]loudnorm=I=-14:TP=-1.5:LRA=9,alimiter=limit=0.94[out]`;
  await run(FFMPEG, ['-v', 'error', '-y', '-i', scoreFile, '-i', voice, '-i', silent, '-filter_complex', fc,
    '-map', '2:v', '-map', '[out]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
    '-shortest', '-movflags', '+faststart', out]);
}

main().catch(e => { console.error(e); process.exit(1); });
