#!/usr/bin/env node
// Derive B4 captions from the approved narration: per-beat speech spans (silencedetect on each
// beat mp3 — the full mix has a continuous music bed so whole-file detection finds nothing)
// plus character-weight distribution, snapped to the real pauses. Writes captions.json + .srt.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';

const ROOT = '/home/user/Monarch.Stickman/video_law1_b4';
const BEATS = JSON.parse(fs.readFileSync(path.join(ROOT, 'ledger/beat-anchors.json'), 'utf8'));

const CUES = {
  1: ['Agar aap apne boss se', 'zyada SMART hain...', 'to yeh video', 'aapke liye ek WARNING hai.'],
  2: ['The 48 Laws of Power', '— Law No. 1 —', 'NEVER OUTSHINE', 'THE MASTER.', 'Apne master ko kabhi', 'neecha mat dikhao.'],
  3: ['FRANCE, 1661.', 'Nicolas Fouquet ne', 'King Louis XIV ke liye', 'ek aisa palace banwaya...'],
  4: ['...ke har mehman ne kaha:', '“Yeh to KING se bhi', 'zyada ROYAL hai!”'],
  5: ['King ne muskura kar', 'tareef ki...', 'lekin andar hi andar', 'JALAN ne janam liya.'],
  6: ['Kuch hafton baad,', 'Fouquet GIRAFTAR tha.', 'Aur baaki saari zindagi', 'JAIL mein.'],
  7: ['Law No. 1:', 'apne MASTER ko', 'kabhi INSECURE mat karo.', 'Usay lagta hai tumhari kamyabi', 'uska inaam hai.'],
  8: ['SMART raho...', 'lekin CREDIT master ko do.', 'Talent chhupana nahi —', 'bas usay neecha mat dikhao.'],
  9: ['Log KAMYABI', 'bhool jate hain.', 'Lekin apni BEIZZATI', 'kabhi nahi.'],
  10: ['Yeh thi LAW ONE.', 'Agli law mein milte hain.', 'Follow karna mat bhoolna.'],
};

const FF = '/tmp/bin/ffmpeg';
const r3 = n => Math.round(n * 1000) / 1000;
const weight = t => Math.max(6, t.replace(/[^\p{L}\p{N}]/gu, '').length);

function spansFor(beatIdx) {
  const file = `/home/user/Monarch.Stickman/video_law1/audio/beat${String(beatIdx + 1).padStart(2, '0')}.mp3`;
  try {
    execFileSync(FF, ['-hide_banner', '-i', file, '-af', 'silencedetect=noise=-32dB:d=0.18', '-f', 'null', '-'],
      {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
  } catch (e) {
    return e.stderr || '';
  }
  return '';
}

const captions = [];
for (let b = 0; b < 10; b++) {
  const cueList = CUES[b + 1];
  const start = BEATS.beats[b], dur = BEATS.durations[b];
  const err = spansFor(b);
  const starts = [...err.matchAll(/silence_start: ([\d.]+)/g)].map(m => +m[1]);
  const ends = [...err.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1]);
  const pauses = ends.map((e, i) => [e, starts[i + 1] ?? dur]).filter(([a, b2]) => b2 - a > 0.15);
  const speechStart = (ends[0] ?? 0) > 0.05 && ends[0] < 0.6 ? ends[0] : 0.15;
  const lastSpeech = starts.at(-1) ?? dur;
  const speechEnd = Math.min(dur, lastSpeech > dur - 0.6 ? lastSpeech : dur - 0.12);
  const total = speechEnd - speechStart;
  const wts = cueList.map(weight);
  const sum = wts.reduce((a, x) => a + x, 0);
  let acc = 0;
  const bounds = [0];
  for (const w of wts) { acc += w; bounds.push(acc / sum * total); }
  const mids = pauses.map(([a, b2]) => (a + b2) / 2).filter(m => m > speechStart && m < speechEnd);
  for (let i = 1; i < bounds.length - 1; i++) {
    let best = null, bestD = 0.42;
    for (const m of mids) { const d = Math.abs(m - bounds[i]); if (d < bestD) { bestD = d; best = m; } }
    if (best !== null) bounds[i] = best;
  }
  for (let i = 0; i < cueList.length; i++) {
    captions.push({
      start: r3(start + speechStart + bounds[i]),
      end: r3(start + speechStart + bounds[i + 1] - 0.02),
      text: cueList[i], beat: b + 1,
    });
  }
}
for (let i = 0; i < captions.length; i++) {
  const c = captions[i], n = captions[i + 1];
  if (n && c.end > n.start - 0.01) c.end = r3(n.start - 0.02);
  if (c.end - c.start < 0.45) c.end = r3(c.start + 0.45);
}

fs.mkdirSync(path.join(ROOT, 'ledger'), {recursive: true});
fs.writeFileSync(path.join(ROOT, 'ledger/captions.json'), JSON.stringify(captions, null, 1) + '\n');
const ts = t => {
  const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
};
fs.writeFileSync(path.join(ROOT, 'ledger/captions.srt'),
  captions.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join('\n'));

console.log(JSON.stringify({cues: captions.length, last: captions.at(-1).end,
  min_dur: Math.min(...captions.map(c => +(c.end - c.start).toFixed(2))),
  max_dur: Math.max(...captions.map(c => +(c.end - c.start).toFixed(2)))}));
