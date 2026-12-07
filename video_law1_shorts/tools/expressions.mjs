/**
 * Expression compositor.
 *
 * The reference does not lip-sync. What it does — measured on the source at
 * 2.5/3.5/4.5/5.5/11.5 s — is swap the character's *expression* while the body
 * and background stay perfectly still. Eyes go from closed to wide to
 * half-lidded, and the mouth changes with them. That single trick, on a held
 * plate, is the whole reason the reference reads as animated rather than as a
 * slideshow, and it is free: it costs one image and a mask.
 *
 * This module takes a 2x3 expression sheet on a flat background and turns it
 * into per-expression RGBA head sprites that can be stamped over a body plate.
 *
 * Why not just cut rectangles? Because the head silhouette has to composite
 * over the neck/shoulders of the base plate. So each cell is keyed on the flat
 * grey background with a tolerance, feathered at the edge, and the fill colour
 * is un-premultiplied so the sprite has a clean alpha channel.
 */

import {createCanvas, loadImage} from '@napi-rs/canvas';
import {writeFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';

/**
 * Key a flat background out of a canvas and return an RGBA buffer.
 *
 * The sheet is rendered on a mid-grey (128,128,128) field. A hard `distance <
 * tol` key leaves a grey halo on the outline, so the alpha ramp is soft over
 * [tol, tol*2] and the colour is re-extended (un-premultiplied) at partial
 * alpha to stop the halo from turning into a white fringe over dark plates.
 */
function keyBackground(ctx, {bg = [128, 128, 128], tol = 26, feather = 34} = {}) {
  const {width: w, height: h} = ctx.canvas;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const [br, bg_, bb] = bg;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    // Euclidean distance in RGB is enough here: the field is flat and the
    // artwork never uses the same grey as a fill.
    const dist = Math.sqrt((r - br) ** 2 + (g - bg_) ** 2 + (b - bb) ** 2);
    let a;
    if (dist <= tol) a = 0;
    else if (dist >= tol + feather) a = 255;
    else a = Math.round(((dist - tol) / feather) * 255);
    if (a < 255 && a > 0) {
      // un-premultiply so the sprite does not carry background into its edges
      const k = 255 / a;
      d[i] = Math.min(255, Math.round(r * k));
      d[i + 1] = Math.min(255, Math.round(g * k));
      d[i + 2] = Math.min(255, Math.round(b * k));
    }
    d[i + 3] = a;
  }
  return img;
}

/**
 * Tight crop to the alpha bounding box, with padding, so each sprite has the
 * same origin convention.
 */
function autoCrop(img, pad = 6) {
  const {width: w, height: h, data: d} = img;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0) return {x: 0, y: 0, w, h};
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  return {x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1};
}

/**
 * @param {string} sheetPath  2 rows x 3 cols expression sheet
 * @param {string[]} names    row-major names, 6 entries
 * @param {string} outDir
 * @returns {Promise<Record<string, string>>} name -> png path
 */
/**
 * Remove the sprite's own red collar.
 *
 * The expression cells include a red polo collar that does not exist on the
 * body plate (the plate's t-shirt has a plain U-neck). Compositing the sprite
 * therefore paints a second collar on top of the first, which reads as a
 * crescent crack under the jaw — the artefact that survived three attempts at
 * fixing it with rig weights and mesh density, because it was never a rig bug.
 *
 * Red is easy to isolate: it is the only saturated red in the sprite. Everything
 * below the chin that is red is dropped to alpha 0, with a 1 px feather so the
 * jaw line does not get chewed.
 */
function dropCollar(img, {chinFrac = 0.55, cutFrac = 0.80} = {}) {
  const {width: w, height: h, data: d} = img;
  const chin = Math.round(h * chinFrac);
  for (let y = chin; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] === 0) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const red = r > 70 && r > g * 1.45 && r > b * 1.45;
      if (red) {
        d[i + 3] = 0;
      }
    }
  }
  // Hard cut at the neck. Everything below the cut is dropped outright: the
  // plate already draws the collar, and any sprite pixels that sit near it
  // produce a ghost outline because the sprite's anti-aliased edge is a
  // different colour from the plate's line art.
  const cut = Math.round(h * cutFrac);
  for (let y = cut; y < h; y++) {
    for (let x = 0; x < w; x++) d[(y * w + x) * 4 + 3] = 0;
  }

  // feather: any pixel whose 4-neighbourhood is mostly transparent goes too,
  // so the boundary does not leave a 1 px red arc
  for (let y = chin; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] === 0) continue;
      let clear = 0;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + ox, ny = y + oy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) { clear++; continue; }
        if (d[(ny * w + nx) * 4 + 3] === 0) clear++;
      }
      if (clear >= 3) d[i + 3] = 0;
    }
  }
  return img;
}

export async function extractExpressions(sheetPath, names, outDir, opts = {}) {
  mkdirSync(outDir, {recursive: true});
  const img = await loadImage(sheetPath);
  const cols = opts.cols ?? 3, rows = opts.rows ?? 2;
  const cw = Math.floor(img.width / cols);
  const ch = Math.floor(img.height / rows);

  const out = {};
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const name = names[r * cols + c];
      const canvas = createCanvas(cw, ch);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, c * cw, r * ch, cw, ch, 0, 0, cw, ch);
      const keyed = opts.noCollar
        ? keyBackground(ctx)
        : dropCollar(keyBackground(ctx), {chinFrac: opts.chinFrac, cutFrac: opts.cutFrac});
      const box = autoCrop(keyed);

      const sprite = createCanvas(box.w, box.h);
      const sctx = sprite.getContext('2d');
      const tmp = createCanvas(cw, ch);
      tmp.getContext('2d').putImageData(keyed, 0, 0);
      sctx.drawImage(tmp, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);

      const p = join(outDir, `${name}.png`);
      writeFileSync(p, sprite.toBuffer('image/png'));
      out[name] = p;
    }
  }
  return out;
}

export const EXPRESSION_NAMES = ['neutral', 'proud', 'confident', 'surprised', 'skeptical', 'smug'];

/** Boss sheet order: flat, skeptical, surprised, unimpressed, broken, resigned */
export const BOSS_EXPRESSION_NAMES = ['flat', 'skeptical', 'surprised', 'unimpressed', 'broken', 'resigned'];

/**
 * Which expression each story beat uses. Kept here next to the sprite
 * extraction so the two cannot drift apart.
 */
export const BEAT_EXPRESSION = {
  l1: 'skeptical',
  l2: 'proud',
  l3: 'skeptical',
  l4: 'confident',
  l5: 'surprised',
  l6: 'smug',
  l7: 'smug',
};

/** Boss beats: he starts flat, doubts, breaks, and gives up. */
export const BOSS_BEAT_EXPRESSION = {
  l1: 'flat',
  l3: 'skeptical',
  l5: 'broken',
};
