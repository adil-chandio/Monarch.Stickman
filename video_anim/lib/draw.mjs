/**
 * draw.mjs — the only drawing toolkit this film has.
 *
 * Every mark is a vector primitive: a stroked polyline with a rounded pen, an arc,
 * a tapering wedge, a circle. No image is ever loaded — `loadImage` is not even
 * imported — so the film cannot turn into a slideshow of pictures, and every pixel
 * is a function of time.
 *
 * The look is "ink on paper": a bone-white ground, near-black ink, one accent
 * (vermillion) used sparingly. Strokes are slightly ragged, with thickness and
 * alpha tapering at both ends, so a line reads as a pen mark rather than as a
 * constant-width vector.
 */

export const PALETTE = {
  paper: '#f3efe6',
  ink: '#141210',
  soft: 'rgba(20,18,16,0.34)',
  faint: 'rgba(20,18,16,0.13)',
  accent: '#c2472f',
  accentSoft: 'rgba(194,71,47,0.30)',
};

const TAU = Math.PI * 2;

export const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;

/* ------------------------------------------------------------ ink jitter
 * v4 / on-twos: every second frame re-seeds the ink wobble by up to
 * ±0.35 px, which is what makes a hand-inked film read as ink and not as a
 * filter. Set per frame by the film; 0 on odd frames (the "held" drawings).
 */
let inkJitter = 0;
let inkFrame = 0;
export function setInkJitter(v, f = 0) { inkJitter = v; inkFrame = f; }
export function getInkJitter() { return inkJitter; }
export function getInkFrame() { return inkFrame; }
export const smooth = x => x * x * (3 - 2 * x);
export const easeOut = x => 1 - (1 - x) ** 3;
export const easeIn = x => x ** 3;
export const easeInOut = x => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
export const easeOutQuint = x => 1 - (1 - x) ** 5;

/** deterministic value noise — the film must render identically on every run */
export function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}
export function noise1(x) {
  const i = Math.floor(x), f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
}
export function fbm(x) {
  return noise1(x) * 0.62 + noise1(x * 2.13 + 17.7) * 0.38;
}

/* ------------------------------------------------------------------ geometry */

export function dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/**
 * Two-bone IK. Given a root, a target and two bone lengths, return the middle and
 * end joint. `bend` = +1/-1 picks the elbow's side, which is what stops a limb from
 * flipping through itself mid-move.
 */
export function solveLimb(root, target, l1, l2, bend = 1) {
  let dx = target[0] - root[0];
  let dy = target[1] - root[1];
  let d = Math.hypot(dx, dy);
  const maxD = (l1 + l2) * 0.999;
  if (d > maxD) {                       // clamp: never stretch a bone
    const k = maxD / d;
    dx *= k; dy *= k; d = maxD;
  }
  d = Math.max(d, Math.abs(l1 - l2) + 0.001);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = dx / d, uy = dy / d;
  const mx = root[0] + ux * a - uy * h * bend;
  const my = root[1] + uy * a + ux * h * bend;
  return {mid: [mx, my], end: [root[0] + dx, root[1] + dy]};
}

/** cubic bezier sample */
export function bez(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [
    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
  ];
}

/* -------------------------------------------------------------------- strokes */

/**
 * Cheap taper: draw the polyline as short segments whose width and alpha follow a
 * profile. A single stroke() with a round cap would give a constant-width line,
 * which is the thing that makes vector animation look like clip art.
 */
function tapered(ctx, pts, {width = 6, color = PALETTE.ink, taper = 0.28, alpha = 1, cap = 'round'} = {}) {
  if (pts.length < 2) return;
  const n = pts.length - 1;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = cap;
  ctx.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / n;
    const v = (i + 1) / n;
    // width profile: thin -> full -> thin
    const prof = (t) => {
      const inK = clamp01(t / taper);
      const outK = clamp01((1 - t) / taper);
      return 0.34 + 0.66 * Math.min(inK, outK) ** 0.65;
    };
    ctx.globalAlpha = alpha * (0.88 + 0.12 * Math.min(prof(u), prof(v)));
    ctx.lineWidth = width * prof((u + v) / 2);
    ctx.beginPath();
    ctx.moveTo(pts[i][0], pts[i][1]);
    ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
    ctx.stroke();
  }
  ctx.restore();
}

export function polyline(ctx, pts, opt) {
  tapered(ctx, pts, opt);
}

