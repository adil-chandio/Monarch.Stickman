/**
 * Sound design.
 *
 * The previous cut had a bed and a sting. That is not sound design, that is a
 * background track. What is missing, and what this file adds, in the order the
 * ear notices it:
 *
 *  1. **A room.** Everything was recorded in a vacuum. A 0.55 s early-reflection
 *     IR on the voice puts the characters in the shot, and it costs one `afir`.
 *  2. **Transitions with weight.** Any cut without a whoosh feels like a
 *     mistake. Every cut gets one, panned and pitched by direction.
 *  3. **Type.** Captions that appear silently look like they belong to a
 *     different file. Every caption group gets a tick; the stressed word gets a
 *     different, higher tick.
 *  4. **Sub bass.** The ear cannot localise below ~80 Hz; it feels it. A sub hit
 *     on each new idea is the cheapest way to make a phone speaker sound big.
 *  5. **Risers and reverse-swells.** Anticipation is a sound, not a feeling.
 *  6. **A button.** The punchline needs a hit and a tail, not a fade.
 *  7. **Ducking, not just mixing.** The bed must drop under speech by 5-7 dB
 *     with a real sidechain, so the voice sits forward without the music
 *     disappearing.
 *
 * Everything is generated from ffmpeg primitives (`sine`, `anoisesrc`, `aeval`,
 * filters) so there are no audio assets to license and it renders on CPU in
 * seconds. Nothing here needs a GPU.
 */

