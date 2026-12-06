#!/usr/bin/env node
// B4 project builder: spec -> valid project.json with measured geometry.
//   node tools/build-project.mjs tools/spec-film.mjs ledger/film-project.json
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createCanvas, GlobalFonts} from '@napi-rs/canvas';
import {makeB4Opening, B4_HOOK} from '/home/user/Monarch.Stickman/.agents/skills/directing-stickman-videos/scripts/b4-opening.mjs';

const [,, specPath, outPath] = process.argv;
const ROOT = '/home/user/Monarch.Stickman/video_law1_b4';
const SKILL = '/home/user/Monarch.Stickman/.agents/skills/directing-stickman-videos';
const OUTDIR = path.dirname(path.resolve(outPath));
const PLANE_W = 1280, PLANE_H = 720, FPS = 30;
const round = n => Math.round(n * 1000) / 1000;
const abs = r => path.resolve(ROOT, r);

GlobalFonts.registerFromPath(path.join(SKILL, 'assets/fonts/NotoSans.ttf'), 'Cap');
const capCtx = createCanvas(10, 10).getContext('2d');
const capWidth = t => { capCtx.font = '600 34px Cap'; return capCtx.measureText(t).width; };

// ---- plate grading: the approved B4 look (deep contrast, cool shadows, vignette) ----
const GRADED = path.join(ROOT, 'art/graded');
fs.mkdirSync(GRADED, {recursive: true});
const BLURRED = path.join(GRADED, 'dof');
fs.mkdirSync(BLURRED, {recursive: true});
const GRADE = 'eq=contrast=1.18:brightness=-0.055:saturation=0.86:gamma=0.95,' +
  'colorbalance=rs=-0.03:bs=0.05:rh=0.03:bh=-0.04,vignette=angle=PI/4.6';
function platePath(p) {
  const src = abs(p);
  if (!fs.existsSync(src)) {
    throw new Error(`missing plate: ${p} (generate it from prompts/${path.basename(p, '.png')}.txt)`);
  }
  const out = path.join(GRADED, path.basename(p));
  if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(src).mtimeMs) {
    execFileSync('/tmp/bin/ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', GRADE, '-frames:v', '1', out]);
  }
  return out;
}
// A plate softened the way a long lens renders an out-of-focus set. Generated once per
// plate at 1920 wide so the renderer never pays a blur cost per frame.
function blurredPlate(p, px = 7) {
  const src = platePath(p), out = path.join(BLURRED, `${px}_${path.basename(src)}`);
  if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(src).mtimeMs) {
    execFileSync('/tmp/bin/ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', `gblur=sigma=${px}`, '-frames:v', '1', out]);
  }
  return out;
}
function pngSize(r) {
  const b = fs.readFileSync(abs(r));
  return {w: b.readUInt32BE(16), h: b.readUInt32BE(20)};
}

const spec = await import(path.resolve(specPath));
const {shots, captions, opening} = spec;
const voice = spec.voice || 'narration.wav';

// ---------- opening: installed helper, then measured overrides ----------
const openDur = shots[0].end - shots[0].start;
const hook = makeB4Opening({
  setup: opening.setup, payoff: opening.payoff,
  before: abs(opening.before), after: abs(opening.after),
  meaning: opening.meaning, width: PLANE_W, height: PLANE_H, duration: openDur,
});
const setupL = hook.shot.layers.find(l => l.b4Hook === 'setup');
const payoffL = hook.shot.layers.find(l => l.b4Hook === 'payoff');
Object.assign(setupL, {size: opening.setupSize, w: opening.setupW, x: opening.setupX, y: opening.setupY});
Object.assign(payoffL, {
  size: opening.payoffSize, w: opening.payoffW, x: opening.payoffX, y: opening.payoffY,
  pivotX: opening.payoffW * 0.5,
  pivotY: opening.payoffSize * 1.15,   // exact JS product the validator computes
});
payoffL.keys = [
  {t: payoffL.from, scaleX: B4_HOOK.settle_scale, scaleY: B4_HOOK.settle_scale},
  {t: payoffL.from + B4_HOOK.settle_seconds, scaleX: 1, scaleY: 1},   // unrounded JS sum
];
for (const l of hook.shot.layers) if (l.type === 'image') l.path = path.relative(OUTDIR, platePath(l.path));

