#!/usr/bin/env python3
"""cut-faces.py — turn the boss expression sheet into head-only sprites.

Why this exists: the boss sheet (`art/plates/v3/boss-faces/*.png`) was keyed off its
grey field, but each cell still carries the suit collar and shoulders. Measured on
`flat.png` (453x384): navy suit pixels run from row ~310 to 373 — 0.81…0.97 of the
cell. Composited onto the headless body plate that block lands on the plate's own
collar and reads as a dark blob across the neck.

The suit is removed rather than cropped, because a straight crop row differs per
cell (`surprised`'s shoulders sit 70 px lower than `resigned`'s) and cropping would
make the head breathe between expressions:

  * threshold the suit colour (navy / black, blue >= red) and flood-fill it from the
    bottom edge, so the collar+shoulders go but a dark eyebrow or glasses stay;
  * feather the cut edge by 2 px so the jawline blends into the plate's collar
    instead of leaving a hard seam;
  * keep the full cell canvas, so the six sprites share one registration and one
    anchor and the face never jitters on a swap.

Output: `art/plates/v3/boss-heads/*.png` — the renderer prefers these.
"""
import json
import os

import numpy as np
from PIL import Image, ImageFilter

from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "art", "plates", "v3", "boss-faces")
DST = os.path.join(ROOT, "art", "plates", "v3", "boss-heads")
NAMES = ["flat", "skeptical", "surprised", "unimpressed", "broken", "resigned"]
# Skin of the close-up body plate, measured inside its own neck stub:
#   art/plates/v2/p2-boss-body.png, window x 0.42-0.56 y 0.50-0.58 -> (215, 171, 147)
# The expression cells are keyed from a lighter drawing (mean 231, 191, 162), so
# without this the head sits on the neck as a paler cut-out.
TONE = (215, 171, 147)


def skin_px(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    m = (r > 165) & (g > 115) & (b > 90) & (r > g + 20) & (g > b + 6)
    m &= np.asarray(im.convert("RGBA"))[:, :, 3] > 200
    return a[m]


def tone_match(im, target):
    """per-channel gain so the sprite's skin lands on the plate's skin"""
    px = skin_px(im)
    if len(px) < 500:
        return im
    mean = px.mean(0)
    gain = np.clip(np.array(target, dtype=np.float32) / np.maximum(mean, 1), 0.75, 1.25)
    a = np.asarray(im).astype(np.float32)
    a[:, :, :3] = np.clip(a[:, :, :3] * gain, 0, 255)
    return Image.fromarray(a.astype(np.uint8))


def suit_top(a):
    """top row of the clothing block that hangs off the bottom of the cell"""
    h, w, _ = a.shape
    r, g, b, al = a[:, :, 0], a[:, :, 1], a[:, :, 2], a[:, :, 3]
    suit = ((r < 95) & (g < 100) & (b < 135) & (b >= r + 6) & (al > 30)).astype(np.uint8)
    lab, n = ndimage.label(suit)
    best = None
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(ys) < 150:
            continue
        if ys.mean() < h * 0.72:          # eyebrows / glasses sit high, clothing low
            continue
        if best is None or len(ys) > best[0]:
            best = (len(ys), int(ys.min()))
    return best[1] if best else None


def strip_suit(im):
    a = np.asarray(im.convert("RGBA")).astype(np.int16)
    h, w, _ = a.shape
    r, g, b, al = a[:, :, 0], a[:, :, 1], a[:, :, 2], a[:, :, 3]
    suit = ((r < 90) & (g < 95) & (b < 130) & (b >= r - 6) & (al > 30)).astype(np.uint8)
    # only the block that touches the bottom of the cell is clothing
    lab, n = ndimage.label(suit)
    keep = np.zeros_like(suit)
    for i in range(1, n + 1):
        ys, _ = np.nonzero(lab == i)
        if ys.max() >= h - 3 and len(ys) > 200:
            keep[lab == i] = 1
    if keep.sum() == 0:
        return im, 0
    # soften the edge: 2 px of outward blur on the mask, then subtract
    m = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))
    m = np.asarray(m).astype(np.int16)
    a[:, :, 3] = np.clip(a[:, :, 3] - m, 0, 255)
    ys, _ = np.nonzero(keep)
    return Image.fromarray(a.astype(np.uint8)), int(ys.min())


