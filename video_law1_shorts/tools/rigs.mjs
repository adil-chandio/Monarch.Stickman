/**
 * Rig definitions for the three plates, and the gap test that proves a mesh
 * actually covers its plate.
 *
 * A sparse mesh that does not fully cover the image tears: the destination
 * triangle list only writes pixels it owns, so any uncovered destination pixel
 * keeps whatever was in the buffer (black, or the previous frame). That is why
 * the warp is always run over a *full-coverage* rest mesh and only the
 * deformation is sparse.
 *
 * `auditCoverage` rasterises the rest mesh into a mask and reports the fraction
 * of the plate it covers. Anything under 0.995 is a bug, not a tolerance.
 */

import {gridMesh, assemble} from './puppet.mjs';
import {loadImage, createCanvas} from '@napi-rs/canvas';

/**
 * Skeletal weights for a point on the kid plate.
 *
 * The bands overlap so the warp blends across a joint instead of creasing at it:
 * a hard boundary at the shoulder makes a visible tear when the arm lifts.
 */
function kidWeights(x, y, W, H) {
  const fx = x / W, fy = y / H;

  // Below the hips is the chair and the desk: pinned, no deformation at all.
  if (fy > 0.80) return [['root', 1]];

  // Hard weight boundaries are what tore the collar: on one side of a line a
  // vertex follows `neck`, on the other it follows `chest`, and the crack
  // between them opens as a white seam under the jaw. Every band below is
  // therefore a *blend*, and every boundary is feathered over at least 0.03 H.
  const blend = (a, b, k) => {
    const kk = k < 0 ? 0 : k > 1 ? 1 : k;
    return [[a, 1 - kk], [b, kk]];
  };

  // head -> neck, feathered across the jaw line
  if (fy < 0.415) return [['head', 1]];
  if (fy < 0.455) return blend('head', 'neck', (fy - 0.415) / 0.040);

  // neck -> chest, feathered across the collar (this is the seam that tore)
  if (fy < 0.475) return [['neck', 1]];
  if (fy < 0.535) return blend('neck', 'chest', (fy - 0.475) / 0.060);

  // chest -> spine, feathered across the waist
  if (fy < 0.640) return [['chest', 1]];
  if (fy < 0.780) return blend('chest', 'spine', (fy - 0.640) / 0.140);

  // arms live outside the torso silhouette. They blend to the chest at the
  // shoulder and to themselves going down, and the boundary with the torso is
  // feathered horizontally so a lift does not shear the sleeve open.
  if (fy > 0.470 && fy < 0.800) {
    const shoulder = Math.min(1, Math.max(0, (fy - 0.470) / 0.06));
    if (fx < 0.415) {
      const inner = Math.min(1, Math.max(0, (0.415 - fx) / 0.045));
      const k = Math.min(1, (fy - 0.560) / 0.130);
      return [['armL', (1 - k) * inner * shoulder], ['foreArmL', k * inner * shoulder],
              ['chest', 1 - inner * shoulder]];
    }
    if (fx > 0.635) {
      const inner = Math.min(1, Math.max(0, (fx - 0.635) / 0.045));
      const k = Math.min(1, (fy - 0.560) / 0.130);
      return [['armR', (1 - k) * inner * shoulder], ['foreArmR', k * inner * shoulder],
              ['chest', 1 - inner * shoulder]];
    }
  }

  // fallback body of the torso
  return [['chest', 1]];
}

/** The boss is seated behind a desk with his hands on a resume: only he breathes. */
function bossWeights(x, y, W, H) {
  const fy = y / H;
  if (fy > 0.86) return [['root', 1]];
  const blend = (a, b, k) => {
    const kk = k < 0 ? 0 : k > 1 ? 1 : k;
    return [[a, 1 - kk], [b, kk]];
  };
  if (fy < 0.455) return [['head', 1]];
  if (fy < 0.495) return blend('head', 'neck', (fy - 0.455) / 0.040);
  if (fy < 0.520) return [['neck', 1]];
  if (fy < 0.585) return blend('neck', 'chest', (fy - 0.520) / 0.065);
  if (fy < 0.700) return [['chest', 1]];
  if (fy < 0.820) return blend('chest', 'spine', (fy - 0.700) / 0.120);
  return [['spine', 1]];
}

/** The wide plate holds both characters plus a desk: only the shallowest sway. */
function wideWeights(x, y, W, H) {
  const fx = x / W, fy = y / H;
  if (fy > 0.86) return [['root', 1]];
  // left half is the boss, right half is the kid
  if (fx < 0.44) {
    if (fy > 0.60) return [['chest', 0.6], ['spine', 0.4]];
    if (fy > 0.47) return [['neck', 0.7], ['chest', 0.3]];
    return [['head', 1]];
  }
  if (fx > 0.50) {
    if (fy > 0.62) return [['chest', 0.6], ['spine', 0.4]];
    if (fy > 0.48) return [['neck', 0.7], ['chest', 0.3]];
    return [['head', 1]];
  }
  return [['root', 1]];
}

/**
 * Build a rig for a plate.
 *
 * The mesh resolution is chosen per region: dense where the deformation is
 * (head, shoulders, arms), coarse where it is not (desk, background). This is
 * both faster and more stable than a uniform grid, which would put most of its
 * triangles on the parts of the image that never move.
 */