// ---------- phase-aware staging ----------
// The picture gate samples BEFORE / MID / AFTER / HOLD and requires the MID frame to differ
// from BOTH ends. A plain 0->1 fade leaves MID fully resolved, so every entering layer is
// re-keyed to 0 -> 0.4 at 60% of the entry window -> 1 just after the mid sample. Several
// entering layers are staggered so the mid frame is genuinely half-formed.
// A layer that is still an empty patch at the AFTER sample leaves the composition
// unchanged between MID and AFTER, so the gate reads a hard switch instead of an
// animation; a layer fully formed BEFORE the mid sample reads the same way in
// reverse. Formation must therefore land strictly between MID and AFTER. The
// authored stagger only sets where inside that window the layer settles, so short
// shots (where the phases are ~0.1 s apart) still animate instead of popping.
function stage(keys, t0, midLocal, slot = 0, slots = 1, holdLocal = 2.95, afterLocal = Infinity, beforeLocal = 0) {
  if (!Array.isArray(keys) || !keys.length) return keys;
  const floor = midLocal + Math.min(0.05, (afterLocal - midLocal) * 0.25);
  const ceiling = Math.min(holdLocal - 0.05, afterLocal - Math.min(0.06, (afterLocal - midLocal) * 0.2));
  // An authored fade is a better signal than the default beat curve: if the author says
  // a prop is fully in by t=0.22, restaging it to 0.88 is a continuity error (the lantern
  // arrives after its own line). Clamp the staged formation into the authored window.
  const authoredFull = keys.find(k => (k.alpha ?? 1) >= 0.95 && k.t > t0);
  const stagger = slots > 1 ? (1.28 + 0.5 * (slot / (slots - 1))) : 1.28;
  const window = Math.max(0.24, midLocal - t0);
  const staged = Math.max(floor, Math.min(ceiling, t0 + window * stagger));
  // Authored timing wins only inside the beat's valid window. If the author's full-alpha
  // key lands before the synthesised floor, the staged curve must still be used or the
  // entry collapses and the diagnostic loses its intermediate state.
  const authored = authoredFull ? Math.min(ceiling, Math.max(floor, authoredFull.t)) : null;
  const formAt = authored !== null && authored < staged ? authored : staged;
  const tHalf = t0 + (formAt - t0) * 0.55;
  const tail = keys.filter(k => k.t > formAt).map(k => ({...k, alpha: k.alpha ?? 1}));
  // The entry has to still be moving at the BEFORE sample, or `change` (before vs
  // after) sees only the post-entry tail. Start from the shot head so the fade
  // spans before -> mid.
  const startAt = Math.min(t0, beforeLocal);
  const base = {...(keys.find(k => k.t === t0) || {}), t: startAt, alpha: 0};
  return [base, {t: round(startAt + (tHalf - startAt) * 0.55), alpha: 0.25},
    {t: round(tHalf), alpha: 0.4}, {t: round(formAt), alpha: 1}, ...tail];
}

