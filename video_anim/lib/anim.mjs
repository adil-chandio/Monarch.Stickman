/**
 * anim.mjs — time.
 *
 * Two rules, and they are the difference between animation and a slideshow:
 *
 *  1. **Nothing is ever at rest.** Every value is a continuous function of t, so no
 *     two frames are identical; even a "hold" breathes.
 *  2. **Nothing moves linearly.** Linear interpolation is the signature of a
 *     computer tween. Keys carry an ease, and poses get a little overshoot, so a
 *     gesture lands instead of arriving.
 *
 * A track is a list of keys: {t, v, e} where v may be a number or an array, and e is
 * the easing used to reach THAT key from the previous one.
 */

import {lerp, clamp01, easeInOut, easeOut, smooth, fbm} from './draw.mjs';

const EASE = {
  linear: x => x,
  inOut: easeInOut,
  out: easeOut,
  smooth,
  // a slow start that snaps at the end: good for a punch, a realisation, a stomp
  snap: x => (x < 0.72 ? 0.06 * (x / 0.72) ** 2 : 0.06 + 0.94 * easeOut((x - 0.72) / 0.28)),
  // heavy start, long settle: a head turn with weight
  heavy: x => 1 - (1 - x) ** 1.6,
  in: x => x ** 2.2,
};

export function track(keys, {ease = 'inOut', overshoot = 0} = {}) {
  return function at(t) {
    if (!keys.length) return 0;
    if (t <= keys[0].t) return keys[0].v;
    const last = keys[keys.length - 1];
    if (t >= last.t) return last.v;
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
    const a = keys[i], b = keys[i + 1];
    const span = b.t - a.t || 1e-6;
    let u = clamp01((t - a.t) / span);
    u = (EASE[b.e ?? ease] ?? EASE[ease])(u);
    const va = a.v, vb = b.v;
    if (Array.isArray(va)) {
      let out = va.map((x, k) => lerp(x, vb[k] ?? x, u));
      if (overshoot && u > 0.55 && u < 1) {
        const o = Math.sin((u - 0.55) / 0.45 * Math.PI) * overshoot;
        out = out.map((x, k) => x + (vb[k] ?? x) > x ? x - (x - vb[k]) * o * 0.35 : x);
      }
      return out;
    }
    let v = lerp(va, vb, u);
    if (overshoot && vb !== va) {
      // tiny settle past the target, then back — reads as weight, not as a spring
      const over = Math.sin(clamp01((u - 0.6) / 0.4) * Math.PI) * overshoot * (vb - va);
      v += over;
    }
    return v;
  };
}

/** blend two named pose states over time, with directional control */
export function poseTrack(keys) {
  return function at(t) {
    if (t <= keys[0].t) return keys[0].v;
    const last = keys[keys.length - 1];
    if (t >= last.t) return last.v;
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
    const a = keys[i], b = keys[i + 1];
    const span = b.t - a.t || 1e-6;
    const u = (EASE[b.e ?? 'inOut'] ?? EASE.inOut)(clamp01((t - a.t) / span));
    const out = {};
    for (const k of new Set([...Object.keys(a.v), ...Object.keys(b.v)])) {
      const va = a.v[k], vb = b.v[k];
      if (Array.isArray(va) && Array.isArray(vb)) out[k] = [lerp(va[0], vb[0], u), lerp(va[1], vb[1], u)];
      else if (typeof va === 'number' && typeof vb === 'number') out[k] = lerp(va, vb, u);
      else out[k] = u < 1 ? va : vb;
    }
    return out;
  };
}

/** a value that never stops moving: idle life, added on top of any track */
export function breathe(t, {amp = 1, speed = 1, seed = 0} = {}) {
  return (fbm(t * 1.1 * speed + seed * 9.3) - 0.5) * 2 * amp;
}

/** impulse: 0 before t0, a sharp rise, an exponential decay. For impacts and blinks */
export function impulse(t, t0, {attack = 0.06, decay = 0.34} = {}) {
  const d = t - t0;
  if (d < 0) return 0;
  if (d < attack) return d / attack;
  return Math.exp(-(d - attack) / decay);
}

/** a periodic drive (a walk cycle, a swing) that stays phase-locked to a beat */
export function cycle(t, period, {phase = 0} = {}) {
  return ((t / period + phase) % 1 + 1) % 1;
}
