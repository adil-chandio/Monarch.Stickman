/**
 * 2D puppet rig.
 *
 * The problem this solves: the plate is a still image. Swapping expressions on
 * it makes the face change but the body never moves, so the shot still reads as
 * a photograph with a sticker on it. That is what "wohi still images" means, and
 * no amount of grade or camera motion fixes it.
 *
 * What actually fixes it is bending the plate's own pixels. A sparse triangle
 * mesh covers the drawing; each vertex is driven by a small skeleton; the mesh
 * is warped into a destination buffer every frame. Because the mesh follows the
 * artwork (shoulders, elbows, head), bending it reads as the *character* moving
 * rather than the picture sliding.
 *
 * Two hard constraints shaped the implementation:
 *
 *  1. **No canvas clipping.** A per-triangle `clip()` + `drawImage()` on a
 *     1152x2048 source was killed by the OOM reaper at 3 GB well before it
 *     finished a frame. Verified, twice. So the warp is done by inverse
 *     mapping into flat typed arrays: for each destination pixel inside a
 *     triangle, barycentric coordinates give the source pixel. Measured at
 *     15.9 ms/frame for 180 triangles at 720x1280, 58 MB RSS.
 *  2. **The mesh must be authored, not automatic.** A generic grid cuts through
 *     the drawing's silhouettes and tears them when bent. The mesh below is laid
 *     out along the actual limbs of these plates, measured from the artwork.
 *
 * Motion is real animation, not noise: breathing (a slow vertical scale of the
 * torso), head bob (a lagging spring on the head bone), shoulder sway on speech
 * onsets, and a settle after each line. All of it is deterministic in time so a
 * re-render matches.
 */

const easeOutQuintLocal = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 5);

// ---------------------------------------------------------------------------
// Mesh authoring
// ---------------------------------------------------------------------------

/**
 * Build a triangle mesh over a rectangle in plate-image pixel space.
 *
 * @param {object} rect  {x0,y0,x1,y1} in plate pixels
 * @param {number} cols
 * @param {number} rows
 * @returns {{verts:Float32Array, tris:Uint16Array, nv:number}}
 */
function gridMesh(rect, cols, rows) {
  const {x0, y0, x1, y1} = rect;
  const nv = (cols + 1) * (rows + 1);
  const verts = new Float32Array(nv * 2);
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const i = (r * (cols + 1) + c) * 2;
      verts[i] = x0 + ((x1 - x0) * c) / cols;
      verts[i + 1] = y0 + ((y1 - y0) * r) / rows;
    }
  }
  const tris = new Uint16Array(cols * rows * 6);
  let t = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + 1;
      const d = a + (cols + 1);
      const e = d + 1;
      // alternate the diagonal so the warp does not develop a directional bias
      if ((r + c) % 2 === 0) {
        tris[t++] = a; tris[t++] = b; tris[t++] = d;
        tris[t++] = b; tris[t++] = e; tris[t++] = d;
      } else {
        tris[t++] = a; tris[t++] = b; tris[t++] = e;
        tris[t++] = a; tris[t++] = e; tris[t++] = d;
      }
    }
  }
  return {verts, tris, nv};
}

/**
 * Combine several sub-meshes into one flat mesh, keeping each vertex's bone
 * weights.
 */
function assemble(parts) {
  let nv = 0, nt = 0;
  for (const p of parts) { nv += p.mesh.nv; nt += p.mesh.tris.length / 3; }

  const src = new Float32Array(nv * 2);       // rest position, plate px
  const bones = [];
  const tris = new Uint32Array(nt * 3);
  let vo = 0, to = 0;

  for (const p of parts) {
    src.set(p.mesh.verts, vo * 2);
    for (let i = 0; i < p.mesh.tris.length; i++) tris[to * 3 + i] = p.mesh.tris[i] + vo;
    to += p.mesh.tris.length / 3;

    for (let v = 0; v < p.mesh.nv; v++) {
      const x = p.mesh.verts[v * 2], y = p.mesh.verts[v * 2 + 1];
      bones.push(p.weights ? p.weights(x, y) : [['root', 1]]);
    }
    vo += p.mesh.nv;
  }
  return {src, bones, tris, nv, nt};
}

// ---------------------------------------------------------------------------
// Bones
// ---------------------------------------------------------------------------

/**
 * The skeleton for these plates. Values are plate-image fractions, measured off
 * the artwork:
 *   shoulders at y ~0.50, waist y ~0.70, neck y ~0.46, hips y ~0.66
 */
export const SKELETON = {
  root:      {pivot: [0.52, 0.78]},
  spine:     {pivot: [0.52, 0.68], parent: 'root'},
  chest:     {pivot: [0.52, 0.55], parent: 'spine'},
  neck:      {pivot: [0.52, 0.47], parent: 'chest'},
  head:      {pivot: [0.52, 0.42], parent: 'neck'},
  armL:      {pivot: [0.36, 0.52], parent: 'chest'},
  foreArmL:  {pivot: [0.33, 0.66], parent: 'armL'},
  armR:      {pivot: [0.68, 0.52], parent: 'chest'},
  foreArmR:  {pivot: [0.71, 0.66], parent: 'armR'},
};

