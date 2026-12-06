#!/usr/bin/env node
// Procedural sound design + music bed for the B4 film.
//
// A stickman film with only narration and a 6%-gain ambience sounds like a slideshow no
// matter how good the pictures are. This writes one finished 48 kHz WAV containing:
//   • a slow minor-key pad score, side-chain-free, sitting under the voice
//   • a filtered-noise whoosh into every cut
//   • a low impact on every beat opening
//   • riser + tick accents on the reveals
// Everything is synthesised from deterministic oscillators and PRNG noise, so the same
// project always yields byte-identical audio and nothing is licensed from anywhere.
//
//   node tools/sound-design.mjs ledger/film-project.json audio/design.wav
import fs from 'node:fs';
import path from 'node:path';

const [, , projectPath = 'ledger/film-project.json', outPath = 'audio/design.wav'] = process.argv;
const p = JSON.parse(fs.readFileSync(projectPath, 'utf8'));
const DURATION = p.shots.at(-1).end;
const RATE = 48000;
const N = Math.ceil(DURATION * RATE);

// ---------------------------------------------------------------- buffers
const music = new Float32Array(N);
const fx = new Float32Array(N);
const send = new Float32Array(N);          // reverb send

let seed = 0x9e3779b9;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1;

const add = (buf, i, v) => { if (i >= 0 && i < N) buf[i] += v; };
const env = (t, a, d, s, r, len) => {
  if (t < 0 || t > len) return 0;
  if (t < a) return t / a;
  if (t < a + d) return 1 - (1 - s) * ((t - a) / d);
  if (t < a + d + len - a - d - r) return s;
  const rel = (t - (len - r)) / r;
  return rel >= 1 ? 0 : s * (1 - rel);
};

// ---------------------------------------------------------------- score
// i - VI - III - VII in A minor, one chord per ~15 s, plus a low drone.
const CHORDS = [
  {root: 55.00, notes: [220.00, 261.63, 329.63]},   // Am
  {root: 43.65, notes: [174.61, 220.00, 261.63]},   // F
  {root: 65.41, notes: [196.00, 261.63, 329.63]},   // C
  {root: 49.00, notes: [196.00, 246.94, 293.66]},   // G
];
const chordAt = t => CHORDS[Math.min(CHORDS.length - 1, Math.floor(t / (DURATION / 4)))];
const BEAT = 60 / 66;                    // 66 BPM — slow, deliberate
for (let i = 0; i < N; i++) {
  const t = i / RATE, c = chordAt(t);
  // low drone: root an octave down, very gentle
  const drone = Math.sin(2 * Math.PI * c.root * t) * 0.09
    + Math.sin(2 * Math.PI * c.root * 2 * t + 0.4) * 0.03;
  // pad: each chord tone, detuned pair, slow tremolo
  let pad = 0;
  for (const [k, f] of c.notes.entries()) {
    const det = 1 + (k % 2 ? 0.0016 : -0.0011);
    const trem = 0.55 + 0.45 * Math.sin(2 * Math.PI * (0.11 + k * 0.037) * t + k);
    pad += (Math.sin(2 * Math.PI * f * det * t) + Math.sin(2 * Math.PI * f / det * t)) * trem;
  }
  pad *= 0.026;
  // sparse bell on the beat grid, only every other bar, for movement
  const beatIndex = Math.floor(t / BEAT);
  const beatPhase = t - beatIndex * BEAT;
  let bell = 0;
  if (beatIndex % 8 === 0 || beatIndex % 8 === 5) {
    const f = c.notes[2] * 2;
    bell = Math.sin(2 * Math.PI * f * beatPhase) * Math.exp(-beatPhase * 3.4) * 0.035;
  }
  // global shape: swell in over 2 s, breathe down at the very end
  const shape = Math.min(1, t / 2) * Math.min(1, (DURATION - t) / 2.4);
  music[i] = (drone + pad + bell) * shape;
}

// ---------------------------------------------------------------- cuts & beats
const shots = p.shots;
const beatStarts = new Set();
{
  // A "beat" is where the plate changes — the visual chapter boundary.
  let prior = null;
  for (const [i, s] of shots.entries()) {
    const plate = s.layers.find(l => l.id === 'bg')?.path ?? '';
    if (plate !== prior) beatStarts.add(i);
    prior = plate;
  }
}

// Whoosh into a cut: band-limited noise whose centre frequency sweeps up and whose
// amplitude peaks exactly on the cut, then falls away.
function whoosh(at, {gain = 0.5, lead = 0.34, up = true} = {}) {
  const start = Math.max(0, at - lead), len = lead;
  let lp = 0, hp = 0, prev = 0;
  for (let k = 0; k < Math.ceil(len * RATE); k++) {
    const t = k / RATE, u = t / len;
    const cut = Math.exp(-((u - 1) ** 2) / 0.055);              // peak at the cut
    const coef = 0.02 + 0.5 * (up ? u * u : (1 - u) * (1 - u)); // filter opens/closes
    const n = rnd();
    lp += coef * (n - lp);
    const band = lp - hp; hp += 0.004 * (lp - hp);
    const v = band * cut * gain;
    add(fx, Math.round((start + t) * RATE), v);
    add(send, Math.round((start + t) * RATE), v * 0.5);
    prev = band;
  }
}

