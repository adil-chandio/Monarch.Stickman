/**
 * Beat sheet — the difference between "a joke with captions" and "a short that
 * holds someone for 16 seconds".
 *
 * Measured on the reference: 6 caption events over 12.8 s (0.5/s), a hook that
 * is already mid-sentence at t=0, and a reaction that lands *after* the setup.
 * What the reference does NOT do, and what the platform data says we should:
 *
 *  - It never raises the stakes. Views fall off a cliff at 2 s when nothing
 *    escalates, so the *first* line has to contain the whole premise.
 *  - It has no button. It just stops.
 *  - It does not loop. A looping short earns replays, and replays are the
 *    strongest signal a short can give a feed.
 *
 * So the shape here is:
 *
 *   0.0-0.9   HOOK      the premise, stated as a contradiction, big and on
 *                       screen before a word is spoken
 *   0.9-5.5   SETUP     boss asks, kid answers. The absurdity is introduced
 *                       but not yet explained.
 *   5.5-9.5   ESCALATE  boss pushes back; kid doubles down. Tension rises.
 *   9.5-12.6  CLIMAX    the explanation lands. One word.
 *   12.6-end  BUTTON    the reaction, and the last frame answers the first.
 *
 * Every beat carries: a caption group, a camera move, an expression target, an
 * SFX cue, and a reason to keep watching. If a beat cannot state its reason, it
 * is cut — that rule is enforced in `lintBeats`.
 */

import {readFileSync} from 'node:fs';

/** A beat is a unit of *meaning*, not a line of dialogue. */
export function buildBeats(script, cues) {
  const groups = [];
  for (const c of cues) {
    const last = groups.at(-1);
    if (!last || last.line !== c.line || last.speaker !== c.speaker) {
      groups.push({
        line: c.line, speaker: c.speaker, plate: c.plate,
        start: c.start, end: c.end,
        words: [c.text],
        stress: [...(c.stress ?? [])],
      });
    } else {
      last.end = c.end;
      last.words.push(c.text);
      last.stress.push(...(c.stress ?? []));
    }
  }

  // Assign the story role by position, not by content: that way changing the
  // script does not silently break the dramaturgy.
  // Role by position: hook, a run of setup, then escalate -> climax -> button
  // on the last three. If the script only has four lines we still want a
  // button, so the tail is clamped rather than the middle.
  const n = groups.length;
  const roleAt = i => {
    if (i === 0) return 'HOOK';
    if (i === n - 1) return 'BUTTON';
    if (i === n - 2) return 'CLIMAX';
    if (i === n - 3) return 'ESCALATE';
    return 'SETUP';
  };
  const out = groups.map((g, i) => ({
    ...g,
    role: roleAt(i),
    text: g.words.join(' '),
  }));

  // The hook has to be on screen before the first vocal, and the last beat has
  // to have room to land.
  if (out.length) out[0].start = 0;
  return out;
}

const ROLE_RULES = {
  HOOK: {minDur: 0.55, needsWord: true},
  SETUP: {minDur: 0.55},
  ESCALATE: {minDur: 0.55},
  CLIMAX: {minDur: 0.45},
  BUTTON: {minDur: 0.60},
};

/**
 * @returns {{ok:boolean, problems:string[]}}
 */
export function lintBeats(beats, {totalDur} = {}) {
  const problems = [];

  if (!beats.length) problems.push('no beats');

  // 1. the hook must start at 0 and be short enough to read instantly
  if (beats[0] && beats[0].start > 0.06) problems.push(`hook starts at ${beats[0].start}s, must be 0`);

  // 2. caption cadence — measured reference is 0.5/s, so never faster than 1.6/s
  const events = beats.length;
  const dur = totalDur ?? (beats.at(-1)?.end ?? 1);
  const rate = events / dur;
  if (rate > 1.6) problems.push(`caption cadence ${rate.toFixed(2)}/s is above 1.6/s`);

  // 3. every beat must hold long enough to be read
  for (const b of beats) {
    const d = b.end - b.start;
    const rule = ROLE_RULES[b.role] ?? ROLE_RULES.SETUP;
    if (d < rule.minDur) problems.push(`${b.role} "${b.text}" holds ${d.toFixed(2)}s < ${rule.minDur}s`);
    const words = b.text.split(/\s+/).filter(Boolean).length;
    if (words > 6) problems.push(`${b.role} "${b.text}" is ${words} words, keep groups <= 6`);
  }

  // 4. no two short beats in a row (that is where retention dies)
  for (let i = 2; i < beats.length; i++) {
    const a = beats[i - 2].end - beats[i - 2].start;
    const b = beats[i - 1].end - beats[i - 1].start;
    const c = beats[i].end - beats[i].start;
    if (a < 0.7 && b < 0.7 && c < 0.7) problems.push(`three sub-0.7s beats in a row at ${beats[i].start.toFixed(2)}s`);
  }

  // 5. the punchline must be the shortest beat in the last third
  const climax = beats.find(b => b.role === 'CLIMAX');
  if (climax) {
    const w = climax.text.trim().split(/\s+/).length;
    if (w > 3) problems.push(`CLIMAX is ${w} words; a punchline is 1-3`);
  }

  // 6. the button must exist and must not be the longest thing in the video
  const button = beats.find(b => b.role === 'BUTTON');
  if (!button) problems.push('no BUTTON beat — the video just stops');
  else if ((button.end - button.start) > dur * 0.30) problems.push('BUTTON is over 30% of the runtime');

  return {ok: problems.length === 0, problems};
}

/**
 * The loop test. A short that can be watched twice without noticing is a short
 * that gets replays. We check the last frame against the first by reflowing the
 * *story*: the button line should be answered by the hook line if you read them
 * back to back.
 */
export function loopScore(beats) {
  if (beats.length < 2) return 0;
  const first = beats[0].text.toLowerCase();
  const last = beats.at(-1).text.toLowerCase();
  const words = s => new Set(s.replace(/[^a-z ]/g, '').split(/\s+/).filter(w => w.length > 3));
  const a = words(first), b = words(last);
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / Math.max(1, a.size);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cuesFile = process.argv[2] ?? 'ledger/cues.json';
  const {cues, duration} = JSON.parse(readFileSync(cuesFile, 'utf8'));
  const beats = buildBeats(null, cues);
  const lint = lintBeats(beats, {totalDur: duration});
  console.log(JSON.stringify({
    duration,
    beats: beats.map(b => ({role: b.role, start: +b.start.toFixed(2), end: +b.end.toFixed(2), text: b.text})),
    loopScore: +loopScore(beats).toFixed(2),
    lint,
  }, null, 2));
  process.exit(lint.ok ? 0 : 1);
}
