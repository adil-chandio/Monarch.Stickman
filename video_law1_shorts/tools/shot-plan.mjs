// Shot plan for the short: which plate is live when, and how the camera behaves.
//
// The reference cuts on *speaker changes*, not on sentence boundaries: the wide
// establishes, then every speaking turn gets its own face. We keep that rule but
// add one thing the reference does not have — a slow push on every shot, so the
// frame is never completely frozen. It is small (3-5%) and always toward the
// speaker, which is what keeps a 12-second single location from feeling like a
// slideshow without turning it into a camera show.
//
// Cuts land on the *line boundary*, not on the caption boundary, so a caption
// never survives a cut with the wrong face under it.

export const PLATES = {
  'p1-wide': 'art/plates/p1-wide.png',
  'p2-boss': 'art/plates/p2-boss.png',
  'p3-kid': 'art/plates/p3-kid.png',
};

// Camera focus points are normalised (0..1) in plate space. The boss sits left in
// the wide, the kid right; in the singles the face is centre-high.
const FOCUS = {
  'p1-wide-boss': [0.34, 0.52],
  'p1-wide-kid':  [0.72, 0.56],
  'p2-boss':      [0.50, 0.40],
  'p3-kid':       [0.50, 0.36],
};

// Each entry: [start, end, plate, focusKey, move]
// `push` = zoom in from `start_zoom` -> that plus `amount` toward the focus point.
// Starting wide (0.94) and pushing to 1.0 matters: the plates are illustrated at
// a comfortable scale, and a frame that starts at 1.0 has to crop into the faces
// to show movement at all.
export function shotPlan(cues, {tail = 0.0} = {}) {
  const shots = [];
  const cut = (t, plate, focus) => {
    const prev = shots.at(-1);
    if (prev && prev.plate === plate && prev.focus === focus) return prev.end = t, prev;
    const s = {start: t, end: t, plate, focus, focusKey: focus};
    shots.push(s);
    return s;
  };

  // Establish wide while the manager asks the question (boss on the left).
  let cur = cut(0, 'p1-wide', 'p1-wide-boss');
  let spoken = [0]; // plate history is driven by the cue stream below

  for (const cue of cues) {
    const isBoss = cue.speaker === 'boss';
    // A question or verdict from the boss cuts to his face; anything from the kid
    // cuts to the kid, except the very first exchange which stays wide so the two
    // of them are established together.
    let plate, focus;
    if (cue.start < 2.55) { plate = 'p1-wide'; focus = isBoss ? 'p1-wide-boss' : 'p1-wide-kid'; }
    else if (isBoss) { plate = 'p2-boss'; focus = 'p2-boss'; }
    else { plate = 'p3-kid'; focus = 'p3-kid'; }
    cur = cut(cue.start, plate, focus);
  }
  shots.at(-1).end = cues.at(-1).end + tail;
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    if (i + 1 < shots.length) shots[i].end = shots[i + 1].start;
    s.duration = +(s.end - s.start).toFixed(3);
    // Push size follows shot length, same rule as the long-form film's camera
    // solver: a 0.9 s reaction takes the least, a 3 s establishing the most.
    s.amount = s.duration < 1.0 ? 0.022 : s.duration < 2.0 ? 0.030 : 0.040;
    // The wide two-shot gets a hair more so the reveal of both faces reads.
    if (s.plate === 'p1-wide') s.amount += 0.010;
  }
  return {shots, duration: shots.at(-1).end};
}
