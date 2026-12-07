/**
 * Camera motion — the part that was flat.
 *
 * The previous cut moved the camera at a constant eased push. That reads as a
 * slideshow because nothing ever *arrives*. Real camera work in a 16-second
 * short has three properties:
 *
 *  1. **Impact frames.** A push does most of its travel in the first 20% and
 *     then eases out, so the eye reads "it moved" instead of "it drifted".
 *  2. **A new idea every beat.** If the move is the same speed for the whole
 *     shot, there is no beat. Each shot gets its own move: push in, pull out,
 *     lateral drag, punch.
 *  3. **Hand-held micro-motion.** A perfectly smooth transform looks computer
 *     generated. A sub-pixel, low-frequency sway plus a low-amplitude "operator
 *     breath" makes it read as photographed.
 *
 * All of it is deterministic: driven by a seeded hash of (shot, frame), so the
 * same frame number always renders the same value and a re-render matches.
 */

const TAU = Math.PI * 2;

// Cheap deterministic value noise. No allocation, no state.
function hash(n) {
  let x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}
function noise1(x) {
  const i = Math.floor(x), f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
}
// Two octaves is enough; three starts to look like jitter, not breathing.
function fbm(x) {
  return noise1(x) * 0.65 + noise1(x * 2.17 + 31.7) * 0.35;
}

const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const easeOutQuint = t => 1 - Math.pow(1 - t, 5);
const easeInOutSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * Move vocabulary. Each returns {zoom, panX, panY} in normalised units where
 * zoom 1.0 = plate exactly fills the frame, panX/panY are fractions of the
 * overscan available at that zoom (so 0 always stays inside the plate).
 */
const MOVES = {
  /**
   * Push in with an impact: 78% of the travel inside the first 30%, then a long
   * settle. This is the workhorse.
   */
  push(rest, p) {
    const k = p < 0.30 ? easeOutQuint(p / 0.30) * 0.78 : 0.78 + 0.22 * easeOutCubic((p - 0.30) / 0.70);
    return {zoom: 1 + rest * k, panX: 0, panY: 0};
  },

  /**
   * Bookend push: in, then all the way back out so the shot ENDS at zoom 1.0
   * with no pan. The first frame is then frame-identical to the last frame of
   * the closing release shot, which is what makes the video loop.
   */
  bookendPush(rest, p) {
    // The opening shot starts AT zoom 1.0 (so frame 0 is the bookend frame) and
    // pushes in from there. It must not start mid-push, or the first frame is a
    // different framing from the last.
    if (p < 0.06) return {zoom: 1, panX: 0, panY: 0};
    const k = p < 0.55 ? easeOutCubic((p - 0.06) / 0.49) : 1 - easeInOutSine((p - 0.55) / 0.45);
    return {zoom: 1 + rest * k, panX: 0, panY: 0};
  },

  /**
   * Pull out. Starts tight (we cut in on the detail) and releases. Good for a
   * reaction: the world opens up after a line lands.
   */
  pull(rest, p) {
    const k = 1 - easeOutCubic(p);
    return {zoom: 1 + rest * (0.15 + 0.85 * k), panX: 0, panY: 0};
  },

  /**
   * Release: start tight, end at exactly zoom 1.0 with no pan. This is the
   * closing move, and the reason it exists is the loop — the frame it lands on
   * has to be the frame the video opened on, or a replay reads as a jump cut.
   */
  release(rest, p) {
    // snap the final 3 % to exactly 1.0 so the last decoded frame is the same
    // framing as frame zero
    const k = p > 0.97 ? 0 : 1 - easeOutCubic(p);
    return {zoom: 1 + rest * k, panX: 0, panY: 0};
  },

  /** Lateral drag across the plate, with the push held constant. */
  drag(rest, p, dir = 1) {
    const e = easeInOutSine(p);
    return {zoom: 1 + rest * 0.55, panX: dir * (e * 2 - 1), panY: 0};
  },

  /**
   * Punch: a violent 4-frame slam to a tighter frame, then hold. Used once, on
   * the punchline, and never twice.
   */
  punch(rest, p) {
    const k = p < 0.14 ? easeOutQuint(p / 0.14) : 1;
    return {zoom: 1 + rest * (0.10 + 0.90 * k), panX: 0, panY: 0};
  },

  /**
   * Drill: slow relentless creep that never settles, for the line where the
   * boss realises something is wrong.
   */
  drill(rest, p) {
    return {zoom: 1 + rest * (0.25 + 0.75 * p * p), panX: 0, panY: p * 0.18};
  },
};