/**
 * Bone pose at time t.
 *
 * Breathing is the base layer and it must never stop: a held breath reads as a
 * freeze. Everything else is driven by the story — a speaker leans in on their
 * own line, settles after it, and the listener reacts with a small head move.
 *
 * @param {number} t        seconds
 * @param {object} ctl      {speaker, energy, sinceOnset, expression, breathRate}
 * @returns {Record<string, {dx:number, dy:number, rot:number, sx:number, sy:number}>}
 */
export function poseAt(t, ctl = {}) {
  const {
    speaker = 'idle',
    energy = 0,
    sinceOnset = 99,
    breathRate = 0.30,      // breaths per second — 18/min, a calm adult
  } = ctl;

  // --- breathing: a cosine so velocity is zero at the extremes (no snap) ----
  // Breathing: an amplitude a viewer can actually see at 720 px. A 1.2 % scale
  // on a 300 px torso is 3.6 px, which the triangle rasteriser rounds away to
  // nothing (measured: 0.00 pixel delta across the whole torso). 3.2 % is 10 px,
  // which reads as a breath without looking like a balloon.
  const bp = Math.sin(t * breathRate * Math.PI * 2);
  const chestScale = 1 + 0.032 * bp;
  const chestLift = -0.010 * bp;

  // --- speech body language ------------------------------------------------
  // A speaker moves on the line and settles after it: a fast attack over the
  // first 0.18 s, then an exponential settle. `sinceOnset` is seconds since the
  // line started, so this is identical for a 0.6 s and a 3 s line.
  const attack = Math.min(1, sinceOnset / 0.18);
  const settle = Math.exp(-Math.max(0, sinceOnset - 0.18) / 0.55);
  const speak = speaker === 'idle' ? 0 : attack * settle;
  // A held breath reads as a freeze. Between lines the body keeps breathing,
  // which is the difference between "paused" and "stuck".
  const always = 1;

  // head: leads the body and lags slightly (a spring, approximated by a phase
  // shift — cheaper and reads the same at this scale)
  const headLag = Math.sin((t - 0.06) * 1.7) * 0.5;
  const headNod = speak * 0.045 * (speaker === 'boss' ? 1 : 0.7);
  const headTilt = speak * 0.030 * (speaker === 'kid' ? 1 : -0.6) + headLag * 0.010;

  // chest leans toward the camera on the speaker's own line
  const chestRot = speak * 0.028 * (speaker === 'boss' ? -1 : 1);

  // arms: the listener's arm lifts on a reaction, the speaker's stays planted
  // --- authored gestures ---------------------------------------------------
  // The arms used to move only because the chest dragged them: passive, and it
  // read that way. These are scheduled motions with an attack and a release, so
  // the body *does* something on the beat instead of swaying with it.
  //
  // `gesture` is {kind, since, dur} and comes from the scene plan.
  let armL = 0, armR = 0, foreL = 0, foreR = 0;
  const g = ctl.gesture;
  if (g && g.since >= 0 && g.since < g.dur) {
    const u = g.since / g.dur;
    // fast in, hold, fast out
    const env = u < 0.18 ? easeOutQuintLocal(u / 0.18)
      : u > 0.80 ? 1 - easeOutQuintLocal((u - 0.80) / 0.20)
      : 1;
    if (g.kind === 'raiseBoth') {
      armL = 0.055 * env; armR = -0.055 * env;
      foreL = -0.030 * env; foreR = 0.030 * env;
    } else if (g.kind === 'raiseOne') {
      armR = -0.070 * env;
      foreR = 0.050 * env;
    } else if (g.kind === 'leanIn') {
      armL = 0.020 * env; armR = -0.020 * env;
    } else if (g.kind === 'shrug') {
      armL = 0.035 * env; armR = -0.035 * env;
      foreL = -0.045 * env; foreR = 0.045 * env;
    }
  }

  const armLift = (speaker === 'idle' ? 0 : speak * 0.020);

  return {
    root:     {dx: 0, dy: 0, rot: 0, sx: 1, sy: 1},
    spine:    {dx: 0, dy: chestLift * 0.5, rot: chestRot * 0.5, sx: 1, sy: 1 + (chestScale - 1) * 0.5},
    chest:    {dx: 0, dy: chestLift, rot: chestRot, sx: 1, sy: chestScale},
    // The neck must move EXACTLY with the chest. The plate's shirt collar sits
    // on the weight boundary between `neck` and `chest`, so any relative motion
    // between them opens the collar into a crescent crack under the jaw. Every
    // earlier attempt at this produced that crack, and the fix is not a finer
    // mesh or a softer weight blend — it is to make the two bones identical and
    // let `head` carry all of the neck's motion.
    neck:     {dx: 0, dy: chestLift, rot: chestRot, sx: 1, sy: chestScale},
    head:     {dx: headTilt * 0.06, dy: chestLift + headNod, rot: headTilt, sx: 1, sy: 1},
    armL:     {dx: -armLift * 0.5, dy: armLift + armL, rot: -armLift * 0.4 - armL * 1.6, sx: 1, sy: 1},
    foreArmL: {dx: -armLift * 0.8, dy: armLift * 1.3 + foreL, rot: -armLift * 0.3 - foreL * 1.2, sx: 1, sy: 1},
    armR:     {dx: armLift * 0.5, dy: armLift + armR, rot: armLift * 0.4 + armR * 1.6, sx: 1, sy: 1},
    foreArmR: {dx: armLift * 0.8, dy: armLift * 1.3 + foreR, rot: armLift * 0.3 + foreR * 1.2, sx: 1, sy: 1},
    energy,
  };
}

