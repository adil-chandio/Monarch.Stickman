// B4 film spec — Law 1 (Fouquet's fall). 27 shots, every shot <= 3 s, each with a declared
// local picture motion (before/mid/after/hold). Figures are authored by FEET position on the
// plate floor plus body height, in PLANE units (1280x720) — see ground.mjs.
import fs from 'node:fs';
import {scene, H, SCALE, scaleFor, seat, throne, table, ground} from './ground.mjs';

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
      fig(plate, 'hero', 'hero-offer', 300, H.heroMid, {dir: 'ground',
        keys: [{t: 0.10, alpha: 0}, {t: 0.80, alpha: 1}, {t: 1.9, alpha: 1, x: 315}]}),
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
      fig(plate, 'hero', 'hero-step', 300, H.heroMid, {dir: 'ground',
        keys: [{t: 0.10, alpha: 0}, {t: 0.80, alpha: 1}, {t: 1.9, alpha: 1, x: 315}]}),
      fig(plate, 'guest-a', 'courtier-bow', 1140, H.courtier, {dir: 'ground', from: 0.85,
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
      fig(plate, 'guest-a', 'courtier-whisper', 640, H.courtier, {dir: 'ground',
        keys: [{t: 0.05, alpha: 1}, {t: 1.7, alpha: 1, x: 655}]}),
      fig(plate, 'guest-b', 'courtier-clasp', 880, H.courtier, {dir: 'ground',
        from: 0.40, keys: [{t: 0.40, alpha: 0}, {t: 1.05, alpha: 1}]}),
    ],
    motion: {kind: 'local_action', layer_ids: ['guest-a', 'guest-b'],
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
      prop('prop-lantern', 'lantern', 990, 287, 100,
        {from: 0.35, keys: [{t: 0.35, alpha: 0}, {t: 0.70, alpha: 0.55, y: 283}, {t: 1.05, alpha: 1, y: 277}]}),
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