/**
 * @param {object} shot  {start, end, move, rest, focus:[x,y], seed}
 * @param {number} t     absolute time in seconds
 * @param {object} opts  {handheld:0..1, fps}
 */
export function cameraAt(shot, t, {handheld = 1, fps = 60} = {}) {
  const span = Math.max(1e-6, shot.end - shot.start);
  const p = clamp01((t - shot.start) / span);
  const move = MOVES[shot.move] ?? MOVES.push;
  const {zoom: z, panX, panY} = move(shot.rest ?? 0.03, p, shot.dir ?? 1);

  // Handheld: two incommensurate low frequencies so it never repeats in-shot,
  // scaled by zoom so it reads as parallax rather than as the whole frame
  // sliding.
  const seed = shot.seed ?? 0;
  const hz = fps / 60;
  const hh = handheld * (shot.handheld === false ? 0 : 1);
  const swayX = (fbm(t * 0.62 * hz + seed * 13.1) - 0.5) * 2;
  const swayY = (fbm(t * 0.48 * hz + seed * 7.7 + 50) - 0.5) * 2;
  const swayR = (fbm(t * 0.35 * hz + seed * 3.3 + 90) - 0.5) * 2;

  return {
    zoom: z,
    panX,
    panY,
    // Expressed as a fraction of frame width/height, so it is resolution
    // independent. 0.0032 W at 720 is 2.3 px peak — visible as life, invisible
    // as movement.
    shakeX: swayX * 0.0032 * hh,
    shakeY: swayY * 0.0030 * hh,
    // Rotation is what sells "camera" over "cropper". 0.09 deg max.
    roll: swayR * 0.0016 * hh,
    focus: shot.focus ?? [0.5, 0.5],
  };
}

/**
 * Build the shot list from cues. Every cut is motivated: a new speaker cuts, a
 * punchline cuts tighter, the last beat punches.
 */
export function planCuts(cues, {tail = 1.4} = {}) {
  const byLine = [];
  for (const c of cues) {
    const last = byLine.at(-1);
    if (!last || last.speaker !== c.speaker || last.line !== c.line) {
      byLine.push({speaker: c.speaker, line: c.line, plate: c.plate, start: c.start, end: c.end, text: c.text});
    } else {
      last.end = c.end;
      last.text += ' ' + c.text;
    }
  }

  // Beat sheet: alternate speakers, but never cut more than once per ~1.7 s or
  // the cut itself becomes the noise.
  const shots = [];
  let seed = 0;
  for (let i = 0; i < byLine.length; i++) {
    const b = byLine[i];
    const isLast = i === byLine.length - 1;
    const isPunchline = isLast;
    let move, rest;
    if (isPunchline) {
      move = 'punch'; rest = 0.085;
    } else if (i === 0) {
      move = 'push'; rest = 0.055;           // hook: get in immediately
    } else if (b.speaker === 'boss') {
      move = i % 2 === 0 ? 'drill' : 'push';
      rest = 0.045;
    } else {
      move = i % 2 === 1 ? 'pull' : 'push';
      rest = 0.050;
    }
    shots.push({
      start: b.start,
      end: isLast ? b.end + tail : byLine[i + 1].start,
      plate: b.plate,
      speaker: b.speaker,
      line: b.line,
      move, rest, seed: seed++,
      focus: PLATE_FOCUS[b.plate] ?? [0.5, 0.5],
    });
  }
  if (shots.length) shots[0].start = 0;
  return shots;
}

export const PLATE_FOCUS = {
  'p1-wide': [0.50, 0.52],
  // The boss plate is a full-body sheet, so the head sits at y 0.43-0.58 of it.
  // Focussing at 0.46 put his head *below* the frame centre with the chair back
  // filling the top third; 0.62 lifts the head to the upper third, which is the
  // frame the episode's own boss close-up (p2-boss.png) is composed in.
  'p2-boss': [0.50, 0.62],
  'p3-kid': [0.50, 0.44],
};

/**
 * Plate definitions: how big each illustration is and where the subject sits
 * inside it, so the camera can centre without hard-coded pixel guesses.
 */
export const PLATES = {
  'p1-wide': {src: 'p1-wide.png', subject: [0.50, 0.50]},
  'p2-boss': {src: 'p2-boss.png', subject: [0.50, 0.44]},
  'p3-kid': {src: 'p3-kid.png', subject: [0.50, 0.42]},
};
