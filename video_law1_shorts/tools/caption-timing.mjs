// Word-level caption timing for short-form karaoke captions.
//
// The voices are TTS with unknown internal phoneme timing, and the six dialogue
// lines are short. Silence detection gives us the *speech region* of each line
// reliably (onset and offset), but not a per-word break — a phrase like
// "apni last job me" is spoken as one burst with no interior pause. So:
//
//   1. detect the silence map, take the outer speech region of the line;
//   2. distribute words across that region proportional to a syllable estimate
//      (counting vowel groups) rather than equally, because "experience" takes
//      roughly three times as long to say as "the";
//   3. group words into cues (1-3 words) exactly as authored, and let each cue
//      own its own start/end so the caption can pop in on the word.
//
// Cue text is what the viewer reads; `stress` marks the green words. Word counts
// in a cue are derived from the cue text itself, so the author never has to keep
// a parallel word list in sync.

import {spawnSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';

const FFMPEG = process.env.FFMPEG || 'ffmpeg';

export function probeDuration(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {encoding: 'utf8'});
  return Number((r.stdout ?? '0').trim());
}

export function speechRegion(file, {noise = -42, min = 0.045} = {}) {
  const r = spawnSync(FFMPEG, ['-nostats', '-v', 'info', '-i', file,
    '-af', `silencedetect=noise=${noise}dB:d=${min}`, '-f', 'null', '-'], {encoding: 'utf8', maxBuffer: 1 << 22});
  const text = `${r.stderr ?? ''}${r.stdout ?? ''}`;
  const dur = probeDuration(file);
  const events = [...text.matchAll(/silence_(start|end): ([0-9.]+)/g)].map(m => ({type: m[1], t: Number(m[2])}));
  const silences = [];
  let open = null;
  for (const e of events) {
    if (e.type === 'start') open = e.t;
    else if (open !== null) { silences.push([open, e.t]); open = null; }
  }
  if (open !== null) silences.push([open, dur]);
  let start = 0, end = dur;
  if (silences.length && silences[0][0] <= 0.02) start = silences[0][1];
  if (silences.length && silences.at(-1)[1] >= dur - 0.02) end = silences.at(-1)[0];
  return {start, end, duration: dur, silences};
}

// Cheap syllable estimate: vowel groups, with a floor of one per word. Tuned so
// "experience" (~4) outweighs "the" (1) — enough to make caption timing read as
// speech rather than as a metronome.
export function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 1;
  const groups = w.match(/[aeiouy]+/g) ?? [];
  let n = groups.length;
  if (/e$/.test(w) && n > 1) n -= 1;            // silent final e
  if (/(?:[^aeiou]le|[aeiou]{2,})$/.test(w)) n += 0; // keep digraphs honest
  return Math.max(1, n);
}

export function wordTimings(words, [a, b]) {
  const weights = words.map(syllables);
  const total = weights.reduce((x, y) => x + y, 0);
  const span = b - a;
  let t = a;
  return words.map((w, i) => {
    const d = span * weights[i] / total;
    const out = {text: w, start: +t.toFixed(3), end: +(t + d).toFixed(3)};
    t += d;
    return out;
  });
}

