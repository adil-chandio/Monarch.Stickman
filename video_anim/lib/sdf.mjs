/**
 * sdf.mjs — silhouette extraction from the flesh, not from the drawing calls.
 *
 * Every limb is a capsule (a segment with a radius at each end). Take the union of
 * those capsules, sample it as a signed distance field, and run marching squares:
 * what comes out is the exact outline of the body — no seams, no bulges where two
 * shapes overlap, no doubled strokes. That outline is then filled, and the same
 * outline is inked with a wobbling brush. This is why the figure has one clean
 * silhouette instead of a pile of overlapping cut-outs.
 *
 * Field convention: negative inside the body.
 */

const EPS = 1e-6;

/** distance from p to segment ab, and the parameter t along it */
export function distSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L2 = dx * dx + dy * dy || EPS;
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = a[0] + dx * t, qy = a[1] + dy * t;
  return {d: Math.hypot(p[0] - qx, p[1] - qy), t};
}

/**
 * An element is {a:[x,y], b:[x,y], ra, rb}. A zero-length element is a disc.
 * The field is the min of (distance - radius) over all elements.
 */
export function fieldAt(elements, x, y) {
  let best = 1e9;
  for (let i = 0; i < elements.length; i++) {
    const e = elements[i];
    const {d, t} = distSeg([x, y], e.a, e.b);
    const r = e.ra + (e.rb - e.ra) * t;
    const v = d - r;
    if (v < best) best = v;
  }
  return best;
}

export function bbox(elements, pad = 4) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const e of elements) {
    const r = Math.max(e.ra, e.rb) + pad;
    x0 = Math.min(x0, e.a[0] - r, e.b[0] - r);
    y0 = Math.min(y0, e.a[1] - r, e.b[1] - r);
    x1 = Math.max(x1, e.a[0] + r, e.b[0] + r);
    y1 = Math.max(y1, e.a[1] + r, e.b[1] + r);
  }
  return {x0, y0, x1, y1};
}

/**
 * Marching squares over the field. Returns closed rings as arrays of [x,y].
 * `cell` is the sampling step in pixels: 3 is smooth at 1080p, 2 is crisp.
 */
export function contour(elements, {cell = 3, pad = 3} = {}) {
  const bb = bbox(elements, pad);
  const nx = Math.ceil((bb.x1 - bb.x0) / cell) + 1;
  const ny = Math.ceil((bb.y1 - bb.y0) / cell) + 1;
  // precompute grid lines once — shared edges between cells must produce
  // bitwise-identical crossing points or the rings can never stitch
  const xs = new Float64Array(nx), ys = new Float64Array(ny);
  for (let i = 0; i < nx; i++) xs[i] = bb.x0 + i * cell;
  for (let j = 0; j < ny; j++) ys[j] = bb.y0 + j * cell;
  const vals = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    const y = ys[j];
    for (let i = 0; i < nx; i++) {
      vals[j * nx + i] = fieldAt(elements, xs[i], y);
    }
  }
  const at = (i, j) => vals[j * nx + i];
  const segs = [];
  // the four corners of each cell, in clockwise order, with edge midpoints
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const v0 = at(i, j), v1 = at(i + 1, j), v2 = at(i + 1, j + 1), v3 = at(i, j + 1);
      let k = 0;
      if (v0 < 0) k |= 1;
      if (v1 < 0) k |= 2;
      if (v2 < 0) k |= 4;
      if (v3 < 0) k |= 8;
      if (k === 0 || k === 15) continue;
      const x0 = xs[i], y0 = ys[j], x1 = xs[i + 1], y1 = ys[j + 1];
      // interpolate a crossing on each edge
      const ip = (va, vb, pa, pb) => {
        const u = va / (va - vb || EPS);
        return [pa[0] + (pb[0] - pa[0]) * u, pa[1] + (pb[1] - pa[1]) * u];
      };
      const T = () => ip(v0, v1, [x0, y0], [x1, y0]);
      const R = () => ip(v1, v2, [x1, y0], [x1, y1]);
      const B = () => ip(v3, v2, [x0, y1], [x1, y1]);
      const L = () => ip(v0, v3, [x0, y0], [x0, y1]);
      const push = (a, b) => segs.push([a, b]);
      // asymptotic decider: resolve ambiguous saddles (cases 5 and 10) by the
      // cell-center value so diagonally adjacent cells always agree — this is
      // what prevents spurious disconnected loops in the level set
      if (k === 5 || k === 10) {
        const cxm = (x0 + x1) / 2, cym = (y0 + y1) / 2;
        const center = fieldAt(elements, cxm, cym);
        if (k === 5) {
          if (center < 0) { push(L(), T()); push(R(), B()); } else { push(T(), R()); push(B(), L()); }
        } else {
          if (center < 0) { push(T(), R()); push(B(), L()); } else { push(L(), T()); push(R(), B()); }
        }
        continue;
      }
      switch (k) {
        case 1: case 14: push(L(), T()); break;
        case 2: case 13: push(T(), R()); break;
        case 3: case 12: push(L(), R()); break;
        case 4: case 11: push(R(), B()); break;
        case 6: case 9: push(T(), B()); break;
        case 7: case 8: push(L(), B()); break;
      }
    }
  }
  return stitch(segs, cell * 1.6);
}

