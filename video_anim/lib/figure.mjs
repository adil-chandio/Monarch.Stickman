/**
 * figure.mjs — a stick figure built from bones, drawn from scratch every frame.
 *
 * Nothing here is a sprite. A pose is a set of joint angles in world units; the
 * renderer solves two-bone limbs against those targets (so elbows and knees bend the
 * right way and never stretch), then inks every bone as a tapering wedge, the head as
 * an ellipse with a real ink outline, and the face as strokes whose shape is a
 * function of the expression. That is why the eyes can narrow, the brow can drop and
 * the mouth can open — they are curves, not pixels.
 */

import {
  PALETTE, clamp01, lerp, solveLimb, curve, ellipse, taperWedge, inkDot, polyline, shape,
} from './draw.mjs';

const TAU = Math.PI * 2;

export const BODY = {
  spine: 118,        // pelvis -> neck base
  neck: 26,
  headR: 40,         // radius of the ink skull (drawn slightly taller than wide)
  shoulder: 62,      // half-width of the shoulder line
  hip: 28,
  upper: 74,
  fore: 68,
  thigh: 92,
  shin: 88,
  foot: 30,
};

/**
 * A pose. Angles are degrees, y grows DOWN (canvas), so a positive angle swings a
 * limb backwards. `lean` rotates the whole torso about the pelvis.
 */
export function pose(p = {}) {
  return {
    lean: 0, lift: 0, ...p,
  };
}

/** the skeleton, in world units, from a pose — deterministic, allocation-light */
export function skeleton(base, p, S = 1) {
  // Every bone length is multiplied by the figure's scale, so a pose's IK targets
  // can be given directly in stage coordinates and the figure stays the size the
  // scene asked for.
  const L = Object.fromEntries(Object.entries(BODY).map(([k, v]) => [k, v * S]));
  const rad = d => (d * Math.PI) / 180;
  const lean = rad(p.lean ?? 0);
  const cos = Math.cos(lean), sin = Math.sin(lean);
  const pelvis = [base[0], base[1] + (p.lift ?? 0)];
  // spine is rotated by lean: up is -y
  const up = (len, extra = 0) => {
    const a = -Math.PI / 2 + lean + extra;
    return [pelvis[0] + Math.cos(a) * len, pelvis[1] + Math.sin(a) * len];
  };
  const chest = up(L.spine);
  const neckBase = up(L.spine + L.neck);
  // head centre sits above the neck, pushed by its own angle
  const headA = -Math.PI / 2 + lean + rad(p.headTilt ?? 0);
  const headC = [neckBase[0] + Math.cos(headA) * (L.headR * 0.86), neckBase[1] + Math.sin(headA) * (L.headR * 0.86)];

  const sh = (side) => {
    const a = -Math.PI / 2 + lean + Math.PI / 2 * side;
    return [chest[0] + Math.cos(a) * L.shoulder, chest[1] + Math.sin(a) * L.shoulder];
  };
  const shoulderL = sh(-1), shoulderR = sh(1);
  const hipL = [pelvis[0] - L.hip, pelvis[1]];
  const hipR = [pelvis[0] + L.hip, pelvis[1]];

  // hands/feet may be given as world targets (IK) or as angles (FK)
  const limb = (root, tgt, l1, l2, bend, angle, len) => {
    if (tgt) return solveLimb(root, tgt, l1, l2, bend);
    const a = rad(angle ?? 90);
    const end = [root[0] + Math.cos(a) * len, root[1] + Math.sin(a) * len];
    return solveLimb(root, end, l1, l2, bend);
  };

  const armL = limb(shoulderL, p.handL, L.upper, L.fore, -1, p.armL, L.upper + L.fore);
  const armR = limb(shoulderR, p.handR, L.upper, L.fore, 1, p.armR, L.upper + L.fore);
  const legL = limb(hipL, p.footL, L.thigh, L.shin, -1, p.legL, L.thigh + L.shin);
  const legR = limb(hipR, p.footR, L.thigh, L.shin, 1, p.legR, L.thigh + L.shin);

  const feetL = p.toeL ?? [legL.end[0] + L.foot * 0.55, legL.end[1] + 4];
  const feetR = p.toeR ?? [legR.end[0] + L.foot * 0.55, legR.end[1] + 4];

  return {
    scale: S, L,
    pelvis, chest, neckBase, headC, headA: p.headTilt ?? 0,
    shoulderL, shoulderR, hipL, hipR,
    elbowL: armL.mid, handL: armL.end, elbowR: armR.mid, handR: armR.end,
    kneeL: legL.mid, ankleL: legL.end, kneeR: legR.mid, ankleR: legR.end,
    footL: feetL, footR: feetR,
  };
}