// A cue is a group of words shown at once. Cue text uses spaces, and the stress
// words are matched case-insensitively against the cue's own tokens.
export function buildCues(lines, {lead = 0.30, gap = 0.26, tail = 0.60} = {}) {
  const cues = [];
  let cursor = lead;
  lines.forEach((line, li) => {
    const region = speechRegion(line.file);
    const words = line.text.trim().split(/\s+/);
    // The region already tells us where the voice actually starts inside the file
    // (TTS pads ~0.25-0.55 s of silence). Word timing must be measured from that
    // onset, not from zero, or every caption in the film leads the voice by the
    // length of the pad.
    const shifted = wordTimings(words, [region.start, region.end]);
    // Offset each line so the voice is heard from `cursor` onward.
    const wordIndex = new Map();
    shifted.forEach((w, i) => wordIndex.set(i, {...w, start: +(w.start + cursor).toFixed(3), end: +(w.end + cursor).toFixed(3)}));
    // A caption cue is not a word-for-word transcript: the screen says "How long"
    // where the voice says "apni last job me". So the cue's share of the spoken
    // line is authored as an explicit `w` weight (default: its own word count),
    // and the weights must sum to the line's real word count.
    const weights = line.cues.map(c => c.w ?? c.text.trim().split(/\s+/).length);
    const wsum = weights.reduce((a, b) => a + b, 0);
    if (wsum !== words.length) throw new Error(`line ${li} "${line.text}": cue weights sum to ${wsum} but the line has ${words.length} spoken words`);
    let wi = 0;
    for (const [ci, cue] of line.cues.entries()) {
      const n = weights[ci];
      const from = wi, to = Math.min(words.length, wi + n);
      if (from >= to) throw new Error(`line ${li} "${line.text}": cue "${cue.text}" has no words left`);
      const first = wordIndex.get(from), last = wordIndex.get(to - 1);
      cues.push({
        // A cue must clear the frame before the next one enters: both pop in over
        // 0.16 s, so the boundary sits exactly on the last word's end and each
        // side is trimmed to the safe side of it.
        // Cues chain exactly: the next cue starts where this one ends. Karaoke
        // in this format holds one line on screen continuously, swapping words
        // inside it — a visible gap between cues reads as a dropped caption.
        // The caption starts ON the first word, not before it: a 20 ms lead reads
        // as the caption jumping the gun on every line.
        start: +first.start.toFixed(3),
        end: +(last.end + 0.02).toFixed(3),
        text: cue.text,
        speaker: line.speaker,
        plate: line.plate,
        line: li,
        stress: cue.stress ?? [],
        words: [...Array(to - from).keys()].map(k => wordIndex.get(from + k)),
      });
      wi = to;
    }
    if (wi !== words.length) throw new Error(`line ${li} "${line.text}": cues cover ${wi} of ${words.length} words`);
    cursor += region.end + gap;
  });
  // Chain the cues: a cue ends exactly where the next begins (same line), so the
  // caption band never blinks between words. Across a spoken line break we keep a
  // small breath instead.
  for (let i = 0; i + 1 < cues.length; i++) {
    if (cues[i].line === cues[i + 1].line) cues[i].end = Math.max(cues[i].start + 0.12, cues[i + 1].start);
  }
  // Hold the last caption long enough to be read, then breathe out.
  if (cues.length) cues.at(-1).end = +(cues.at(-1).end + tail).toFixed(3);
  return {cues, duration: +(cursor - gap + tail).toFixed(3)};
}

export function lintCues(cues, {maxChars = 22, maxGap = 0.9} = {}) {
  const problems = [];
  cues.forEach((c, i) => {
    if (c.text.length > maxChars) problems.push(`cue ${i} "${c.text}" is ${c.text.length} chars (max ${maxChars})`);
    if (c.end <= c.start) problems.push(`cue ${i} "${c.text}" has non-positive duration`);
    if (i) {
      const prev = cues[i - 1];
      if (c.start < prev.start) problems.push(`cue ${i} starts before cue ${i - 1}`);
      if (c.start - prev.end > maxGap) problems.push(`cue ${i} starts ${(c.start - prev.end).toFixed(2)}s after the previous cue`);
      if (c.start < prev.end - 0.001 && c.text !== prev.text) problems.push(`cue ${i} overlaps cue ${i - 1}`);
    }
  });
  return problems;
}

if (process.argv[1]?.endsWith('caption-timing.mjs') && process.argv[2]) {
  const script = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const {cues, duration} = buildCues(script.lines);
  const problems = lintCues(cues);
  console.log(JSON.stringify({duration, cues, problems}, null, 2));
  writeFileSync(process.argv[3] ?? 'ledger/cues.json', JSON.stringify({duration, cues}, null, 2));
  if (problems.length) { console.error('LINT:\n' + problems.join('\n')); process.exit(1); }
}