/** join independent segments into rings by matching endpoints */
function stitch(segs, tol) {
  const ekey = (p) => `${p[0]},${p[1]}`;   // exact: adjacent marching-squares cells
                                           // compute bitwise-identical crossings
  const nkey = (p) => `${Math.round(p[0] / 0.9)},${Math.round(p[1] / 0.9)}`;
  const exact = new Map(), near = new Map();
  for (let i = 0; i < segs.length; i++) {
    for (const p of [segs[i][0], segs[i][1]]) {
      const ek = ekey(p), nk = nkey(p);
      if (!exact.has(ek)) exact.set(ek, []);
      exact.get(ek).push(i);
      if (!near.has(nk)) near.set(nk, []);
      near.get(nk).push(i);
    }
  }
  const used = new Uint8Array(segs.length);
  const rings = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const ring = [segs[i][0], segs[i][1]];
    let guard = 0;
    while (guard++ < 100000) {
      const tail = ring[ring.length - 1];
      let cands = exact.get(ekey(tail));
      let tol2 = 0;
      if (!cands || !cands.some(c => !used[c])) { cands = near.get(nkey(tail)) || []; tol2 = 0.9; }
      if (!cands) break;
      let next = -1;
      for (const c of cands) {
        if (used[c]) continue;
        const [p, q] = segs[c];
        if (Math.hypot(p[0] - tail[0], p[1] - tail[1]) <= tol2 + 1e-9) next = c;
        else if (Math.hypot(q[0] - tail[0], q[1] - tail[1]) <= tol2 + 1e-9) next = c;
        if (next >= 0) break;
      }
      if (next < 0) break;
      used[next] = 1;
      const [p, q] = segs[next];
      ring.push(Math.hypot(p[0] - tail[0], p[1] - tail[1]) <= tol2 + 1e-9 ? q : p);
    }
    if (ring.length > 6) rings.push(ring);
  }
  return rings;
}

/** Chaikin corner cutting: turns the staircase out of marching squares into a curve */
export function smoothRing(ring, iters = 2, closed = true) {
  let pts = ring;
  for (let k = 0; k < iters; k++) {
    const out = [];
    const n = pts.length;
    const lim = closed ? n : n - 1;
    if (!closed) out.push(pts[0]);
    for (let i = 0; i < lim; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!closed) out.push(pts[n - 1]);
    pts = out;
  }
  return pts;
}

/** total signed area: negative rings are holes (counter-clockwise in screen space) */
export function ringArea(ring) {
  let a = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** trace an arbitrary Path2D-style polygon into a ctx path */
export function ringPath(ctx, rings, smooth = true) {
  ctx.beginPath();
  for (const raw of rings) {
    let r = smooth ? smoothRing(raw, 1) : raw;
    if (r.length < 3) continue;
    // union fill, not holes: marching squares emits rings in arbitrary winding;
    // mixed windings cancel under nonzero clip and print wall through the body
    if (ringArea(r) < 0) r = [...r].reverse();
    ctx.moveTo(r[0][0], r[0][1]);
    for (let i = 1; i < r.length; i++) ctx.lineTo(r[i][0], r[i][1]);
    ctx.closePath();
  }
}