/** ink one bone: a wedge that is thick at the joint and narrows to the next joint */
function bone(ctx, a, b, wA, wB, alpha = 1) {
  taperWedge(ctx, a, b, wA, wB, {fill: PALETTE.ink, alpha, bow: 0});
  // a rounded joint cap so two bones meet without a visible notch
  const r = Math.min(wA, wB) * 0.52;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(b[0], b[1], r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ---------------------------------------------------------------- expressions */

/**
 * A face is a list of strokes parameterised by five numbers, so an expression is a
 * point in a 5-space rather than a different drawing:
 *   brow: -1 (raised) .. +1 (furrowed)      eye:  0 open .. 1 shut
 *   pupilX/pupilY: gaze                      mouth: -1 flat, 0 neutral, +1 open
 * Blend two of these and the face morphs; that is what a reaction is.
 */
export const EXPR = {
  neutral: {brow: 0, eye: 0.12, px: 0, py: 0, mouth: 0, width: 1},
  annoyed: {brow: 0.55, eye: 0.42, px: -0.15, py: 0.1, mouth: -0.4, width: 1.05},
  smug: {brow: 0.2, eye: 0.5, px: 0.2, py: 0.16, mouth: 0.45, width: 1.1, smirk: 1},
  wow: {brow: -0.85, eye: -0.32, px: 0, py: -0.1, mouth: 1, width: 0.9},
  dead: {brow: 0.15, eye: 0.92, px: 0, py: 0.12, mouth: -0.55, width: 0.85},
  grin: {brow: -0.35, eye: 0.34, px: 0, py: 0, mouth: 0.9, width: 1.25},
  shout: {brow: 0.85, eye: 0.24, px: 0, py: 0, mouth: 1.35, width: 1.15},
  suspicious: {brow: 0.4, eye: 0.2, px: 0.45, py: 0.06, mouth: -0.2, width: 0.95},
};

export function blendExpr(a, b, t) {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const va = a[k] ?? 0, vb = b[k] ?? 0;
    out[k] = typeof va === 'number' ? lerp(va, vb, t) : (t < 0.5 ? va : vb);
  }
  return out;
}

function drawFace(ctx, c, R, e, {facing = 1, alpha = 1, look = 0} = {}) {
  const toHead = (ux, uy) => [c[0] + ux * R + look * facing * R * 0.10, c[1] + uy * R];
  ctx.save();
  ctx.globalAlpha = alpha;

  // --- eyes: an open eye is a lens; `eye` closes it into a curve
  const eyeY = -0.10;
  const eyeDX = 0.40;
  for (const s of [-1, 1]) {
    const ec = toHead(s * eyeDX, eyeY);
    const open = clamp01(1 - (e.eye ?? 0));
    const rw = R * 0.19 * (0.75 + 0.25 * (e.width ?? 1));
    const rh = R * 0.155 * open + R * 0.012;
    if (open > 0.12) {
      // ink outline of the eye
      ellipse(ctx, ec[0], ec[1], rw, Math.max(rh, R * 0.012), {width: R * 0.055, color: PALETTE.ink, alpha, seg: 26});
      // iris
      const ir = Math.min(rw, rh) * 0.86;
      if (ir > R * 0.02) {
        inkDot(ctx, ec[0] + (e.px ?? 0) * rw * 0.55, ec[1] + (e.py ?? 0) * rh * 0.5, ir, {alpha});
      }
    } else {
      // a shut eye is a downward arc — the strongest "done with this" mark there is
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        pts.push([ec[0] - rw + 2 * rw * u, ec[1] + Math.sin(u * Math.PI) * R * 0.055]);
      }
      curve(ctx, pts, {width: R * 0.06, color: PALETTE.ink, alpha, taper: 0.3});
    }
  }

  // --- brows: angle is the whole performance
  const brow = e.brow ?? 0;
  for (const s of [-1, 1]) {
    const bx = c[0] + s * R * 0.40 * facing + look * facing * R * 0.06;
    const by = c[1] - R * 0.36 + brow * R * 0.05;
    const tilt = (0.10 + 0.30 * Math.max(0, brow)) * s * facing;
    const len = R * 0.34 * (0.9 + 0.1 * (e.width ?? 1));
    const a = [bx - len * 0.5 * Math.cos(tilt), by - len * 0.5 * Math.sin(tilt) - brow * R * 0.02];
    const b = [bx + len * 0.5 * Math.cos(tilt), by + len * 0.5 * Math.sin(tilt) + brow * R * 0.05];
    taperWedge(ctx, a, b, R * 0.075, R * 0.045, {fill: PALETTE.ink, alpha, bow: R * 0.02});
  }

  // --- nose: two strokes, never a shape
  polyline(ctx, [
    toHead(-0.10 * facing + look * facing * 0.07, 0.06),
    toHead(-0.16 * facing + look * facing * 0.07, 0.20),
    toHead(-0.04 * facing + look * facing * 0.07, 0.24),
  ], {width: R * 0.045, color: PALETTE.ink, alpha: alpha * 0.9, taper: 0.35});

  // --- mouth: openness is height, width is character
  const m = e.mouth ?? 0;
  const my = c[1] + R * 0.47;
  const mw = R * 0.30 * (e.width ?? 1);
  if (m > 0.06) {
    const h = R * 0.10 + R * 0.24 * m;
    // an open mouth is a filled lens with a tongue-line, not a black hole
    shape(ctx, [
      [c[0] - mw, my - R * 0.02],
      [c[0] - mw * 0.4, my + h * 0.55],
      [c[0] + mw * 0.4, my + h * 0.55],
      [c[0] + mw, my - R * 0.02],
      [c[0], my - h * 0.25],
    ], {fill: '#2a1512', stroke: PALETTE.ink, width: R * 0.045, alpha});
    if (m > 0.7) {  // teeth line for a shout / a grin
      polyline(ctx, [[c[0] - mw * 0.78, my + h * 0.12], [c[0] + mw * 0.78, my + h * 0.12]],
        {width: R * 0.05, color: PALETTE.paper, alpha: alpha * 0.85, taper: 0.2});
    }
  } else {
    // closed mouth: a curve whose ends tell you the mood
    const curl = m < -0.2 ? -R * 0.05 : R * 0.03 * (1 + m);
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const x = c[0] - mw + 2 * mw * u;
      const y = my + Math.sin(u * Math.PI) * R * 0.035 + (u - 0.5) ** 2 * 4 * (e.smirk ? -R * 0.06 * (u - 0.5) * 2 : 0);
      pts.push([x, y]);
    }
    curve(ctx, pts, {width: R * 0.05, color: PALETTE.ink, alpha, taper: 0.3});
    if (e.smirk) {
      // one corner pulled up: smug, and nothing else reads as smug
      polyline(ctx, [[c[0] + mw * 0.85, my + curl * 0.4], [c[0] + mw * 1.05, my - Math.abs(curl) * 1.6]],
        {width: R * 0.045, color: PALETTE.ink, alpha, taper: 0.3});
    }
  }
  ctx.restore();
}

