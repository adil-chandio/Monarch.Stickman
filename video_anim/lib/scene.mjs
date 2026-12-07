/**
 * scene.mjs — the set, drawn every frame.
 *
 * There is one set: a horizon line, a wall with a door in it, and a figure who wants
 * that door open. The door is not a picture of a door — it is a hinge, an angle and a
 * trapezoid, so it can be swung, slammed and stopped, and its perspective is computed
 * from the angle rather than swapped between drawings.
 *
 * The interesting part is the door's perspective: as the leaf turns, its width scales
 * by cos(angle) and its free edge rises toward a vanishing point, which is what makes
 * a flat line drawing read as a door opening *into* the room rather than as a sliding
 * rectangle.
 */

import {
  PALETTE, clamp01, lerp, smooth, easeOut, polyline, curve, ellipse, shape, inkDot,
  taperWedge, hash, fbm,
} from './draw.mjs';

// Stage layout, in world units of the 1080x1920 frame. The door is authored from the
// figure outward: a figure 520 tall needs a doorway ~820 tall or it reads as a mouse
// next to a wall, so GROUND, the door and the figure's scale are one decision.
export const GROUND_Y = 1500;   // lower on the frame leaves room for the head and the light
// A 2 m door next to a 1.7 m person is a 1.18 : 1 ratio. The figure's head-to-heel is
// 520 world units, so the doorway is 640 — not 830, which read as a garage door.
export const DOOR = {
  hingeX: 825,          // hinge on the right; the free edge swings toward the viewer
  freeX: 355,           // 470 wide, 990 tall: a 1.18 : 1 door : person ratio
  topY: 510,
  bottomY: GROUND_Y,
  vpY: 430,             // vanishing point the leaf's free edge tips toward as it opens
};
export const FIG_SCALE = 1.35;   // kept for compat; the film drives scale from the frame

/** the horizon: drawn as a stroke that tapers at both ends, so it reads as a pen line */
/** the room: a wall plane above the horizon and a floor plane below it */
export function drawRoom(ctx, t, {progress = 1, W = 720, H = 1280} = {}) {
  const p = clamp01(progress);
  if (p <= 0) return;
  ctx.save();
  // wall: slightly cooler and darker than the paper, so the door reads as a hole in it
  const wall = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  wall.addColorStop(0, 'rgba(28,24,20,0.055)');
  wall.addColorStop(1, 'rgba(28,24,20,0.012)');
  ctx.globalAlpha = p;
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, GROUND_Y);
  // floor: warmer and a touch darker, with a soft falloff away from the horizon
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, H);
  floor.addColorStop(0, 'rgba(60,48,34,0.10)');
  floor.addColorStop(0.35, 'rgba(60,48,34,0.045)');
  floor.addColorStop(1, 'rgba(60,48,34,0.02)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, W, Math.max(0, H - GROUND_Y));

  // --- the left wall: a corner a third of the way across, darker, so the room has
  // a far side instead of being a backdrop
  const cx = 214;
  const side = ctx.createLinearGradient(0, 0, cx, 0);
  side.addColorStop(0, 'rgba(30,24,18,0.16)');
  side.addColorStop(1, 'rgba(30,24,18,0.045)');
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, cx, GROUND_Y);
  polyline(ctx, [[cx, 0], [cx, GROUND_Y]], {width: 3, color: PALETTE.ink, alpha: 0.20 * p, taper: 0.1});

  // --- floorboards: converge on the horizon so the floor is a surface, not a fade
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, GROUND_Y, W, Math.max(0, H - GROUND_Y));
  ctx.clip();
  const vpx = 604, vpy = GROUND_Y - 6;
  for (let i = -3; i <= 4; i++) {
    polyline(ctx, [[vpx + i * 22, vpy], [vpx + i * 300, H + 40]],
      {width: 2.0, color: PALETTE.ink, alpha: (0.055 + 0.03 * hash(i * 3.1)) * p, taper: 0.14});
  }
  // one cross-board, just below the horizon, so the floor has a near edge
  polyline(ctx, [[-20, GROUND_Y + 96], [W + 20, GROUND_Y + 100]],
    {width: 2.2, color: PALETTE.ink, alpha: 0.07 * p, taper: 0.1});
  // the wall meets the floor: a band of contact shadow, which is what makes the
  // horizon read as a corner rather than a drawn line
  const band = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 90);
  band.addColorStop(0, 'rgba(36,28,20,0.20)');
  band.addColorStop(1, 'rgba(36,28,20,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, GROUND_Y, W, 90);
  ctx.restore();
  ctx.restore();
}

