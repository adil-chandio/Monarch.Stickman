// Ground lines and staging anchors for the film, in DESIGN-PLANE units (1280x720).
//
// Every number here was measured off the graded plate with tools/plate-grid.mjs — the
// labelled plane-unit grid over the art. Authoring these in 1080-units silently pushes
// figures off the frame, and guessing a floor line puts them on top of furniture.
//
//   ground  — where a standing figure's feet rest on the plate's floor
//   seat    — throne/chair seat plane: a seated figure's hips land here
//   table   — the near edge of a table/desk the shot is framed around
//
// `scene()` maps a shot's staging anchor to the feet line the figure is drawn on.
const G = {
  'p-warning-wall':     {ground: 706},
  'p-law-book':         {ground: 392},   // standing ON the open book page
  'p-law-page':         {ground: 470},   // floating on the blank page
  // Measured: armrests 372, seat cushion 425-462, dais floor 592, seat centre x 905.
  'p-throne-side':      {ground: 592, throne: {center: 905, seat: 430, floor: 592, left: 636, right: 1181}},
  'p-palace-dusk':      {ground: 620},
  'p-garden-party':     {ground: 690},
  'p-salon':            {ground: 585, table: {near: 500, y: 505}},
  'p-court-medallion':  {ground: 640},
  'p-night-corridor':   {ground: 640},
  'p-cell':             {ground: 566},
  'p-business-chart':   {ground: 585},
  'p-gallery-records':  {ground: 604},
};

// Specs write plates as `art/p-salon.png`; the map is keyed by the bare plate id.
const bare = id => String(id).replace(/^art\//, '').replace(/\.png$/, '');
const known = id => bare(id) in G;
export const plateInfo = id => G[bare(id)] ?? null;
export const ground = id => G[bare(id)]?.ground ?? 620;
export const seat = id => G[bare(id)]?.throne?.seat;
export const throne = id => G[bare(id)]?.throne ?? null;
export const table = id => G[bare(id)]?.table ?? null;

// Body heights in plane units, per PLATE — the plates were painted at very different
// camera distances, so one global height makes the same man a giant in the salon and
// a doll in the throne room. p-throne-side is a near-full-room view: its throne alone
// is ~660 units tall, so a figure beside it has to be ~600 to read as an adult.
export const H = {
  heroMid: 250, heroWide: 190, heroClose: 268,
  king: 275, kingClose: 290,
  guard: 285,
  courtier: 235,
  prisoner: 225,
};
// Per-plate overrides: {hero, king, guard, courtier, prisoner}
// p-throne-side is the one plate whose furniture is monumental (a 660-unit throne), so
// figures there are scaled to it: a 340-tall king puts his hips ON the 430 seat cushion
// while his feet still rest on the 592 dais floor, which is what reads as "seated".
export const SCALE = {
  'p-throne-side': {king: 340, hero: 320, courtier: 280},
  'p-gallery-records': {king: 330, hero: 300},
  'p-court-medallion': {king: 380},
};
export const scaleFor = (plate, role, fallback) =>
  SCALE[String(plate).replace(/^art\//, '').replace(/\.png$/, '')]?.[role] ?? fallback;

// ---------------------------------------------------------------------------
// Stage a figure by the ANCHOR that matches the direction it was drawn in.
//
//   'ground'  — standing/sitting on the floor, faces the camera (both feet planted).
//   'seat'    — seated on the throne: hips on the seat plane, facing camera.
//   'backs'   — seen from BEHIND (the cutout's back is toward the camera): planted on
//               its own ground line, not on the plate's.
//   'behind'  — standing on the far side of a table, so the tabletop occludes the feet.
//   'on'      — the plate is a drawing (a page, a chart) and the figure walks on it.
//
// Returns {feet, cy} ready for build-project: prefer `feet`, fall back to `cy`.
// Fraction of a seated cutout's height at which its hips sit (measured per pose).
const SEAT_HIP = {'king-seated': 0.507};

export function scene(plate, opts = {}) {
  const {dir = 'ground', height = H.heroMid, share = opts.share ?? 1} = opts;
  const info = plateInfo(plate);
  const inset = info?.table?.near ? 18 : 6;
  if (!known(plate)) throw new Error(`no staging map for ${plate}; measure it with tools/plate-grid.mjs`);
  switch (dir) {
    case 'seat': {
      // A seated cutout cannot be placed by its feet: its legs disappear under the
      // robe and the feet sit at the bottom of the cell, so a feet anchor reads as
      // "standing in front of the throne". Place it by its HIP line instead, and
      // measure where that falls inside the cutout (king-seated: belt at 50.7%).
      const th = info.throne;
      if (!th) throw new Error(`${plate} has no throne seat in its staging map`);
      const hip = SEAT_HIP[opts.pose] ?? 0.507;
      const cy = th.seat - height * (hip - 0.5);
      return {cy, dir, cx: th.center, seat: th.seat, hip};
    }
    case 'backs': {
      // A back-facing cutout is drawn on its own floor line near the bottom of its
      // cell. Placing it on the plate's ground line lifts it into mid-air.
      return {feet: 700, dir, cy: 700 - height / 2};
    }
    case 'behind': {
      // Tabletop occlusion: hips just above the near edge, top above the far edge.
      const near = info.table?.near ?? 500, far = info.table?.y ?? near - 60;
      const feet = near + height * 0.14;
      return {feet, dir, cy: Math.min(feet, far + height * 0.55) - height / 2, tableY: near};
    }
    case 'on': {
      return {feet: info.ground - inset * share, dir, inset};
    }
    default:
      return {feet: info.ground - inset, dir, inset};
  }
}
