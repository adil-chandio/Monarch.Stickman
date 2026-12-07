/**
 * Scenes — the layer the last cut was missing.
 *
 * The previous shot list cut straight from close-up to close-up, one per
 * *line*, so the whole video lived in two frames of coverage and the wide plate
 * that had been drawn was never used once (measured: 0.00 s of screen time).
 * That is why it read as flat even after the expressions and the rig: there was
 * no room.
 *
 * A scene is a *place* the action happens in, and it owns several lines. The
 * rule below is the one that fixes the flatness:
 *
 *   1. **Open wide.** The first thing on screen is the room, so the viewer knows
 *      where they are before they are asked to care about a face.
 *   2. **Go in when it matters.** A close-up is earned by a line, not assigned
 *      to it. The punchline is the only line that gets the tightest frame.
 *   3. **Come back out.** The last shot returns to the wide, which is also what
 *      makes the loop possible.
 *
 * Every shot carries the move it gets and whether the camera is allowed to be
 * hand-held. The opening and closing shots are pinned (`handheld: false`) so the
 * first and last frame can be the same frame.
 */

import {PLATE_FOCUS} from './camera.mjs';

/**
 * @param {Array} cues     cues.json cues, each with {start,end,line,speaker,plate}
 * @param {Array} script   script.lines, for per-line expression/role
 * @param {object} o       {tail}
 */
export function buildScenes(cues, script, {tail = 2.2} = {}) {
  // group cues into spoken lines, keeping the first and last cue times
  const lines = [];
  for (const c of cues) {
    const last = lines.at(-1);
    if (!last || last.line !== c.line) {
      lines.push({line: c.line, start: c.start, end: c.end, speaker: c.speaker, text: c.text});
    } else {
      last.end = c.end;
      last.text += ' ' + c.text;
    }
  }
  const speechEnd = lines.at(-1)?.end ?? 0;
  const total = speechEnd + tail;

  const N = lines.length;
  const shot = (from, to, plate, move, rest, extra = {}) => ({
    start: from, end: to, plate, move, rest, ...extra,
  });

  /**
   * The plan, in words:
   *   wide            establish, push in
   *   boss close      he states the contradiction
   *   kid close       "Bilkul." — the flat agreement is the joke's engine
   *   wide            pull out: the absurdity needs both of them in frame
   *   boss close      he pushes back
   *   kid close       the explanation
   *   boss close      he breaks
   *   kid punch       OVERTIME. tightest frame in the film
   *   wide            land on the room, frame-identical to the open
   */
  const plan = [];
  const add = (from, to, plate, move, rest, extra) => {
    if (to <= from) return;
    plan.push(shot(from, to, plate, move, rest, extra));
  };

  const L = i => lines[Math.min(i, N - 1)];

  // 1. open on the room, already moving. Static openings are where scrollers
  //    leave; a push that starts on frame one gives the eye something to do.
  add(0, Math.min(1.15, L(0).start + 0.55), 'p1-wide', 'bookendPush', 0.055, {
    focus: PLATE_FOCUS['p1-wide'], seed: 0, handheld: false, establish: true,
  });

  // 2-7: the exchange, one close-up per line, wide inserted before the reversal
  const WIDE_AT = Math.max(1, N - 3);       // just before the escalation
  // Timing: every close-up runs from its line's start to the *next* line's
  // start, and the closing wide owns the whole tail. Deriving the tail from the
  // plan instead of from a fixed number is what keeps a bookend shot from
  // collapsing to zero length when the last line is long.
  const BOOKEND = Math.max(0.85, tail);
  const bodyEnd = total;                    // lines already cover up to speechEnd
  const closeAt = Math.min(bodyEnd - BOOKEND, L(N - 1).end + 0.05);

  let slot = plan[0].end;
  for (let i = 0; i < N; i++) {
    const cur = L(i);
    const next = i + 1 < N ? L(i + 1).start : closeAt;
    const to = Math.max(next, slot + 0.30);

    // the wide beat: hand the frame back to the room for one line
    if (i === WIDE_AT) {
      // 0.022 was invisible: the plates are drawn at almost the frame's own aspect
      // (1536x2752 vs 720x1280), so zoom 1.0 leaves ~2 % of overscan and the camera
      // has nothing to travel over. 0.13 gives the wide insert real parallax.
      add(slot, to, 'p1-wide', 'drill', 0.170, {
        focus: PLATE_FOCUS['p1-wide'], seed: 50 + i, handheld: false,
      });
    } else {
      const plate = cur.speaker === 'boss' ? 'p2-boss' : 'p3-kid';
      const isPunch = i === N - 2;
      // Same reason as the wide: enough travel that the move reads at all.
      let move = 'push', rest = 0.140;
      if (isPunch) { move = 'punch'; rest = 0.200; }
      else if (i % 3 === 1) { move = 'drill'; rest = 0.130; }
      else if (i % 3 === 2) { move = 'push'; rest = 0.155; }
      add(slot, to, plate, move, rest, {
        focus: PLATE_FOCUS[plate], seed: 100 + i, line: cur.line,
      });
    }
    slot = to;
  }

  // the bookend: back to the wide, released to exactly zoom 1.0 with no
  // hand-held sway, so the last frame can be the first frame.
  add(slot, total, 'p1-wide', 'release', 0.150, {
    focus: PLATE_FOCUS['p1-wide'], seed: 900, handheld: false, bookend: true,
  });

  // Contiguity: any gap between shots is filled by extending the earlier one,
  // and the first shot always starts at zero. A gap would render black.
  plan.sort((a, b) => a.start - b.start);
  plan[0].start = 0;
  for (let i = 1; i < plan.length; i++) {
    if (plan[i].start > plan[i - 1].end + 0.001) plan[i - 1].end = plan[i].start;
    else if (plan[i].start < plan[i - 1].end) plan[i].start = plan[i - 1].end;
  }
  plan.at(-1).end = total;

  return {shots: plan, lines, speechEnd, total};
}