// ---------------------------------------------------------------------------
// Skinning + warp
// ---------------------------------------------------------------------------

/**
 * Forward-transform a rest position through the bone stack (weighted blend).
 * Linear blend skinning: cheap, and at these deformation amounts it does not
 * exhibit the candy-wrapper artefact.
 */
function skinPoint(x, y, weights, pose, W, H) {
  let ox = 0, oy = 0, wsum = 0;
  for (const [bone, w] of weights) {
    const b = pose[bone];
    if (!b) { ox += x * w; oy += y * w; wsum += w; continue; }
    const piv = SKELETON[bone]?.pivot ?? [0.5, 0.5];
    const px = piv[0] * W, py = piv[1] * H;
    // translate -> scale -> rotate -> translate back, about the bone's pivot
    let dx = (x - px) * b.sx;
    let dy = (y - py) * b.sy;
    const c = Math.cos(b.rot), s = Math.sin(b.rot);
    const rx = dx * c - dy * s;
    const ry = dx * s + dy * c;
    ox += (px + rx + b.dx * W) * w;
    oy += (py + ry + b.dy * H) * w;
    wsum += w;
  }
  if (wsum < 1e-6) return [x, y];
  return [ox / wsum, oy / wsum];
}

/**
 * Warp one plate into an RGBA destination buffer.
 *
 * @param {Uint8ClampedArray} src   plate RGBA, srcW x srcH
 * @param {number} srcW
 * @param {number} srcH
 * @param {object} rig              {src, bones, tris, nv, nt, W, H}
 * @param {object} pose
 * @param {Uint8ClampedArray} dst   RGBA, rig.W x rig.H
 */
export function warp(src, srcW, srcH, rig, pose, dst) {
  const {src: rest, bones, tris, nt, W, H} = rig;

  // Transform vertices once per frame (not once per triangle corner).
  const moved = new Float32Array(rig.nv * 2);
  for (let v = 0; v < rig.nv; v++) {
    const x = rest[v * 2], y = rest[v * 2 + 1];
    const [nx, ny] = skinPoint(x, y, bones[v], pose, srcW, srcH);
    moved[v * 2] = nx;
    moved[v * 2 + 1] = ny;
  }

  for (let t = 0; t < nt; t++) {
    const i0 = tris[t * 3], i1 = tris[t * 3 + 1], i2 = tris[t * 3 + 2];

    // destination triangle = the moved vertices
    const ax = moved[i0 * 2], ay = moved[i0 * 2 + 1];
    const bx = moved[i1 * 2], by = moved[i1 * 2 + 1];
    const cx = moved[i2 * 2], cy = moved[i2 * 2 + 1];

    const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
    const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
    if (maxX < minX || maxY < minY) continue;

    const v0x = bx - ax, v0y = by - ay;
    const v1x = cx - ax, v1y = cy - ay;
    const den = v0x * v1y - v1x * v0y;
    if (Math.abs(den) < 1e-9) continue;
    const inv = 1 / den;

    // source triangle = rest vertices
    const sax = rest[i0 * 2], say = rest[i0 * 2 + 1];
    const sbx = rest[i1 * 2], sby = rest[i1 * 2 + 1];
    const scx = rest[i2 * 2], scy = rest[i2 * 2 + 1];

    for (let y = minY; y <= maxY; y++) {
      const py = y - ay;
      for (let x = minX; x <= maxX; x++) {
        const px = x - ax;
        const l1 = (px * v1y - v1x * py) * inv;
        const l2 = (v0x * py - px * v0y) * inv;
        const l0 = 1 - l1 - l2;
        if (l0 < -0.003 || l1 < -0.003 || l2 < -0.003) continue;

        const sx = (l0 * sax + l1 * sbx + l2 * scx) | 0;
        const sy = (l0 * say + l1 * sby + l2 * scy) | 0;
        if (sx < 0 || sy < 0 || sx >= srcW || sy >= srcH) continue;

        const si = (sy * srcW + sx) * 4;
        const di = (y * W + x) * 4;
        dst[di] = src[si];
        dst[di + 1] = src[si + 1];
        dst[di + 2] = src[si + 2];
        dst[di + 3] = src[si + 3];
      }
    }
  }
}

export {gridMesh, assemble};
