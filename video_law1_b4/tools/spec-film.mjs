// B4 film spec — Law 1 (Fouquet's fall). 27 shots, every shot <= 3 s, each with a declared
// local picture motion (before/mid/after/hold). Figures are authored by FEET position on the
// plate floor plus body height, in PLANE units (1280x720) — see ground.mjs.
import fs from 'node:fs';
import {scene, H, SCALE, scaleFor, seat, throne, table, ground} from './ground.mjs';
import {cameraAt, paceCamera} from '/home/user/Monarch.Stickman/.agents/skills/directing-stickman-videos/scripts/b4-camera.mjs';

const captions = JSON.parse(fs.readFileSync('/home/user/Monarch.Stickman/video_law1_b4/ledger/captions.json', 'utf8'))
  .map(({start, end, text}) => ({start, end, text}));

export const voice = 'narration.wav';
export {captions};

export const opening = {
  setup: 'Everyone has a boss.',
  payoff: 'What if you outshine him?',
  before: 'art/open-plate-a.png',
  after: 'art/open-plate-b.png',
  meaning: 'A crowned king\'s shadow rises across the throne-room wall behind the empty throne.',
  setupSize: 44, setupW: 560, setupX: 60, setupY: 30,
  payoffSize: 58, payoffW: 560, payoffX: 60, payoffY: 112,
};

const T = (s0, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(s0 + v).toFixed(3)]));
// A figure is placed by the ANCHOR its cutout was drawn for (see ground.mjs `scene`):
// standing on the plate floor, seated on the throne seat, seen from behind, or standing
// on a drawing. Guessing one universal ground line is what put courtiers on tabletops.
const fig = (plate, id, pose, cx, height, extra = {}) => {
  const {dir, role, ...placed} = extra;
  const h = role ? scaleFor(plate, role, height) : height;
  const at = scene(plate, {dir, height: h, share: cx / 1280, pose});  // scene() strips art/ + .png
  return {id, path: `art/poses/${pose}.png`, cx, h, ...at, ...placed};
};
const prop = (id, file, cx, cy, h, extra = {}) =>
  ({id, path: `art/props/${file}.png`, cx, cy, h, ...extra});

const S = [];
const add = o => S.push(o);