def main():
    os.makedirs(DST, exist_ok=True)
    cells, cuts = {}, {}
    for n in NAMES:
        im = Image.open(os.path.join(SRC, n + ".png")).convert("RGBA")
        a = np.asarray(im).astype(np.int16)
        top = suit_top(a)
        cells[n] = im
        cuts[n] = im.height if top is None else max(8, top - 2)
        print(f"{n:12s} cell {im.width}x{im.height}  clothing starts {top}")
    # one canvas for all six: crop each at its own clothing row, then pad the rest
    # with transparency, so all sprites are the same size and share one anchor
    H = max(cuts.values())
    sprites = {}
    for n in NAMES:
        im = cells[n]
        out = Image.new("RGBA", (im.width, H), (0, 0, 0, 0))
        out.paste(im.crop((0, 0, im.width, cuts[n])), (0, 0))
        a = np.asarray(out).copy()
        # Even cut at the clothing row, the cells' collar *tips* survive: the white
        # shirt V and the navy lapel corners flank the neck and, on the plate, they
        # read as two dark triangles hanging off the jaw. Below the jaw the only ink
        # that belongs to a head is skin, so keep skin (dilated a few px) and drop
        # the rest, with a soft edge so the neck melts into the collar.
        rgb0 = a[:, :, :3].astype(np.int16)
        r0, g0, b0 = rgb0[:, :, 0], rgb0[:, :, 1], rgb0[:, :, 2]
        skin0 = (r0 > 150) & (g0 > 100) & (b0 > 80) & (r0 > g0 + 15) & (g0 > b0 + 3)
        rows = np.nonzero(skin0.any(1))[0]
        jaw = int(rows.max() * 0.86) if len(rows) else cuts[n]
        keep = skin0.copy()
        keep[:jaw] = True
        keep = ndimage.binary_dilation(keep, iterations=5)
        soft = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.8))
        al3 = (a[:, :, 3].astype(np.float32) * (np.asarray(soft).astype(np.float32) / 255.0))
        # The cell's own neck outline leaves a few dark strokes on the chin once the
        # jumper is cut. Below the jaw, anything near-black is leftover ink, not head.
        dark = (a[:, :, 0].astype(np.int16) + a[:, :, 1] + a[:, :, 2]) < 330
        below = np.zeros_like(dark)
        below[int(jaw * 1.02):] = True
        a[:, :, 3] = np.where(dark & below, 0, al3).astype(np.uint8)
        # The cells were keyed off a *grey* field, so the halo their soft edge
        # carries is white-grey — drawn on the plate it reads as a light rim around
        # the hair. Kill the neutral-bright part of the edge; every piece of the
        # head (skin, hair, glasses) that is genuinely solid stays untouched
        # because this only runs below full alpha.
        al = a[:, :, 3].astype(np.int16)
        rgb = a[:, :, :3].astype(np.int16)
        mx, mn = rgb.max(2), rgb.min(2)
        halo = (al > 3) & (al < 250) & ((mx - mn) <= 22) & (mn >= 190)
        a[:, :, 3] = np.where(halo, 0, al).astype(np.uint8)
        out = tone_match(Image.fromarray(a), TONE)
        sprites[n] = out
        print(f"{n:12s} -> {out.width}x{H}  head ends at {cuts[n] / H:.3f}  "
              f"dehaloed {int(halo.sum())} px")

    # Erase what hangs below the chin. The cells carry a stub of their own neck,
    # shaded differently from the plate's neck, and drawn on top it reads as a pale
    # wedge under the jaw. The headless plate already HAS a neck, so the sprite only
    # has to supply the head; the joint is then plate-skin against sprite-skin at the
    # same tone, which is invisible. The chin row is written to meta.json because it
    # is also the point the renderer has to anchor on.
    chins = {}
    for n, im in sprites.items():
        a = np.asarray(im)
        al = a[:, :, 3] > 40
        w = al.sum(1)
        mx = w.max()
        rows = np.nonzero(w)[0]
        # The chin is the NECK PINCH: the narrowest row in the bottom third of the
        # ink (the cells then continue into a stub of their own neck). A width
        # threshold cannot find it — the jaw narrows gradually, so a 0.72 cut lands
        # on the cheeks and saws the moustache off.
        lo = rows.min() + int((rows.max() - rows.min()) * 0.65)
        jaw = lo + int(np.argmin(w[lo:rows.max() + 1]))
        a = a.copy()
        # Cut the stub off entirely: the sprite is a HEAD, the plate already has a
        # neck. Losing the last rows is invisible because the boundary is the chin's
        # own outline — a real edge in the drawing — whereas keeping the stub put a
        # lighter wedge of a *different* neck on top of the plate's neck, which read
        # as a seam across the throat.
        a[jaw:, :, 3] = 0
        # Soften the last rows into a jaw SHADOW instead of a line: keep the chin's
        # own outline faintly and fade its interior, so the head's edge meets the
        # plate's neck with a contact shadow rather than a cut.
        for y in range(max(0, jaw - 10), jaw):
            k = 0.35 + 0.65 * (y - (jaw - 10)) / 9.0
            a[y, :, 3] = (a[y, :, 3].astype(np.float32) * k).astype(np.uint8)
        sprites[n] = Image.fromarray(a)
        chins[n] = jaw
    print("chin rows", chins)
    CHIN = max(chins.values())

    # One more crop, shared by all six: the union of the union-of-ink boxes. The
    # cropped-out strip carries no ink, so cutting it cannot move anything; it just
    # makes the canvas equal to (head + its stub), which is what the renderer needs
    # in order to place the CHIN and not the bottom of a piece of air.
    boxes = []
    for im in sprites.values():
        ys, xs = np.nonzero(np.asarray(im)[:, :, 3] > 12)
        boxes.append((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes),
           max(b[2] for b in boxes), max(b[3] for b in boxes))
    print("union ink box", box, "->", box[2] - box[0], "x", box[3] - box[1])
    for n, im in sprites.items():
        im.crop(box).save(os.path.join(DST, n + ".png"))
    # per-expression registration: the six chins do not sit on one row (the cells
    # are drawn at slightly different heights), so each sprite records its own chin
    # and its own head width. The renderer anchors the CHIN and fits the HEAD WIDTH,
    # which keeps the skull identical and the jaw on the plate's jaw line.
    cells = {}
    for n in NAMES:
        a = np.asarray(Image.open(os.path.join(DST, n + ".png")).convert("RGBA"))[:, :, 3] > 40
        cells[n] = dict(
            chinY=round(float(chins[n] - box[1]) / float(a.shape[0]), 4),
            headW=int(a.sum(1).max()),
            w=int(a.shape[1]),
            h=int(a.shape[0]),
        )
    meta = dict(canvas=[int(a.shape[1]), int(a.shape[0])], cells=cells,
                tone=[int(v) for v in TONE])
    with open(os.path.join(DST, "meta.json"), "w") as f:
        json.dump(meta, f, indent=1)
    print("meta", meta)


if __name__ == "__main__":
    main()