/** a stroked ellipse as a sampled polyline, so it tapers like everything else */
export function ellipse(ctx, cx, cy, rx, ry, {rot = 0, from = 0, to = TAU, seg = 34, ...opt} = {}) {
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const a = from + (to - from) * (i / seg);
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  tapered(ctx, pts, opt);
}

/** filled disc with a hand-inked edge (drawn as a circle plus a ragged rim) */
export function inkDot(ctx, x, y, r, {fill = PALETTE.ink, alpha = 1, rim = true} = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  if (rim) {
    ctx.globalAlpha = alpha * 0.5;
    ctx.strokeStyle = fill;
    ctx.lineWidth = Math.max(0.6, r * 0.18);
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * TAU;
      const rr = r * (1 + 0.05 * (hash(i * 3.7 + x * 0.11) - 0.5));
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** filled polygon: paper, ink, accent — used for planes and negative space */
export function shape(ctx, pts, {fill = null, stroke = null, width = 5, alpha = 1, close = true} = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke(); }
  ctx.restore();
}

/** smooth curve through points (Catmull-Rom -> bezier), sampled for the taper */
export function curve(ctx, pts, opt = {}) {
  if (pts.length < 2) return;
  const out = [];
  const get = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const steps = 8;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push(bez(p1,
        [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6],
        [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6],
        p2, t));
    }
  }
  out.push(pts[pts.length - 1]);
  tapered(ctx, out, opt);
}

/** tapering wedge: a limb or a hair lock that is wide at the root and sharp at the tip */
export function taperWedge(ctx, a, b, wA, wB, {fill = PALETTE.ink, alpha = 1, bow = 0} = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const mx = (a[0] + b[0]) / 2 + nx * bow, my = (a[1] + b[1]) / 2 + ny * bow;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(a[0] + nx * wA / 2, a[1] + ny * wA / 2);
  ctx.quadraticCurveTo(mx + nx * (wA + wB) / 4, my + ny * (wA + wB) / 4, b[0] + nx * wB / 2, b[1] + ny * wB / 2);
  ctx.lineTo(b[0] - nx * wB / 2, b[1] - ny * wB / 2);
  ctx.quadraticCurveTo(mx - nx * (wA + wB) / 4, my - ny * (wA + wB) / 4, a[0] - nx * wA / 2, a[1] - ny * wA / 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* ---------------------------------------------------------------------- paper */

/**
 * The ground. Built once per frame from noise so it is never static: a paper tone,
 * a vignette, and a slow grain drift. Static texture is what makes a hand-drawn
 * film look like a scan; moving grain makes it look shot.
 */
export function paperTexture(ctx, W, H, t, {density = 1} = {}) {
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, W, H);

  // warm/cool mottling: broad, low-frequency, drifts slowly
  const blobs = 9;
  for (let i = 0; i < blobs; i++) {
    const rnd = hash(i * 17.3 + 5);
    const bx = W * (0.1 + 0.8 * rnd) + Math.sin(t * 0.05 + i) * W * 0.02;
    const by = H * (0.1 + 0.8 * hash(i * 31.7 + 9)) + Math.cos(t * 0.04 + i * 1.7) * H * 0.02;
    const rad = W * (0.18 + 0.22 * hash(i * 7.1));
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
    const warm = i % 2 === 0;
    g.addColorStop(0, warm ? 'rgba(226,214,190,0.30)' : 'rgba(214,206,190,0.26)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // moving grain
  const n = Math.round(900 * density);
  for (let i = 0; i < n; i++) {
    const s = i * 1.37 + Math.floor(t * 24) * 0.61;
    const x = hash(s) * W;
    const y = hash(s + 91.3) * H;
    const a = 0.02 + 0.05 * hash(s + 13.7);
    ctx.fillStyle = hash(s + 44.1) > 0.5 ? `rgba(20,18,16,${a})` : `rgba(255,255,255,${a * 1.6})`;
    ctx.fillRect(x, y, 1.4, 1.4);
  }
  ctx.restore();
}

export function vignette(ctx, W, H, {strength = 0.30} = {}) {
  const g = ctx.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.28, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(28,22,16,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** one frame of flicker: the exposure of an old camera, not a filter */
export function flicker(ctx, W, H, t) {
  const k = fbm(t * 3.1 + 11) - 0.5;
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = k > 0 ? `rgba(255,246,230,${0.10 * k})` : `rgba(18,14,10,${0.12 * -k})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