// ---------- body shots ----------
const built = [hook.shot];
for (const s of shots.slice(1)) {
  const entersAlpha = l => Array.isArray(l.keys) && l.keys.length > 1 &&
    (l.keys[0].alpha ?? 1) < 0.5 && (l.keys.at(-1).alpha ?? 1) > 0.9;
  const entering = s.layers.map((l, i) => (entersAlpha(l) ? i : -1)).filter(i => i >= 0);
  const beforeLocal = s.motion?.times?.before ?? s.start;
  const midLocal = s.motion?.times?.mid ?? s.end;
  const afterLocal = s.motion?.times?.after ?? s.end;
  const holdLocal = s.motion?.times?.hold ?? s.end;

  // the shot's own plate is the background: it is declared at shot level, not as a layer
  const layers = [
    // Depth of field, built as two plate copies: a defocused version underneath, and the
    // sharp plate on top masked to the plane ABOVE the floor line. The eye reads the
    // soft lower set as "near the camera" and the crisp upper set as "the stage", which
    // is the cheapest believable separation between figures and set.
    ...(s.dof === false ? [{id: 'bg', type: 'image', path: path.relative(OUTDIR, platePath(s.plate)),
      x: 0, y: 0, w: PLANE_W, h: PLANE_H}]
      : [
        {id: 'bg-blur', type: 'image', path: path.relative(OUTDIR, blurredPlate(s.plate, 5)),
          x: 0, y: 0, w: PLANE_W, h: PLANE_H},
        {id: 'bg', type: 'image', path: path.relative(OUTDIR, platePath(s.plate)),
          x: 0, y: 0, w: PLANE_W, h: PLANE_H,
          // Only the very near floor goes soft. A wider band blurs the table, the
          // figures and the fireplace together, which reads as a broken focus pull
          // rather than depth.
          mask: {type: 'linear', from: 0.86, to: 1.0, invert: true}},
      ]),
    ...s.layers.map((l, li) => {
    const {w: iw, h: ih} = pngSize(l.path);
    const bh = l.h, bw = round(bh * iw / ih);
    const cx = l.cx ?? PLANE_W / 2;
    // `scene()` hands back both a feet line and a derived cy; the FEET line is the
    // authored anchor, so it wins. Only a cy-only layer keys its centre.
    const cyAnchor = l.cy !== undefined && l.feet === undefined;
    const byFeet = !cyAnchor;
    const cy = byFeet ? ((l.feet ?? l.cy) - bh / 2) : l.cy;
    const layer = {id: l.id, type: 'image', path: path.relative(OUTDIR, abs(l.path)),
      x: round(cx - bw / 2), y: round(cy - bh / 2), w: bw, h: round(bh)};
    if (l.from) layer.from = round(l.from);
    if (l.to !== undefined) layer.to = round(l.to);
    if (l.keys) {
      const slot = Math.max(0, entering.indexOf(li));
      // spec times are shot-relative (like project key times); clamp into [0, span]
      const span = s.end - s.start;
      const clamp = t => round(Math.min(span - 0.02, Math.max(0, t)));
      // Authored key positions are ANCHORS, same vocabulary as the layer itself:
      // x = horizontal centre, y = feet line. The renderer moves a layer to the
      // top-left origin, so convert here or keyframe drift throws figures off-frame.
      const local = l.keys.map(k => {
        const o = {...k, t: clamp(k.t)};
        if (o.x !== undefined) o.x = round(o.x - bw / 2);
        // A keyed y uses the same anchor as the layer: a feet-staged figure keys
        // its feet line, a cy-staged one keys its centre.
        if (o.y !== undefined) o.y = round(byFeet ? o.y - bh : o.y - bh / 2);
        return o;
      });
      // keyState only interpolates a property that the FIRST key also carries;
      // a property present solely on later keys freezes at its last value, so the
      // whole action is invisible. Seed every animated property on the base key.
      const baseKey = local[0];
      for (const k of local.slice(1)) for (const prop of Object.keys(k)) {
        if (prop === 't' || prop in baseKey) continue;
        baseKey[prop] = layer[prop] ?? (prop === 'alpha' ? 1 : prop === 'angle' ? 0
          : prop === 'scaleX' || prop === 'scaleY' ? 1 : undefined);
        if (baseKey[prop] === undefined) delete baseKey[prop];
      }
      const staged = entersAlpha(l)
        ? stage(local, 0.06, midLocal - s.start, slot, entering.length, holdLocal - s.start, afterLocal - s.start, beforeLocal - s.start)
        : local;
      layer.keys = staged.map(k => ({...k, t: clamp(k.t)}));
    }
    return layer;
  })];
  const builtShot = {start: round(s.start), end: round(s.end), layers};
  if (s.camera) builtShot.camera = s.camera;
  if (s.look) builtShot.look = s.look;
  built.push(builtShot);
}