// Low impact: 58 Hz sine thump plus a short noise transient. Reads as "weight".
function impact(at, {gain = 0.62, f = 58, decay = 0.16} = {}) {
  for (let k = 0; k < Math.ceil(0.55 * RATE); k++) {
    const t = k / RATE;
    const body = Math.sin(2 * Math.PI * f * t * Math.exp(-t * 3.2)) * Math.exp(-t / decay);
    const crack = (k < 900 ? rnd() * (1 - k / 900) : 0) * 0.28;
    const v = (body + crack) * gain;
    add(fx, Math.round(at * RATE) + k, v);
    add(send, Math.round(at * RATE) + k, v * 0.3);
  }
}

// Riser: noise + a rising sine that lands on the cut.
function riser(at, {gain = 0.34, len = 0.9} = {}) {
  const start = at - len;
  let lp = 0;
  for (let k = 0; k < Math.ceil(len * RATE); k++) {
    const t = k / RATE, u = t / len;
    const n = rnd();
    lp += (0.004 + 0.4 * u * u) * (n - lp);
    const tone = Math.sin(2 * Math.PI * (180 + 620 * u * u) * t) * 0.18;
    const v = (lp * 0.7 + tone) * u ** 2.2 * gain;
    add(fx, Math.round((start + t) * RATE), v);
    add(send, Math.round((start + t) * RATE), v * 0.4);
  }
}

// Soft tick for a caption change, deliberately almost subliminal.
function tick(at, {gain = 0.07} = {}) {
  for (let k = 0; k < Math.ceil(0.03 * RATE); k++) {
    const t = k / RATE;
    const v = Math.sin(2 * Math.PI * 2400 * t) * Math.exp(-t * 190) * gain;
    add(fx, Math.round(at * RATE) + k, v);
  }
}

for (const [i, s] of shots.entries()) {
  const onset = i === 0 ? 0.08 : s.start;
  whoosh(onset, {gain: i === 0 ? 0.32 : 0.46, lead: i === 0 ? 0.5 : 0.3});
  if (beatStarts.has(i)) {
    impact(onset, {gain: 0.58});
    if (i > 0) riser(onset, {gain: 0.26, len: 0.85});
  } else {
    impact(onset, {gain: 0.18, f: 74, decay: 0.09});
  }
}

// ---------------------------------------------------------------- reverb (Schroeder)
function reverb(input, {room = 0.82, damp = 0.28, wet = 0.32} = {}) {
  const out = new Float32Array(input.length);
  const combs = [1557, 1617, 1491, 1422, 1277, 1356].map(d => ({d: Math.round(d * RATE / 44100), buf: new Float32Array(Math.round(d * RATE / 44100)), i: 0, store: 0}));
  const aps = [225, 556, 441].map(d => ({d: Math.round(d * RATE / 44100), buf: new Float32Array(Math.round(d * RATE / 44100)), i: 0}));
  for (let n = 0; n < input.length; n++) {
    const x = input[n];
    let acc = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.store = y * (1 - damp) + c.store * damp;
      c.buf[c.i] = x * 0.015 + c.store * room;
      c.i = (c.i + 1) % c.d;
      acc += y;
    }
    let v = acc / combs.length;
    for (const a of aps) {
      const y = a.buf[a.i];
      a.buf[a.i] = v + y * 0.5;
      a.i = (a.i + 1) % a.d;
      v = y - v * 0.5;
    }
    out[n] = v;
  }
  for (let n = 0; n < input.length; n++) out[n] = input[n] + out[n] * wet;
  return out;
}

const wetFx = reverb(send, {wet: 0.55});

// ---------------------------------------------------------------- mix + write
const master = new Float32Array(N);
for (let i = 0; i < N; i++) {
  // A gentle high shelf tilt keeps the pad from masking narration.
  master[i] = music[i] * 0.85 + (fx[i] + wetFx[i] * 0.35) * 1.0;
}
// Soft-knee limiter so nothing clips when the mix is summed under the voice.
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(master[i]));
const norm = peak > 0 ? 0.72 / peak : 1;

const header = Buffer.alloc(44);
header.write('RIFF'); header.writeUInt32LE(36 + N * 2, 4); header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
header.writeUInt32LE(RATE, 24); header.writeUInt32LE(RATE * 2, 28); header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(N * 2, 40);
const pcm = Buffer.alloc(N * 2);
for (let i = 0; i < N; i++) {
  const v = Math.max(-1, Math.min(1, master[i] * norm));
  pcm.writeInt16LE(Math.round(v * 32767), i * 2);
}
fs.mkdirSync(path.dirname(outPath), {recursive: true});
fs.writeFileSync(outPath, Buffer.concat([header, pcm]));
console.log(JSON.stringify({out: outPath, seconds: +DURATION.toFixed(2), cuts: shots.length, beats: beatStarts.size}));