export function buildRig(plateKey, srcW, srcH, outW, outH) {
  const P = (a, b) => [a * srcW, b * srcH];
  const rect = (x0, y0, x1, y1) => ({x0: x0 * srcW, y0: y0 * srcH, x1: x1 * srcW, y1: y1 * srcH});

  const parts = [];
  if (plateKey === 'p3-kid') {
    // Density where deformation happens. The collar band gets its own fine
    // strip: with a coarse grid the blend between head and chest vertices
    // stretches the sleeve into a crescent, which is exactly the tear that two
    // earlier attempts showed. Triangles must be smaller than the feature.
    parts.push({mesh: gridMesh(rect(0, 0, 1, 0.30), 16, 8), weights: (x, y) => kidWeights(x, y, srcW, srcH)});
    parts.push({mesh: gridMesh(rect(0, 0.30, 1, 0.50), 20, 8), weights: (x, y) => kidWeights(x, y, srcW, srcH)});
    parts.push({mesh: gridMesh(rect(0, 0.50, 0.415, 1.0), 10, 16), weights: (x, y) => kidWeights(x, y, srcW, srcH)});
    parts.push({mesh: gridMesh(rect(0.635, 0.50, 1.0, 1.0), 10, 16), weights: (x, y) => kidWeights(x, y, srcW, srcH)});
    parts.push({mesh: gridMesh(rect(0.415, 0.50, 0.635, 1.0), 8, 16), weights: (x, y) => kidWeights(x, y, srcW, srcH)});
    parts.push({mesh: gridMesh(rect(0, 0.86, 1, 1.0), 8, 3), weights: () => [['root', 1]]});
  } else if (plateKey === 'p2-boss') {
    parts.push({mesh: gridMesh(rect(0, 0, 1, 0.52), 10, 8), weights: (x, y) => bossWeights(x, y, srcW, srcH)});
    parts.push({mesh: gridMesh(rect(0, 0.52, 1, 0.88), 8, 8), weights: (x, y) => bossWeights(x, y, srcW, srcH)});
    parts.push({mesh: gridMesh(rect(0, 0.88, 1, 1.0), 6, 3), weights: () => [['root', 1]]});
  } else {
    parts.push({mesh: gridMesh(rect(0, 0, 1, 0.50), 12, 8), weights: (x, y) => wideWeights(x, y, srcW, srcH)});
    parts.push({mesh: gridMesh(rect(0, 0.50, 0.44, 0.88), 7, 8), weights: (x, y) => wideWeights(x, y, srcW, srcH)});
    parts.push({mesh: gridMesh(rect(0.44, 0.50, 0.50, 0.88), 2, 8), weights: () => [['root', 1]]});
    parts.push({mesh: gridMesh(rect(0.50, 0.50, 1, 0.88), 7, 8), weights: (x, y) => wideWeights(x, y, srcW, srcH)});
    parts.push({mesh: gridMesh(rect(0, 0.88, 1, 1.0), 8, 3), weights: () => [['root', 1]]});
  }

  const a = assemble(parts);
  if (outW && outH) { a.W = outW; a.H = outH; }
  return a;
}

/**
 * Render the rest mesh into a coverage mask and report what fraction of the
 * frame it actually wrote. A rest pose must cover everything; if it does not,
 * the warp will leave holes when the plate is bent.
 */
export function auditCoverage(rig, outW, outH, sample = 2) {
  const {src, tris, nt} = rig;
  const mask = new Uint8Array(Math.ceil(outW / sample) * Math.ceil(outH / sample));
  const mw = Math.ceil(outW / sample);

  for (let t = 0; t < nt; t++) {
    const i0 = tris[t * 3], i1 = tris[t * 3 + 1], i2 = tris[t * 3 + 2];
    const ax = src[i0 * 2], ay = src[i0 * 2 + 1];
    const bx = src[i1 * 2], by = src[i1 * 2 + 1];
    const cx = src[i2 * 2], cy = src[i2 * 2 + 1];
    const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx) / sample));
    const maxX = Math.min(mw - 1, Math.ceil(Math.max(ax, bx, cx) / sample));
    const minY = Math.max(0, Math.floor(Math.min(ay, by, cy) / sample));
    const maxY = Math.min(mask.length / mw - 1, Math.ceil(Math.max(ay, by, cy) / sample));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x * sample, py = y * sample;
        const v0x = bx - ax, v0y = by - ay, v1x = cx - ax, v1y = cy - ay;
        const den = v0x * v1y - v1x * v0y;
        if (Math.abs(den) < 1e-9) continue;
        const ux = px - ax, uy = py - ay;
        const l1 = (ux * v1y - v1x * uy) / den;
        const l2 = (v0x * uy - ux * v0y) / den;
        if (l1 < -0.002 || l2 < -0.002 || l1 + l2 > 1.002) continue;
        mask[y * mw + x] = 1;
      }
    }
  }
  let hit = 0;
  for (let i = 0; i < mask.length; i++) hit += mask[i];
  return {coverage: hit / mask.length, gaps: mask.length - hit, mask, mw};
}