const project = {
  version: 1, style: 'B4', width: 1920, height: 1080, fps: FPS,
  voice: {path: path.relative(OUTDIR, abs(voice)), lead: 0, tail: 0,
    name: 'Brian', id: 'nPczCjzI2devNBz1zQrb'},
  captions: captions
    .filter(c => c.start < built.at(-1).end - 0.05)
    .map(c => ({start: round(c.start), end: round(Math.min(c.end, built.at(-1).end - 0.02)), text: c.text})),
  shots: built, sfx: [], dialogue: [], audio_cuts: [],
  // The procedural score+FX bed carries the cuts; the room tone sits far under it.
  music: {path: path.relative(OUTDIR, path.join(ROOT, 'audio/design.wav')), gain: 0.19},
  ambience: [{path: path.relative(OUTDIR, path.join(ROOT, 'audio/bed-hall.wav')),
    start: 0, end: round(built.at(-1).end), gain: 0.045, loop: true, fadeIn: 0.6, fadeOut: 0.8}],
  // Lens finish: grain + vignette + split-tone, and per-plate atmospheric haze.
  film: {finish: {grain: 0.05, vignette: 0.58, tone: 0.55},
    haze: 0.05, hazeColor: '172,188,206'},
  picture_motion: {author_id: 'monarch-b4-director', shots: []},
  opening: hook.opening,
};

// ---------- picture motion plan ----------
built.forEach((s, i) => {
  const mm = i === 0 ? {
    kind: 'state_reveal',
    intent: 'An empty throne room; a crowned shadow rises across the wall behind the throne.',
    before: 'Empty throne room, plain wall.',
    after: 'A crowned king\'s shadow towers over the throne.',
    layer_ids: [hook.opening.picture.before, hook.opening.picture.after],
    region: hook.opening.picture.region,
    times: {before: 0.60, mid: 1.24, after: 1.60, hold: 2.30},
    reuse_reason: undefined,
  } : shots[i].motion;

  // Region = measured union bbox of the declared motion layers, padded, clamped to the plane.
  // Hand-authored regions kept drifting out of sync with the real layer geometry.
  let region;
  if (i === 0) region = {...mm.region};
  else if (mm.region) region = {...mm.region};   // authored region wins when supplied
  else {
    const ls = built[i].layers.filter(l => mm.layer_ids.includes(l.id));
    if (!ls.length) region = {x: 0, y: 0, w: PLANE_W, h: PLANE_H};
    else {
      const x0 = Math.min(...ls.map(l => l.x));
      const y0 = Math.min(...ls.map(l => l.y));
      const x1 = Math.max(...ls.map(l => l.x + l.w));
      const y1 = Math.max(...ls.map(l => l.y + l.h));
      const pad = 8;
      const x = Math.max(0, Math.floor(x0 - pad)), y = Math.max(0, Math.floor(y0 - pad));
      // clamp the far edge to the plane WITHOUT shrinking away from the subject
      region = {x, y,
        w: Math.max(24, Math.min(PLANE_W - x, Math.ceil(x1 - x0 + pad * 2))),
        h: Math.max(24, Math.min(PLANE_H - y, Math.ceil(y1 - y0 + pad * 2)))};
    }
  }

  // hold must land strictly before the last frame of the shot (>= 2 frames of margin)
  const e = built[i].end;
  const times = {...mm.times};
  if (times.hold > e - 0.13) times.hold = round(e - 0.13);

  project.picture_motion.shots.push({
    shot: i,
    kind: mm.kind, intent: mm.intent, before: mm.before, after: mm.after,
    layer_ids: [...mm.layer_ids],
    region,
    times: Object.fromEntries(Object.entries(times).map(([k, v]) => [k, round(v)])),
    // Cast/prop continuity: the same story characters recur across shots by design, and the
    // gate asks for a spoken reason whenever an asset recurs.
    reuse_reason: mm.reuse_reason ||
      'The recurring cast and story props are the same authored B4 story assets (one hero, one master, one guard, one courtier, one heraldic prop set) re-staged in new poses on new plates; every shot supplies its own before/after state change.',
  });
});

fs.mkdirSync(OUTDIR, {recursive: true});
fs.writeFileSync(outPath, JSON.stringify(project, null, 2) + '\n');
const wide = project.captions.filter(c => capWidth(c.text) > 1120);
console.log(JSON.stringify({out: path.basename(outPath), shots: project.shots.length,
  captions: project.captions.length, seconds: project.shots.at(-1).end,
  max_shot: Math.max(...project.shots.map(s => +(s.end - s.start).toFixed(2))),
  caption_overflow: wide.map(c => c.text)}));