/**
 * Draw a whole figure.
 *
 * @param {object} o
 *  - base [x,y]      pelvis position in frame pixels
 *  - scale           px per world unit
 *  - p               pose
 *  - expr            face expression object (or null for a blank back-of-head)
 *  - facing          +1 right, -1 left
 *  - alpha           overall ink opacity, for in/out
 */
export function drawFigure(ctx, o) {
  const {base, scale: s, p = pose(), expr = EXPR.neutral, facing = 1, alpha = 1} = o;
  const sk = skeleton(base, p, s);

  // squash & stretch applied as a vertical scale about the pelvis
  const sx = p.squash ? 1 / p.squash : 1;
  const sy = p.squash ?? 1;
  const X = ([x, y]) => [base[0] + (x - base[0]) * sx, base[1] + (y - base[1]) * sy];

  const J = {
    pelvis: X(sk.pelvis), chest: X(sk.chest), neck: X(sk.neckBase), head: X(sk.headC),
    shL: X(sk.shoulderL), shR: X(sk.shoulderR), hipL: X(sk.hipL), hipR: X(sk.hipR),
    elL: X(sk.elbowL), haL: X(sk.handL), elR: X(sk.elbowR), haR: X(sk.handR),
    knL: X(sk.kneeL), anL: X(sk.ankleL), knR: X(sk.kneeR), anR: X(sk.ankleR),
    ftL: X(sk.footL), ftR: X(sk.footR),
  };

  const w = (u) => u * s;   // world-unit thickness -> px

  ctx.save();
  ctx.globalAlpha = alpha;

  // far arm first (behind the torso), then torso+legs, then near arm
  const far = facing > 0 ? 'L' : 'R';
  const near = facing > 0 ? 'R' : 'L';

  // --- far arm, dimmed: depth without shading
  bone(ctx, J[`sh${far}`], J[`el${far}`], w(15), w(12), alpha * 0.62);
  bone(ctx, J[`el${far}`], J[`ha${far}`], w(12), w(9), alpha * 0.62);
  inkDot(ctx, J[`ha${far}`][0], J[`ha${far}`][1], w(9), {alpha: alpha * 0.62});

  // --- far leg
  bone(ctx, J[`hip${far}`], J[`kn${far}`], w(17), w(13), alpha * 0.6);
  bone(ctx, J[`kn${far}`], J[`an${far}`], w(13), w(9.5), alpha * 0.6);
  polyline(ctx, [J[`an${far}`], J[`ft${far}`]], {width: w(9), color: PALETTE.ink, alpha: alpha * 0.6, taper: 0.2});

  // --- torso: a single tapering stroke from pelvis to neck
  bone(ctx, J.pelvis, J.chest, w(21), w(19));
  bone(ctx, J.chest, J.neck, w(15), w(12));
  // shoulders
  polyline(ctx, [J.shL, J.chest, J.shR], {width: w(13), color: PALETTE.ink, alpha, taper: 0.22});
  // pelvis
  polyline(ctx, [J.hipL, J.pelvis, J.hipR], {width: w(12), color: PALETTE.ink, alpha, taper: 0.25});

  // --- near leg
  bone(ctx, J[`hip${near}`], J[`kn${near}`], w(17), w(13));
  bone(ctx, J[`kn${near}`], J[`an${near}`], w(13), w(9.5));
  polyline(ctx, [J[`an${near}`], J[`ft${near}`]], {width: w(9), color: PALETTE.ink, alpha, taper: 0.2});

  // --- head: an ink skull, slightly taller than it is wide
  const R = BODY.headR * s;   // (skeleton() already scaled every joint)
  const hc = J.head;
  const tilt = (sk.headA * Math.PI) / 180 + (p.headRoll ?? 0) * (Math.PI / 180);
  ctx.save();
  ctx.translate(hc[0], hc[1]);
  ctx.rotate(tilt);
  // ground: fill the skull with paper so a crossing stroke behind it does not show
  ctx.fillStyle = PALETTE.paper;
  ctx.beginPath();
  ctx.ellipse(0, 0, R * 0.93, R * 1.06, 0, 0, TAU);
  ctx.fill();
  ellipse(ctx, 0, 0, R * 0.93, R * 1.06, {width: w(9.5), color: PALETTE.ink, alpha, seg: 40, taper: 0.16});
  // hair: three locks on the far side, so the head has a front and a back
  const lockSign = facing;
  for (let i = 0; i < 3; i++) {
    const a0 = -Math.PI * (0.62 + 0.1 * i) * (lockSign > 0 ? 1 : -1);
    const p0 = [Math.cos(a0) * R * 0.86 * (lockSign > 0 ? 1 : 1), Math.sin(a0) * R * 1.0];
    const p1 = [p0[0] - lockSign * R * (0.28 + 0.1 * i), p0[1] - R * (0.30 - 0.05 * i)];
    taperWedge(ctx, p0, p1, w(11 - i * 1.5), w(1.2), {fill: PALETTE.ink, alpha, bow: -lockSign * R * 0.06});
  }
  if (expr) {
    drawFace(ctx, [0, 0], R, expr, {facing, alpha, look: p.look ?? 0});
  }
  ctx.restore();

  // --- near arm on top
  bone(ctx, J[`sh${near}`], J[`el${near}`], w(15), w(12));
  bone(ctx, J[`el${near}`], J[`ha${near}`], w(12), w(9));
  inkDot(ctx, J[`ha${near}`][0], J[`ha${near}`][1], w(9.5), {alpha});

  ctx.restore();
  return J;
}