/** the light in the room, once the door is open: a warm bloom the figure stands against */
export function drawLight(ctx, t, openAmt) {
  const o = clamp01(openAmt);
  if (o <= 0.02) return;
  const {hingeX, freeX, topY, bottomY} = DOOR;
  const cx = (freeX + hingeX) / 2, cy = (topY + bottomY) / 2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(cx, cy, 20, cx, cy, 620);
  g.addColorStop(0, `rgba(255,246,222,${0.42 * o ** 1.4})`);
  g.addColorStop(0.45, `rgba(255,240,208,${0.16 * o ** 1.6})`);
  g.addColorStop(1, 'rgba(255,238,200,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 620, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** the doorway casing: a real frame around the opening, drawn stroke by stroke */
export function drawCasing(ctx, t, {draw = 1} = {}) {
  const d = clamp01(draw);
  if (d <= 0) return;
  const {hingeX, freeX, topY, bottomY} = DOOR;
  const W_ = 30;                     // casing width
  const pt = (u) => clamp01((d - u) / 0.3);
  // lintel: one horizontal band above the opening
  if (pt(0) > 0) {
    const l = lerp(freeX - W_, hingeX + W_, pt(0));
    shape(ctx, [
      [freeX - W_, topY - W_], [l, topY - W_],
      [l, topY], [freeX - W_, topY],
    ], {fill: 'rgba(20,18,16,0.10)', stroke: PALETTE.ink, width: 3, alpha: 1});
  }
  // jambs: each is a full-height band that inks downward in one pass, so it never
  // reads as a curtain hanging in mid-air
  for (const [x, u] of [[freeX - W_, 0.22], [hingeX, 0.34]]) {
    const k = pt(u);
    if (k <= 0) continue;
    shape(ctx, [[x, topY], [x + W_, topY], [x + W_, lerp(topY, bottomY, k)], [x, lerp(topY, bottomY, k)]],
      {fill: 'rgba(20,18,16,0.075)', stroke: PALETTE.ink, width: 2.6, alpha: 1});
  }
}

export function drawGround(ctx, t, {progress = 1, W = 720} = {}) {
  const p = clamp01(progress);
  const x0 = W * 0.05, x1 = W * 0.95;
  const pts = [];
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    if (u > p) break;
    const x = lerp(x0, x1, u);
    // the line is never perfectly straight: a 1.2 px wobble reads as hand-drawn
    const y = GROUND_Y + Math.sin(u * 7.1 + 0.7) * 1.6 + (hash(i * 3.3) - 0.5) * 1.4;
    pts.push([x, y]);
  }
  if (pts.length > 1) polyline(ctx, pts, {width: 5, color: PALETTE.ink, alpha: 0.92, taper: 0.10});

  // the wall/floor joint: a second, lighter line just above the horizon, so the
  // room has a baseboard instead of a floating floor plane
  const baseP = clamp01((p - 0.35) / 0.5);
  if (baseP > 0) {
    polyline(ctx, [[x0, GROUND_Y - 22], [lerp(x0, x1, baseP), GROUND_Y - 22]],
      {width: 2.4, color: PALETTE.ink, alpha: 0.22, taper: 0.2});
  }

  // a few hatch marks on the floor, part of the same drawing
  for (let i = 0; i < 7; i++) {
    const x = 80 + i * 92 + hash(i * 7.7) * 20;
    const a = 0.10 + 0.10 * hash(i * 2.1);
    const len = 12 + hash(i * 5.3) * 26;
    const open = clamp01((p - i / 9) * 4);
    if (open <= 0) continue;
    polyline(ctx, [[x, GROUND_Y + 16], [x + len * open, GROUND_Y + 16 + 4 * open]],
      {width: 2.6, color: PALETTE.ink, alpha: a, taper: 0.3});
  }
}

/**
 * The wall and the doorway. `draw` 0..1 is how much of it has been drawn; `open`
 * 0..1 is the door's swing (0 shut, 1 wide).
 */
export function drawDoorway(ctx, t, {draw = 1, open = 0, W = 720} = {}) {
  const d = clamp01(draw);
  const o = clamp01(open);
  const {hingeX, freeX, topY, bottomY, vpY} = DOOR;

  // --- the frame: three strokes, drawn in order, top first
  const frameP = [clamp01(d / 0.34), clamp01((d - 0.2) / 0.4), clamp01((d - 0.4) / 0.4), clamp01((d - 0.55) / 0.45)];
  if (frameP[0] > 0) {
    polyline(ctx, [[lerp(hingeX, freeX, 1 - frameP[0]), topY], [freeX, topY]],
      {width: 6, color: PALETTE.ink, alpha: 0.9, taper: 0.2});
  }
  if (frameP[1] > 0) {
    polyline(ctx, [[freeX, topY], [freeX, lerp(topY, bottomY, frameP[1])]],
      {width: 6, color: PALETTE.ink, alpha: 0.9, taper: 0.14});
  }
  if (frameP[2] > 0) {
    polyline(ctx, [[hingeX, topY], [hingeX, lerp(topY, bottomY, frameP[2])]],
      {width: 6, color: PALETTE.ink, alpha: 0.9, taper: 0.14});
  }
  if (frameP[3] > 0) {
    polyline(ctx, [[lerp(freeX, hingeX, 1 - frameP[3]), bottomY], [hingeX, bottomY]],
      {width: 5, color: PALETTE.ink, alpha: 0.8, taper: 0.2});
  }

  // --- light behind the door: present only when it is open, and it spills first
  if (o > 0.02) {
    ctx.save();
    const g = ctx.createLinearGradient(freeX - 60, 0, hingeX + 10, 0);
    g.addColorStop(0, 'rgba(243,239,230,0)');
    g.addColorStop(0.35, `rgba(255,250,236,${0.85 * o})`);
    g.addColorStop(0.7, `rgba(255,252,242,${0.97 * o})`);
    g.addColorStop(1, 'rgba(255,253,246,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(freeX, topY + 8);
    ctx.lineTo(hingeX, topY + 8);
    ctx.lineTo(hingeX, bottomY);
    ctx.lineTo(freeX, bottomY);
    ctx.closePath();
    ctx.fill();

    // the spill on the floor: warm white light falling out of the doorway. Kept
    // white on purpose — the accent red appears exactly once in the film, on the
    // last stroke, and a second red object would spend that accent for nothing.
    const reach = 210 * o;
    const spill = ctx.createLinearGradient(0, bottomY, 0, bottomY + reach);
    spill.addColorStop(0, `rgba(255,249,232,${0.55 * o})`);
    spill.addColorStop(0.55, `rgba(255,246,224,${0.26 * o})`);
    spill.addColorStop(1, 'rgba(255,244,220,0)');
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.moveTo(freeX + 4, bottomY);
    ctx.lineTo(hingeX + 4, bottomY);
    ctx.lineTo(hingeX + 120 * o, bottomY + reach);
    ctx.lineTo(freeX - 120 * o, bottomY + reach * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // --- the threshold: a dark slot under the shut door that fills with light as it opens
  ctx.save();
  ctx.fillStyle = `rgba(20,16,12,${0.5 * (1 - o)})`;
  ctx.fillRect(freeX, bottomY - 5, hingeX - freeX, 7);
  ctx.restore();

  // --- the leaf: hinged at hingeX, its free edge rotating toward the viewer
  const leafW = hingeX - freeX;
  const c = Math.cos((o * Math.PI) / 2);
  const freeEdgeX = hingeX - leafW * c;
  // as it opens the leaf's far edge lifts toward the vanishing point
  const liftTop = (vpY - topY) * (1 - c);
  const liftBot = (vpY - bottomY) * (1 - c) * 0.35;
  const leafTop = topY + liftTop * 0.5;
  const leafBot = bottomY + liftBot * 0.5;

  // inside face: paper, so the leaf reads as a solid object in front of the light
  shape(ctx, [
    [hingeX, topY], [freeEdgeX, leafTop], [freeEdgeX, leafBot], [hingeX, bottomY],
  ], {fill: 'rgba(243,239,230,0.97)', stroke: PALETTE.ink, width: 5.5, alpha: 0.96});

  // one inset panel: enough to say "door" without turning it into a diagram
  if (c > 0.3) {
    const q = (u, v) => [lerp(hingeX, freeEdgeX, u), lerp(lerp(topY, bottomY, v), lerp(leafTop, leafBot, v), 1 - c)];
    const ax = 0.20, bx = 0.80, ay = 0.13, by = 0.88;
    polyline(ctx, [q(ax, ay), q(bx, ay), q(bx, by), q(ax, by), q(ax, ay)],
      {width: 2, color: PALETTE.ink, alpha: 0.22 * c, taper: 0.12});
  }

  // handle: on the leaf's free side, a bit below halfway — measured from the FLOOR,
  // not the lintel, or the hand ends up next to the figure's own ear.
  const hx = lerp(hingeX, freeEdgeX, 0.86);
  const hy = lerp(topY, bottomY, 0.655);
  inkDot(ctx, hx, hy, 8.5 * (0.4 + 0.6 * c), {fill: PALETTE.ink, alpha: 0.85});
  return {freeEdgeX, leafTop, leafBot, handle: [hx, hy], c};
}

/** dust: motes that only exist while the door is moving, then fall out of the air */
export function drawDust(ctx, t, {amount = 0, origin = [560, 900], spread = 200} = {}) {
  if (amount <= 0.01) return;
  const n = 22;
  for (let i = 0; i < n; i++) {
    const life = 1.6 + hash(i * 3.1) * 1.4;
    const age = (t * 1.0 + hash(i * 9.7)) % 1;
    const a = amount * (1 - age) ** 1.6 * (0.25 + 0.5 * hash(i * 5.5));
    if (a <= 0.01) continue;
    const dir = (hash(i * 1.9) - 0.5) * 2;
    const x = origin[0] + dir * spread * 0.5 + Math.sin(t * 1.3 + i) * 12;
    const y = origin[1] - age * (60 + hash(i * 7.3) * 120) - fbm(t * 0.7 + i) * 18;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(x, y, 1.2 + 1.8 * hash(i * 4.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** impact: radiating short strokes + a hard ring, alive for a fraction of a second */
export function drawImpact(ctx, t, t0, {origin = [520, 880], power = 1} = {}) {
  const d = t - t0;
  if (d < 0 || d > 0.42) return;
  const k = 1 - d / 0.42;
  const e = easeOut(clamp01(d / 0.42));
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + hash(i) * 0.2;
    const r0 = 22 + e * 60;
    const r1 = r0 + (18 + 26 * hash(i * 2.3)) * k * power;
    ctx.globalAlpha = 0.55 * k;
    ctx.lineWidth = 2.4 + 3 * k;
    ctx.beginPath();
    ctx.moveTo(origin[0] + Math.cos(ang) * r0, origin[1] + Math.sin(ang) * r0 * 0.8);
    ctx.lineTo(origin[0] + Math.cos(ang) * r1, origin[1] + Math.sin(ang) * r1 * 0.8);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.5 * k;
  ctx.lineWidth = 3 * k;
  ctx.beginPath();
  ctx.ellipse(origin[0], origin[1], 26 + e * 74, (26 + e * 74) * 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** the shadow under a character: a squashed ink wash that follows the feet */
export function drawShadow(ctx, x, y, rx, {alpha = 0.10} = {}) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(20,18,16,${alpha})`);
  g.addColorStop(0.7, `rgba(20,18,16,${alpha * 0.45})`);
  g.addColorStop(1, 'rgba(20,18,16,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, rx * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** a hand-lettered accent underline: one bold stroke that draws itself */
export function drawAccent(ctx, t, t0, {x = 300, y = 1120, width = 220, dur = 0.5} = {}) {
  const p = clamp01((t - t0) / dur);
  if (p <= 0) return;
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n * p; i++) {
    const u = i / n;
    const y0 = y + Math.sin(u * 3.0) * 3.2;
    pts.push([x + width * u, y0]);
  }
  if (pts.length > 1) polyline(ctx, pts, {width: 9, color: PALETTE.accent, alpha: 0.9, taper: 0.18});
}