// ---------------- beat 1: the warning (0 - 5.50) ----------------
{
  const plate = 'art/p-warning-wall.png';
  add({start: 2.60, end: 5.50, plate,
    layers: [
      fig(plate, 'hero', 'hero-stand', 470, 300, {dir: 'ground',
        keys: [{t: 0.10, alpha: 0}, {t: 0.60, alpha: 1}]}),
      prop('prop-warn', 'stamp', 700, 200, 90, {from: 1.45, keys: [{t: 1.45, alpha: 0}, {t: 1.95, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['hero', 'prop-warn'],
      intent: 'The courtier appears under the painted warning sign, then the seal-stamp lands beside him.',
      before: 'Bare corridor wall under the warning sign.',
      after: 'The courtier stands at the warning wall with the seal-stamp beside him.',
      reuse_reason: 'The great seal is the story motif: it stamps the warning here and later seals the records at the desk.',
      times: T(2.60, {before: 0.30, mid: 1.05, after: 2.35, hold: 2.62})}});
}

// ---------------- beat 2: the law (5.50 - 14.06) ----------------
{
  let plate = 'art/p-law-book.png';
  add({start: 5.50, end: 8.20, plate,
    layers: [fig(plate, 'hero', 'hero-step', 470, H.heroMid, {dir: 'ground',
      keys: [{t: 0.10, alpha: 0}, {t: 0.70, alpha: 1}, {t: 1.9, alpha: 1, x: 486}]})],
    motion: {kind: 'local_action', layer_ids: ['hero'],
      intent: 'The courtier walks up to the enormous open law book.',
      before: 'The open law book alone on the table.',
      after: 'The courtier has stepped up beside the book.',
      times: T(5.50, {before: 0.20, mid: 0.75, after: 1.30, hold: 2.55})}});

  plate = 'art/p-law-page.png';
  add({start: 8.20, end: 10.90, plate,
    layers: [fig(plate, 'hero', 'hero-present', 640, H.heroClose, {dir: 'on',
      keys: [{t: 0.10, alpha: 0, y: 470}, {t: 0.55, alpha: 0.45, y: 462},
             {t: 1.05, alpha: 1, y: 452}, {t: 2.2, alpha: 1, y: 444}]})],
    motion: {kind: 'local_action', layer_ids: ['hero'],
      intent: 'On the blank page the courtier rises arms-up in place, showing off the rule.',
      before: 'A blank parchment page.',
      after: 'The courtier stands arms-up on the blank page.',
      times: T(8.20, {before: 0.20, mid: 0.95, after: 1.75, hold: 2.62})}});

  plate = 'art/p-throne-side.png';
  add({start: 10.90, end: 13.10, plate,
    layers: [fig(plate, 'king', 'king-seated', 905, H.king, {dir: 'seat', role: 'king',
      keys: [{t: 0.10, alpha: 0}, {t: 0.72, alpha: 1}]})],
    motion: {kind: 'local_action', layer_ids: ['king'],
      intent: 'The master appears seated on his throne in side view.',
      before: 'An empty side view of the throne.',
      after: 'The master sits on the throne.',
      times: T(10.90, {before: 0.20, mid: 0.72, after: 1.05, hold: 2.00})}});
  add({start: 13.10, end: 14.06, plate,
    layers: [
      fig(plate, 'king', 'king-seated', 905, H.king, {dir: 'seat', role: 'king',
        keys: [{t: 0.02, alpha: 1, angle: 0}, {t: 0.9, alpha: 1, angle: -0.022}]}),
      fig(plate, 'hero', 'hero-offer', 430, H.heroMid, {dir: 'ground', role: 'hero',
        from: 0.05, keys: [{t: 0.05, alpha: 0}, {t: 0.46, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['hero'],
      intent: 'The courtier steps in and holds the document up to the master.',
      before: 'The master alone on the throne.',
      after: 'The courtier holds a document out to him.',
      times: T(13.10, {before: 0.08, mid: 0.32, after: 0.56, hold: 0.90})}});
}

// ---------------- beat 3: France 1661 (14.06 - 21.29) ----------------
{
  let plate = 'art/p-palace-dusk.png';
  add({start: 14.06, end: 16.80, plate,
    layers: [fig(plate, 'hero', 'hero-present', 600, 330, {dir: 'ground',
      keys: [{t: 0.10, alpha: 0}, {t: 0.55, alpha: 0.45}, {t: 1.05, alpha: 1}, {t: 2.3, alpha: 1, y: 616}]})],
    motion: {kind: 'local_action', layer_ids: ['hero'], region: {x: 470, y: 120, w: 300, h: 360},
      intent: 'Fouquet stands before his palace and throws both arms up to present it to the world.',
      before: 'The palace across its gardens with nobody in front of it.',
      after: 'Fouquet fills the frame, arms wide, presenting the finished palace.',
      times: T(14.06, {before: 0.25, mid: 0.95, after: 1.70, hold: 2.62})}});

  plate = 'art/p-salon.png';
  add({start: 16.80, end: 19.40, plate,
    layers: [
      fig(plate, 'hero', 'hero-offer', 420, H.heroMid, {dir: 'ground',
        keys: [{t: 0.10, alpha: 0}, {t: 0.80, alpha: 1}, {t: 1.9, alpha: 1, x: 436}]}),
      fig(plate, 'guest-a', 'courtier-whisper', 1145, H.courtier, {dir: 'ground',
        from: 0.75, keys: [{t: 0.75, alpha: 0}, {t: 1.45, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['hero', 'guest-a'],
      intent: 'Fouquet sets a document on the table; a guest leans in to whisper.',
      before: 'A lantern-lit salon with an empty table.',
      after: 'Fouquet presents while a guest leans in whispering.',
      times: T(16.80, {before: 0.25, mid: 0.95, after: 1.60, hold: 2.45})}});
  add({start: 19.40, end: 21.29, plate,
    layers: [
      fig(plate, 'guest-a', 'courtier-whisper', 320, H.courtier, {dir: 'ground',
        keys: [{t: 0.05, alpha: 1}, {t: 1.4, alpha: 1, x: 335}]}),
      fig(plate, 'guest-b', 'courtier-clasp', 1120, H.courtier, {dir: 'ground',
        from: 0.35, keys: [{t: 0.35, alpha: 0}, {t: 1.05, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['guest-a', 'guest-b'],
      intent: 'Two guests turn to each other and lean in as the whisper spreads.',
      before: 'One guest mid-whisper.',
      after: 'A second guest has joined the whispered exchange.',
      times: T(19.40, {before: 0.20, mid: 0.75, after: 1.20, hold: 1.75})}});
}

// ---------------- beat 4: the guests' verdict (21.29 - 26.35) ----------------
{
  let plate = 'art/p-palace-dusk.png';
  add({start: 21.29, end: 23.80, plate,
    layers: [
      fig(plate, 'hero', 'hero-present', 450, H.heroWide, {dir: 'ground',
        keys: [{t: 0.10, alpha: 0}, {t: 0.85, alpha: 1}, {t: 2.2, alpha: 1, y: 614}]}),
      fig(plate, 'guest-a', 'courtier-whisper', 700, H.heroWide - 30, {dir: 'ground',
        from: 0.70, keys: [{t: 0.70, alpha: 0}, {t: 1.40, alpha: 1}]}),
      fig(plate, 'guest-b', 'courtier-clasp', 900, H.heroWide - 40, {dir: 'ground',
        from: 1.30, keys: [{t: 1.30, alpha: 0}, {t: 1.95, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['hero', 'guest-a', 'guest-b'],
      intent: 'Fouquet presents the finished palace; guests gather in front of it.',
      before: 'The completed palace across its gardens.',
      after: 'Fouquet presents it with two guests gathered.',
      times: T(21.29, {before: 0.30, mid: 1.00, after: 1.70, hold: 2.35})}});

  plate = 'art/p-garden-party.png';
  add({start: 23.80, end: 26.35, plate,
    layers: [
      fig(plate, 'guest-a', 'courtier-whisper', 640, H.courtier, {dir: 'ground',
        keys: [{t: 0.05, alpha: 1}, {t: 1.5, alpha: 1, x: 655}]}),
      fig(plate, 'guest-b', 'courtier-clasp', 880, H.courtier, {dir: 'ground',
        from: 0.45, keys: [{t: 0.45, alpha: 0}, {t: 1.15, alpha: 1}]}),
      prop('prop-medal', 'medal', 1005, 250, 96, {from: 0.55,
        keys: [{t: 0.55, alpha: 0}, {t: 1.10, alpha: 1, angle: -0.5}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['guest-a', 'guest-b', 'prop-medal'],
      intent: 'At the garden party the guests lean together, then a royal medallion is held up.',
      before: 'A garden party with one whispering guest.',
      after: 'Two guests with a gold medallion raised between them.',
      times: T(23.80, {before: 0.25, mid: 0.95, after: 1.70, hold: 2.30})}});
}

// ---------------- beat 5: the smile and the envy (26.35 - 32.02) ----------------
{
  let plate = 'art/p-throne-side.png';
  add({start: 26.35, end: 28.95, plate,
    layers: [fig(plate, 'king', 'king-smile', 905, H.king, {dir: 'ground',
      keys: [{t: 0.10, alpha: 0}, {t: 0.80, alpha: 1}]})],
    motion: {kind: 'local_action', layer_ids: ['king'],
      intent: 'The master puts on a wide praising smile.',
      before: 'An empty side view of the throne.',
      after: 'The master sits with a broad false smile.',
      times: T(26.35, {before: 0.20, mid: 0.85, after: 1.45, hold: 2.40})}});

  plate = 'art/p-court-medallion.png';
  add({start: 28.95, end: 31.40, plate,
    layers: [
      fig(plate, 'king', 'king-smile', 700, H.kingClose, {dir: 'ground',
        pivotY: H.kingClose, keys: [{t: 0.05, alpha: 1},
          {t: 1.60, alpha: 1, y: 632, angle: -0.085}]}),
      prop('prop-medal', 'medal', 812, 408, 96,
        {from: 0.60, keys: [{t: 0.60, alpha: 0}, {t: 1.30, alpha: 1, x: 748, angle: -0.66}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['king', 'prop-medal'],
      intent: 'The king keeps smiling while he turns a royal medallion over in his hands.',
      before: 'A gallery of silhouetted courtiers.',
      after: 'The king smiles, holding the medallion.',
      times: T(28.95, {before: 0.20, mid: 0.80, after: 1.40, hold: 2.25})}});
  add({start: 31.40, end: 32.02, plate,
    layers: [fig(plate, 'king', 'king-press', 905, H.king, {dir: 'ground', role: 'king',
      keys: [{t: 0.05, alpha: 0}, {t: 0.26, alpha: 1}]})],
    motion: {kind: 'local_action', layer_ids: ['king'],
      intent: 'The smile drops; the king presses his hand down on the armrest.',
      before: 'The throne, side view.',
      after: 'The king presses down, jaw set.',
      times: T(31.40, {before: 0.08, mid: 0.20, after: 0.33, hold: 0.52})}});
}

// ---------------- beat 6: arrest (32.02 - 37.68) ----------------
{
  let plate = 'art/p-night-corridor.png';
  add({start: 32.02, end: 34.60, plate,
    layers: [
      fig(plate, 'hero', 'hero-step', 470, H.heroMid, {dir: 'ground',
        keys: [{t: 0.10, alpha: 0}, {t: 0.80, alpha: 1}, {t: 2.0, alpha: 1, x: 486}]}),
      fig(plate, 'guard', 'guard-advance', 960, H.guard, {dir: 'ground',
        from: 0.75, keys: [{t: 0.75, alpha: 0}, {t: 1.45, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['hero', 'guard'],
      intent: 'A guard with a halberd steps out of the dark corridor toward the courtier.',
      before: 'An empty night corridor lit by one torch.',
      after: 'The guard advances on the courtier.',
      times: T(32.02, {before: 0.25, mid: 0.95, after: 1.65, hold: 2.30})}});

  plate = 'art/p-cell.png';
  add({start: 34.60, end: 36.70, plate,
    layers: [fig(plate, 'hero', 'prisoner-kneel', 600, H.prisoner, {dir: 'ground',
      keys: [{t: 0.10, alpha: 0}, {t: 0.80, alpha: 1}]})],
    motion: {kind: 'local_action', layer_ids: ['hero'],
      intent: 'Fouquet sinks to his knees on the cell floor.',
      before: 'An empty stone cell.',
      after: 'Fouquet kneels on the floor.',
      times: T(34.60, {before: 0.20, mid: 0.75, after: 1.25, hold: 1.85})}});
  add({start: 36.70, end: 37.68, plate,
    layers: [
      fig(plate, 'hero', 'prisoner-kneel', 600, H.prisoner, {dir: 'ground',
        keys: [{t: 0.05, alpha: 1}, {t: 0.9, alpha: 1}]}),
      prop('prop-bars', 'bars', 600, 400, 440, {from: 0.05,
        keys: [{t: 0.05, alpha: 0}, {t: 0.60, alpha: 1}, {t: 0.90, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['prop-bars'],
      intent: 'Iron bars slide closed between the camera and the kneeling prisoner.',
      before: 'Fouquet kneeling in the cell.',
      after: 'The same cell, now seen through iron bars.',
      times: T(36.70, {before: 0.10, mid: 0.32, after: 0.58, hold: 0.88})}});
}

// ---------------- beat 7: the law, plainly (37.68 - 45.53) ----------------
{
  let plate = 'art/p-business-chart.png';
  add({start: 37.68, end: 40.60, plate,
    layers: [
      fig(plate, 'hero', 'hero-offer', 330, H.heroMid, {dir: 'ground',
        keys: [{t: 0.10, alpha: 0}, {t: 0.80, alpha: 1}]}),
      fig(plate, 'king', 'king-stand', 990, H.king, {dir: 'ground', from: 0.65,
        keys: [{t: 0.65, alpha: 0}, {t: 1.35, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['hero', 'king'],
      intent: 'The two figures stand either side of the chart that explains the rule.',
      before: 'A blank parchment chart on the wall.',
      after: 'Courtier left, master right, chart between them.',
      times: T(37.68, {before: 0.25, mid: 0.95, after: 1.60, hold: 2.85})}});

  plate = 'art/p-gallery-records.png';
  add({start: 40.60, end: 43.20, plate,
    layers: [
      fig(plate, 'hero', 'hero-present', 800, H.heroMid, {dir: 'ground',
        keys: [{t: 0.05, alpha: 1}, {t: 1.9, alpha: 1, y: 604}]}),
      fig(plate, 'king', 'king-stand', 470, H.king, {dir: 'ground', from: 0.20,
        keys: [{t: 0.20, alpha: 0}, {t: 0.95, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['hero', 'king'],
      intent: 'The courtier lifts both arms in credit; the master stands over the ledgers.',
      before: 'The record gallery alone.',
      after: 'Both figures claim the ledgers: master left, courtier right.',
      times: T(40.60, {before: 0.20, mid: 0.80, after: 1.40, hold: 2.55})}});

  plate = 'art/p-throne-side.png';
  add({start: 43.20, end: 45.53, plate,
    layers: [
      fig(plate, 'king', 'king-seated', 905, H.king, {dir: 'seat', role: 'king',
        keys: [{t: 0.10, alpha: 0}, {t: 0.80, alpha: 1}]}),
      prop('prop-seal', 'stamp', 1040, 400, 73, {from: 0.75,
        keys: [{t: 0.75, alpha: 0}, {t: 1.40, alpha: 1, y: 440, x: 950}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['king', 'prop-seal'],
      intent: 'The master seats himself at the desk and picks up the great seal.',
      before: 'A dim study with an open ledger.',
      after: 'The master holds the seal over the desk.',
      times: T(43.20, {before: 0.20, mid: 0.80, after: 1.40, hold: 2.25})}});
}

// ---------------- beat 8: the counsel (45.53 - 52.10) ----------------
{
  let plate = 'art/p-salon.png';
  add({start: 45.53, end: 48.20, plate,
    layers: [fig(plate, 'hero', 'hero-offer', 300, H.heroMid, {dir: 'ground',
      keys: [{t: 0.10, alpha: 0}, {t: 0.85, alpha: 1}, {t: 2.0, alpha: 1, x: 315}]})],
    motion: {kind: 'local_action', layer_ids: ['hero'],
      intent: 'In the bright hall the courtier walks forward, then offers the document with both hands.',
      before: 'An empty bright throne hall.',
      after: 'The courtier offers the document in the morning light.',
      times: T(45.53, {before: 0.25, mid: 0.90, after: 1.55, hold: 2.45})}});

  plate = 'art/p-salon.png';
  add({start: 48.20, end: 50.60, plate,
    layers: [
      fig(plate, 'hero', 'hero-step', 330, H.heroClose, {dir: 'ground',
        keys: [{t: 0.10, alpha: 0}, {t: 0.80, alpha: 1}, {t: 1.9, alpha: 1, x: 345}]}),
      fig(plate, 'guest-a', 'courtier-bow', 1010, H.courtier, {dir: 'ground', from: 0.85,
        keys: [{t: 0.85, alpha: 0}, {t: 1.50, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['hero', 'guest-a'],
      intent: 'The courtier gives the credit away; a guest bows in receiving it.',
      before: 'The salon with no one at the table.',
      after: 'The courtier hands credit while a guest bows.',
      times: T(48.20, {before: 0.25, mid: 0.95, after: 1.55, hold: 2.20})}});

  plate = 'art/p-throne-side.png';
  add({start: 50.60, end: 52.10, plate,
    layers: [fig(plate, 'king', 'king-seated', 905, H.king, {dir: 'seat', role: 'king',
      pivotY: H.king, keys: [{t: 0.05, alpha: 1},
        {t: 1.2, alpha: 1, angle: -0.075}]})],
    motion: {kind: 'local_action', layer_ids: ['king'],
      intent: 'The master sits back, satisfied; the throne holds the power.',
      before: 'A side view of the throne.',
      after: 'The master settled back into it.',
      times: T(50.60, {before: 0.08, mid: 0.40, after: 0.75, hold: 1.35})}});
}

// ---------------- beat 9: memory (52.10 - 57.29) ----------------
{
  let plate = 'art/p-garden-party.png';
  add({start: 52.10, end: 54.80, plate,
    layers: [
      // A party reads as a party: a small crowd at mixed depths, with the two gossips
      // the story actually follows standing closest and biggest.
      fig(plate, 'guest-a', 'courtier-clasp', 1015, H.courtier * 0.82, {dir: 'ground',
        keys: [{t: 0.05, alpha: 1}, {t: 2.0, alpha: 1, x: 1000}]}),
      fig(plate, 'guest-c', 'courtier-clasp', 300, H.courtier * 0.86, {dir: 'ground',
        keys: [{t: 0.05, alpha: 1}, {t: 2.0, alpha: 1, x: 312}]}),
      fig(plate, 'guest-d', 'courtier-whisper', 500, H.courtier * 0.74, {dir: 'ground',
        from: 0.12, keys: [{t: 0.12, alpha: 0.9}]}),
      fig(plate, 'guest-b', 'courtier-whisper', 640, H.courtier * 1.16, {dir: 'ground',
        from: 0.40, keys: [{t: 0.40, alpha: 0}, {t: 1.05, alpha: 1}]}),
      fig(plate, 'guest-e', 'courtier-clasp', 845, H.courtier * 0.9, {dir: 'ground',
        from: 0.55, keys: [{t: 0.55, alpha: 0}, {t: 1.15, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['guest-b', 'guest-e'],
      intent: 'The party guests turn and whisper again, remembering.',
      before: 'A garden party with one guest.',
      after: 'Two guests lean together in a whisper.',
      times: T(52.10, {before: 0.20, mid: 0.75, after: 1.25, hold: 2.45})}});

  plate = 'art/p-night-corridor.png';
  add({start: 54.80, end: 57.29, plate,
    layers: [fig(plate, 'hero', 'prisoner-kneel', 790, H.prisoner, {dir: 'ground',
      keys: [{t: 0.10, alpha: 0}, {t: 0.85, alpha: 1}]})],
    motion: {kind: 'local_action', layer_ids: ['hero'],
      intent: 'Fouquet kneels in the corner of the cell; the iron door fills the frame.',
      before: 'The studded iron cell door alone.',
      after: 'Fouquet kneels beside the closed door.',
      times: T(54.80, {before: 0.25, mid: 0.90, after: 1.50, hold: 2.45})}});
}

// ---------------- beat 10: close (57.29 - 61.04) ----------------
{
  let plate = 'art/p-salon.png';
  add({start: 57.29, end: 59.40, plate,
    layers: [
      fig(plate, 'hero', 'hero-step', 300, H.heroMid, {dir: 'ground',
        keys: [{t: 0.10, alpha: 0}, {t: 0.75, alpha: 1}]}),
      prop('prop-flame', 'flame', 900, 287, 87,
        {from: 0.90, keys: [{t: 0.90, alpha: 0, y: 301}, {t: 1.22, alpha: 0.55, y: 294}, {t: 1.58, alpha: 1, y: 287}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['hero', 'prop-flame'],
      intent: 'The courtier walks out of the hall; the flame of the law burns behind him.',
      before: 'An empty bright hall.',
      after: 'The courtier leaves with a flame burning in the frame.',
      times: T(57.29, {before: 0.25, mid: 0.85, after: 1.40, hold: 2.10})}});

  plate = 'art/p-night-corridor.png';
  add({start: 59.40, end: 61.04, plate,
    layers: [
      fig(plate, 'hero', 'hero-stand', 640, H.heroMid, {dir: 'ground',
        keys: [{t: 0.05, alpha: 1}, {t: 1.6, alpha: 1, y: 634}]}),
      // Enter with the line and be fully lit within half a second: the builder stretches
      // authored keys across the whole shot, so a long fade here lands on the last frame.
      prop('prop-lantern', 'lantern', 880, 300, 150,
        {from: 0.02, keys: [{t: 0.02, alpha: 0}, {t: 0.10, alpha: 0.6, y: 293}, {t: 0.22, alpha: 1, y: 285}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['hero', 'prop-lantern'],
      intent: 'The corridor darkens; the courtier stands still and a lantern lifts into frame.',
      before: 'One torch in a dark corridor.',
      after: 'The courtier stands with a lantern raised.',
      times: T(59.40, {before: 0.18, mid: 0.70, after: 1.15, hold: 1.58})}});
}

export const shots = [
  {start: 0, end: 2.60, layers: []},        // opening hook (built by the helper)
  ...S,
];

// ---------------------------------------------------------------- camera
// One move per cut, chosen for what the shot is FOR. Rules, in order:
//  • the opening hook is locked (the type must land on a still frame)
//  • a reveal pulls back so the world grows
//  • a dialogue/decision beat pushes in so the figure gains weight
//  • a traversal drifts laterally and settles
//  • no move repeats back-to-back, and a shot under 1.2 s gets the smallest amount,
//    because there is no time to read a big move before the cut.
// `focus` is where in the 1280x720 plane the push is anchored (normally the figure).
const MOVE_BY_INTENT = [
  [/outshine|outshin|shadow|crown|rises/i, 'push'],
  [/reveal|discovers|shows|records|chart|ledger|page|book/i, 'push'],
  [/falls|fall|collapse|banish|cell|prison/i, 'pull'],
  [/arrives|walks|returns|leaves|cross|garden|corridor/i, 'driftR'],
  [/whisper|courtier|king|decides|orders|beholds/i, 'push'],
];
const openPlate = new Set(['art/open-plate-a.png', 'art/open-plate-b.png']);
for (const [i, s] of S.entries()) {
  const len = s.end - s.start;
  const plate = s.plate.replace(/^art\//, '');
  const key = plate.replace(/\.png$/, '');
  const intent = `${s.motion?.intent ?? ''} ${s.motion?.after ?? ''}`;
  let move = 'push';
  if (openPlate.has(s.plate)) move = 'none';
  else {
    const hit = MOVE_BY_INTENT.find(([re]) => re.test(intent));
    if (hit) move = hit[1];
    // break up runs: three pushes in a row reads like a zoom fetish
    const prior = S[i - 1] && S[i - 1].camera?.move;
    const prior2 = S[i - 2] && S[i - 2].camera?.move;
    if (move === prior && prior === prior2) move = move === 'push' ? 'driftL' : 'push';
    if (i % 7 === 3) move = 'settle';
  }
  // Aim at the centre of mass of the shot's image layers, so the push happens ON the
  // subject. Falls back to the plate centre only if a shot has no placed figures.
  // Spec layers carry placement, not built geometry: cx is the horizontal anchor and
  // (feet ?? cy) the vertical one — exactly what fig()/prop() author.
  const boxes = (s.layers ?? []).filter(l => l.cx !== undefined);
  const focus = boxes.length
    ? [Math.round(boxes.reduce((a, l) => a + l.cx, 0) / boxes.length),
       Math.round(boxes.reduce((a, l) => a + ((l.feet ?? l.cy ?? 400) - (l.h ?? 240) / 2), 0) / boxes.length)]
    : [640, 350];
  // A camera move must also not be able to push a subject off frame: the tightest
  // state has to keep every figure centre inside the visible window.
  // Push size is a composition choice, not a constant: an establishing set takes a
  // bigger dolly than a tight two-shot, and a one-second cut takes the least.
  const amount = len < 1.2 ? 0.028 : len < 2.2 ? 0.046 : 0.062;
  // Camera maths that keeps the cast on screen. The renderer scales ABOUT the focus
  // and keeps the frame centred, so a figure near the plate edge drifts outward as the
  // zoom rises. Cap the zoom by the nearest edge bound, then aim between the figures.
  const SAFE = 46;                       // px of head-room kept at the frame edge
  // A drift is a lateral move, so the aim point must sit to one side of the cast;
  // otherwise the pan has no margin to travel through and collapses to zero.
  const driftShift = (move === 'driftL' || move === 'driftR') ? 150 : 0;
  const boxes2 = boxes.map(l => {
    const h = l.h ?? 240, half = (l.w ?? 100) / 2;
    return {left: l.cx - half, right: l.cx + half, top: (l.feet ?? l.cy ?? 400) - h,
      bottom: l.feet ?? l.cy ?? 400};
  });
  const aimX = (boxes.length ? boxes.reduce((a, l) => a + l.cx, 0) / boxes.length : 640)
    + (move === 'driftL' ? driftShift : move === 'driftR' ? -driftShift : 0);
  const aimY = boxes.length
    ? boxes.reduce((a, l) => a + ((l.feet ?? l.cy ?? 400) - (l.h ?? 240) / 2), 0) / boxes.length : 350;
  let zoomCap = 1.075 + amount;
  for (const b of boxes2) {
    // S = (P - f) * z + f must stay within [SAFE, 1280 - SAFE]
    if (b.right > aimX) zoomCap = Math.min(zoomCap, (1280 - SAFE - aimX) / (b.right - aimX));
    if (b.left < aimX) zoomCap = Math.min(zoomCap, (SAFE - aimX) / (b.left - aimX));
    const cy = aimY;
    if (b.bottom > cy) zoomCap = Math.min(zoomCap, (720 - SAFE - cy) / (b.bottom - cy));
    if (b.top < cy) zoomCap = Math.min(zoomCap, (SAFE - cy) / (b.top - cy));
  }
  // Verify by simulation, not by algebra: sample the actual camera path the renderer
  // will run and shrink the move until every figure stays inside the frame for the
  // WHOLE shot. Pan and zoom interact, so solving them separately gets this wrong.
  const fits = (amt) => {
    const spec2 = {move, amount: amt, ease: len < 1.2 ? 'settle' : 'film', focus: [aimX, aimY]};
    const paced = paceCamera(spec2, len);
    for (let i = 0; i <= 8; i++) {
      const c = cameraAt(paced, i / 8, 1280, 720);
      if (!c) return false;
      for (const b of boxes2) {
        for (const [px, py] of [[b.left, b.top], [b.right, b.bottom]]) {
          const sx = (px - c.fx) * c.zoom + c.fx + c.px;
          const sy = (py - c.fy) * c.zoom + c.fy + c.py;
          if (sx < SAFE - 6 || sx > 1280 - SAFE + 6 || sy < 4 || sy > 720 - 4) return false;
        }
      }
    }
    return true;
  };
  let finalAmount = Math.min(amount, Math.max(0, zoomCap - 1.075));
  while (finalAmount > 0.006 && !fits(finalAmount)) finalAmount *= 0.6;
  // A wide establishing set can carry a bigger push than a tight two-shot, and a
  // short cut needs less. Escalate from a smaller base until the frame is full, so
  // consecutive pushes do not all land on the same 4.6% and read as one zoom.
  if (move === 'push' || move === 'pull' || move === 'settle') {
    const want = (len < 1.2 ? 0.030 : len < 2.2 ? 0.044 : 0.056) * (boxes2.length <= 1 ? 1.12 : 1.0);
    let trial = finalAmount;
    while (trial < want - 1e-4) {
      const next = Math.min(want, trial * 1.18);
      if (!fits(next)) break;
      trial = next;
    }
    finalAmount = Math.min(trial, zoomCap - 1.075);
  }
  const spec = finalAmount < 0.006 ? null
    : {move, amount: +finalAmount.toFixed(4), ease: len < 1.2 ? 'settle' : 'film',
       focus: [Math.round(aimX), Math.round(aimY)]};
  s.camera = (move === 'none' || !spec) ? {move: 'none'} : spec;
}

// ---------------------------------------------------------------- colour script
// Each act gets a look, and the look follows the story rather than the plate:
// the gift and the praise are golden, the suspicion sours, the fall goes steel, and
// the closing counsel returns to neutral so the lesson reads clear-eyed.
const LOOK_BY_WINDOW = [
  [0, 5.5, 'warm'],        // hook and the warning wall
  [5.5, 14.06, 'neutral'], // the law itself
  [14.06, 21.29, 'warm'],  // the château, the salon, the guests
  [21.29, 26.35, 'warm'],  // the party and the verdict
  [26.35, 32.02, 'sour'],  // the king smiles, the envy is born
  [32.02, 37.68, 'cold'],  // arrest and cell
  [37.68, 45.53, 'neutral'],// the counsel
  [45.53, 52.10, 'warm'],  // the salon again, credit given
  [52.10, 57.29, 'warm'],  // memory: the party, then the cell
  [57.29, 61.04, 'neutral'],// close
];
for (const s of S) {
  const hit = LOOK_BY_WINDOW.find(([a, b]) => s.start >= a - 1e-6 && s.start < b);
  s.look = hit ? hit[2] : 'neutral';
}
// The last memory shot is the cell, not the party: keep the fall cold even though it
// sits inside the warm memory block.
if (S[24]) S[24].look = 'cold';