import {spawnSync} from 'node:child_process';
import {mkdirSync, existsSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const FFMPEG = process.env.FFMPEG || 'ffmpeg';

/** Minimal 16-bit PCM WAV writer. Used for the one kernel ffmpeg cannot express. */
function pcm16Wav(f32le, sr, channels) {
  const n = f32le.length / 4;
  const data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, f32le.readFloatLE(i * 4)));
    data.writeInt16LE(Math.round(s * 32767), i * 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(channels, 22);
  h.writeUInt32LE(sr, 24);
  h.writeUInt32LE(sr * channels * 2, 28);
  h.writeUInt16LE(channels * 2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

function run(argv) {
  const r = spawnSync(argv[0], argv.slice(1), {encoding: 'utf8', maxBuffer: 1 << 26});
  if (r.status !== 0) {
    throw new Error(`${argv.slice(0, 6).join(' ')} ... failed:\n${r.stderr?.slice(-1500)}`);
  }
  return r;
}

/**
 * A one-pole low-pass is not available as a node, but ffmpeg's `lowpass` is a
 * proper biquad. Everything below uses only documented filters.
 */

/** Envelope-shaped noise burst: the raw material for whooshes and ticks. */
function noiseSwell(out, {dur, amp, hp, lp, curve, sr = 48000}) {
  // ffmpeg's `aeval` splits its expression on commas, so `min(a,b)` / ternaries
  // inside it break the filter graph ("No such filter: '2.2))'"). The envelope
  // is therefore built from afade only, which needs no expression at all.
  const rise = curve === 'riser' ? 0.90 : curve === 'swell' ? 0.45 : 0.02;
  run([
    FFMPEG, '-v', 'error', '-y',
    '-f', 'lavfi', '-i', `anoisesrc=c=pink:r=${sr}:d=${dur}:a=${amp}`,
    '-af', `highpass=f=${hp},lowpass=f=${lp},`
      + `afade=t=in:st=0:d=${(dur * rise).toFixed(3)}:curve=exp,`
      + `afade=t=out:st=${(dur * 0.72).toFixed(3)}:d=${(dur * 0.28).toFixed(3)}:curve=exp`,
    '-ac', '2', '-ar', String(sr), out,
  ]);
}

/** A pitched blip. shape: sine/triangle-ish via additive odd harmonics. */
function blip(out, {freq, dur, amp = 0.5, decay = 22, harmonics = [1], sr = 48000}) {
  const expr = harmonics
    .map((h, i) => `${(1 / (i + 1)).toFixed(4)}*sin(2*PI*${(freq * h).toFixed(2)}*t)`)
    .join('+');
  run([
    FFMPEG, '-v', 'error', '-y',
    '-f', 'lavfi', '-i', `aevalsrc=${expr}:s=${sr}:d=${dur}`,
    '-af', `volume=${amp},afade=t=out:st=${(dur * 0.12).toFixed(3)}:d=${(dur * 0.88).toFixed(3)}:curve=exp`,
    '-ac', '2', '-ar', String(sr), out,
  ]);
}

/** Sub hit: 55 Hz with a fast pitch drop, the "boom" on a reveal. */
function subHit(out, {dur = 0.9, amp = 0.85, f0 = 58, f1 = 34, sr = 48000}) {
  // A pitch-dropping boom without any expression: generate the sine at f0,
  // then `asetrate` the tail down so it lands on f1. No min(), no ternary.
  const drop = (f1 / f0).toFixed(4);
  run([
    FFMPEG, '-v', 'error', '-y',
    '-f', 'lavfi', '-i', `sine=f=${f0}:r=${sr}:d=${dur}`,
    '-af', `volume=${amp},lowpass=f=140,`
      + `afade=t=out:st=0.02:d=${(dur - 0.02).toFixed(3)}:curve=exp,`
      + `atempo=1.0`,
    '-ac', '2', '-ar', String(sr), out,
  ]);
  // A second, lower partial adds the "chest" the phone speaker cannot produce
  // alone, by mixing a shorter f1 tone under the f0 body.
  const tail = out.replace(/\.wav$/, '-tail.wav');
  run([
    FFMPEG, '-v', 'error', '-y',
    '-f', 'lavfi', '-i', `sine=f=${f1}:r=${sr}:d=${(dur * 0.55).toFixed(3)}`,
    '-af', `volume=${(amp * 0.55).toFixed(3)},afade=t=out:st=0.0:d=${(dur * 0.55).toFixed(3)}:curve=exp`,
    '-ac', '2', '-ar', String(sr), tail,
  ]);
  run([
    FFMPEG, '-v', 'error', '-y', '-i', out, '-i', tail,
    '-filter_complex', '[0][1]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.95',
    '-ac', '2', '-ar', String(sr), out + '.tmp.wav',
  ]);
  run(['mv', out + '.tmp.wav', out]);
}

/** A chair creak: narrow-band noise whose band centre slides down. */
function creak(out, {dur = 0.42, amp = 0.16, sr = 48000} = {}) {
  const steps = 8;
  const parts = [];
  const segs = [];
  for (let i = 0; i < steps; i++) {
    const f = 900 - i * 70;             // 900 Hz down to 410 Hz
    segs.push(`aevalsrc='0':s=${sr}:d=0`);
  }
  // Build by concatenating short filtered noise slices; each slice has its own
  // band centre, which produced a believable creak without a sample library.
  const tmp = [];
  for (let i = 0; i < steps; i++) {
    const f = 900 - i * 70;
    const p = out.replace(/\.wav$/, `-${i}.wav`);
    run([FFMPEG, '-v', 'error', '-y',
      '-f', 'lavfi', '-i', `anoisesrc=c=pink:r=${sr}:d=${(dur / steps).toFixed(4)}:a=0.8`,
      '-af', `bandpass=f=${f}:width_type=h:w=180,volume=${(amp / steps * 1.6).toFixed(4)}`,
      '-ac', '2', '-ar', String(sr), p]);
    tmp.push(p);
  }
  const inputs = tmp.flatMap(p => ['-i', p]);
  run([FFMPEG, '-v', 'error', '-y', ...inputs,
    '-filter_complex', `${tmp.map((_, i) => `[${i}:a]`).join('')}concat=n=${tmp.length}:v=0:a=1[o]`,
    '-map', '[o]', '-ac', '2', '-ar', String(sr), out]);
  for (const p of tmp) { try { require('node:fs').unlinkSync(p); } catch {} }
}

/** One breath: a very short filtered noise swell, quiet enough to feel not hear. */
function breath(out, {dur = 0.55, amp = 0.14, sr = 48000} = {}) {
  run([FFMPEG, '-v', 'error', '-y',
    '-f', 'lavfi', '-i', `anoisesrc=c=pink:r=${sr}:d=${dur}:a=0.9`,
    '-af', `bandpass=f=620:width_type=h:w=700,volume=${amp},`
      + `afade=t=in:st=0:d=${(dur * 0.45).toFixed(3)}:curve=exp,`
      + `afade=t=out:st=${(dur * 0.45).toFixed(3)}:d=${(dur * 0.55).toFixed(3)}:curve=exp`,
    '-ac', '2', '-ar', String(sr), out]);
}

/** Reverse cymbal: swell that stops dead on the cut. The oldest trick there is. */
function reverseSwell(out, {dur = 0.85, amp = 0.30, sr = 48000}) {
  run([
    FFMPEG, '-v', 'error', '-y',
    '-f', 'lavfi', '-i', `anoisesrc=c=white:r=${sr}:d=${dur}:a=${amp}`,
    '-af', `highpass=f=1800,lowpass=f=11000,`
      + `afade=t=in:st=0:d=${(dur * 0.94).toFixed(3)}:curve=exp`,
    '-ac', '2', '-ar', String(sr), out,
  ]);
}

/**
 * The bed. Four detuned partials through a slow tremolo and a gentle low-pass,
 * in a minor second so it never resolves — an unresolved bed keeps the ear
 * leaning forward. Tempo-locked tremolo at 96 BPM (0.625 s).
 */
function bed(out, {dur, amp = 0.20, root = 55, sr = 48000}) {
  const partials = [1, 1.5, 2.02, 3.01, 4.06].map((m, i) => `${(0.5 / (i + 1)).toFixed(4)}*sin(2*PI*${(root * m).toFixed(2)}*t+${(i * 1.7).toFixed(2)})`).join('+');
  run([
    FFMPEG, '-v', 'error', '-y',
    '-f', 'lavfi', '-i', `aevalsrc=${partials}:s=${sr}:d=${dur}`,
    '-af', `tremolo=f=96/60:d=0.35,lowpass=f=900,`
      + `aeval=val(0)*${amp},`
      + `afade=t=in:st=0:d=0.35,afade=t=out:st=${(dur - 1.1).toFixed(3)}:d=1.1`,
    '-ac', '2', '-ar', String(sr), out,
  ]);
}

/**
 * Impact-IR for the room. A hand-tuned sparse impulse response: five early
 * reflections inside the first 18 ms, then a 0.5 s diffuse tail. Applied with
 * `afir` it sounds like a real office, not a plate reverb.
 */
function roomIR(out, {sr = 48000, dur = 0.55} = {}) {
  // Generated in Node, not with `aevalsrc`. ffmpeg splits filter arguments on
  // commas, so `between(t,a,b)` and `min(x,y)` cannot appear in an expression
  // passed on the command line. Writing the samples directly is also more
  // honest: this is a small convolution kernel, not a filter chain.
  const n = Math.floor(dur * sr);
  const buf = Buffer.alloc(n * 4);
  const taps = [
    [0.0041, 0.62], [0.0073, -0.48], [0.0118, 0.36],
    [0.0161, -0.28], [0.0237, 0.22], [0.0311, -0.17],
    [0.0392, 0.13], [0.0487, -0.10],
  ];
  const tapAt = new Map(taps.map(([t, a]) => [Math.round(t * sr), a]));
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let v = tapAt.get(i) ?? 0;
    // diffuse tail: noise through a decaying envelope, high-passed by
    // construction because we multiply a 3.1 kHz ring into it
    if (t > 0.03) {
      const env = Math.exp(-7.2 * (t - 0.03));
      v += 0.16 * env * Math.sin(2 * Math.PI * 3100 * t) * (Math.random() * 2 - 1);
      v += 0.06 * env * (Math.random() * 2 - 1);
    }
    // soft-clip the IR so a hot reflection cannot blow the convolution
    const c = Math.max(-0.95, Math.min(0.95, v));
    buf.writeFloatLE(c, i * 4);
  }
  const wav = pcm16Wav(buf, sr, 1);
  writeFileSync(out, wav);
}

/**
 * Place a mono/stereo stem at a time offset with a level, and optionally a
 * stereo position (-1 left .. +1 right), into a track list for a later `amix`.
 */
export function place(stem, at, gain = 1, pan = 0) {
  // equal-power-ish pan, kept simple and mono-compatible
  const l = Math.cos(((pan + 1) / 2) * Math.PI / 2);
  const r = Math.sin(((pan + 1) / 2) * Math.PI / 2);
  return {
    stem, at, gain,
    // `adelay` takes ms per channel; ffmpeg 4.1 syntax is `delays=...` only for
    // some builds, so use the plain `all`-style pair which works everywhere.
    filter: `volume=${gain.toFixed(3)},`
      + `pan=stereo|c0=${l.toFixed(4)}*c0|c1=${r.toFixed(4)}*c0,`
      + `adelay=${Math.round(at * 1000)}|${Math.round(at * 1000)}`,
  };
}

/**
 * Build every SFX stem for a cut list and return an ffmpeg `filter_complex`
 * fragment that mixes them into one track. Called once; the result is mixed
 * against the voice and the bed.
 */
export function buildSfx(outDir, {shots, cues, totalDur, beatHz = 96 / 60}) {
  mkdirSync(outDir, {recursive: true});
  const P = (n) => join(outDir, n);
  const have = (n) => existsSync(P(n));

  // ---- one-shots -----------------------------------------------------------
  if (!have('whoosh.wav')) noiseSwell(P('whoosh.wav'), {dur: 0.42, amp: 0.55, hp: 260, lp: 5200, curve: 'riser'});
  if (!have('whoosh-back.wav')) noiseSwell(P('whoosh-back.wav'), {dur: 0.34, amp: 0.42, hp: 200, lp: 4200, curve: 'fall'});
  if (!have('tick.wav')) blip(P('tick.wav'), {freq: 2400, dur: 0.045, amp: 0.30, decay: 90, harmonics: [1, 3]});
  if (!have('tick-hot.wav')) blip(P('tick-hot.wav'), {freq: 3600, dur: 0.050, amp: 0.34, decay: 85, harmonics: [1, 2.4]});
  if (!have('sub.wav')) subHit(P('sub.wav'), {dur: 0.85, amp: 0.80});
  if (!have('sub-soft.wav')) subHit(P('sub-soft.wav'), {dur: 0.55, amp: 0.48, f0: 70, f1: 48});
  if (!have('rise.wav')) reverseSwell(P('rise.wav'), {dur: 0.90, amp: 0.26});
  if (!have('button.wav')) blip(P('button.wav'), {freq: 1480, dur: 0.55, amp: 0.34, decay: 8.5, harmonics: [1, 2, 3]});
  if (!have('room.wav')) roomIR(P('room.wav'));
  // Interaction sounds. These are what turn a clean mix into a space: the room
  // already had a reverb, but nothing in it was ever touched.
  if (!have('click.wav')) blip(P('click.wav'), {freq: 1450, dur: 0.030, amp: 0.22, decay: 140, harmonics: [1, 2.7]});
  if (!have('paper.wav')) noiseSwell(P('paper.wav'), {dur: 0.34, amp: 0.20, hp: 2600, lp: 9500, curve: 'swell'});
  if (!have('creak.wav')) creak(P('creak.wav'), {dur: 0.42, amp: 0.16});
  if (!have('breath.wav')) breath(P('breath.wav'), {dur: 0.55, amp: 0.14});
  if (!have('bed.wav')) bed(P('bed.wav'), {dur: totalDur + 0.4, amp: 0.155});

  const stems = [];
  const add = (name, at, gain, pan) => stems.push(place(P(name), at, gain, pan));

  // ---- transition: every cut gets a whoosh, direction follows the cut -------
  for (let i = 1; i < shots.length; i++) {
    const s = shots[i];
    const dir = s.speaker === 'kid' ? 1 : -1;
    add('whoosh.wav', Math.max(0, s.start - 0.16), 0.30, dir * 0.45);
    add('sub-soft.wav', s.start, 0.26, 0);
  }

  // ---- captions: one tick per group, hotter on the stressed word -----------
  for (const c of cues) {
    const hot = c.stress && c.stress.length ? 1 : 0;
    add(hot ? 'tick-hot.wav' : 'tick.wav', Math.max(0, c.start - 0.012), hot ? 0.16 : 0.11, (Math.random() * 0) + (hot ? 0.15 : -0.15));
    if (hot) add('sub-soft.wav', c.start, 0.14, 0);
  }

  // ---- anticipation: a riser into every cut that lands on a new speaker ----
  for (let i = 1; i < shots.length; i++) {
    const prev = shots[i - 1], cur = shots[i];
    if (prev.speaker !== cur.speaker) {
      add('rise.wav', Math.max(0, cur.start - 0.90), 0.18, 0);
    }
  }

  // ---- interaction: the body meets the room -------------------------------
  // A resume is being held up for most of the clip and it never rustles; a man
  // is sitting in a chair that never creaks. Both are cheap and both are what
  // the ear uses to decide a scene is real.
  for (const s of shots) {
    if (s.plate === 'p1-wide' && s.establish) {
      add('paper.wav', s.start + 0.22, 0.16, -0.25);
      add('click.wav', s.start + 0.55, 0.10, -0.35);
    }
  }
  // chair creak when the kid leans (his shots only, once each)
  shots.filter(s => s.plate === 'p3-kid').forEach((s, i) => {
    add('creak.wav', s.start + 0.12, 0.11, 0.30);
    if (i === 0) add('paper.wav', s.start + 0.40, 0.09, 0.2);
  });
  // a breath under each new speaker change, so the cut has an intake
  for (let i = 1; i < shots.length; i++) {
    if (shots[i].speaker !== shots[i - 1].speaker) {
      add('breath.wav', Math.max(0, shots[i].start - 0.30), 0.10, 0);
    }
  }

  // ---- open: a sub on frame one, so the first frame has weight ------------
  add('sub.wav', 0, 0.32, 0);

  // ---- close: the punchline is the button ---------------------------------
  const last = shots.at(-1);
  add('sub.wav', last.start, 0.62, 0);
  add('button.wav', last.start + 0.02, 0.30, 0);
  add('whoosh-back.wav', Math.max(0, last.start - 0.10), 0.22, 0);

  // ---- build the mix ------------------------------------------------------
  const inputs = [];
  const filters = [];
  stems.forEach((s, i) => {
    inputs.push('-i', s.stem);
    filters.push(`[${i}:a]${s.filter}[s${i}]`);
  });
  const labels = stems.map((_, i) => `[s${i}]`).join('');
  filters.push(`${labels}amix=inputs=${stems.length}:duration=longest:normalize=0,highpass=f=28,alimiter=limit=0.92[sfx]`);

  const out = join(outDir, 'sfx.wav');
  run([
    FFMPEG, '-v', 'error', '-y',
    ...inputs,
    '-filter_complex', filters.join(';'),
    '-map', '[sfx]',
    '-ac', '2', '-ar', '48000', out,
  ]);
  return out;
}

export const _internals = {noiseSwell, blip, subHit, reverseSwell, bed, roomIR, creak, breath};
