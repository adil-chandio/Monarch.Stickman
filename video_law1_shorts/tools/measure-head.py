#!/usr/bin/env python3
"""measure-head.py — derive the boss head's scale and seat from the artwork itself.

The head has to match the *body* it is drawn for, and the plate that has both head
and body is `art/plates/v2/p1-wide.png`. So the ratios are measured there and then
applied to the headless close-up plate:

  headW / neckW      how wide the head is compared to the neck it sits on
  gap / headH        how much neck shows between the jaw and the shirt collar

Both are properties of the drawing, not of the framing, so they transfer. Also
prints, for the close-up plate, the neck's centre/width and the collar's top row —
the anchor the renderer needs.
"""
import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def masks(img):
    a = np.asarray(img.convert("RGB")).astype(np.int16)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    skin = (r > 150) & (r < 255) & (g > 100) & (g < 205) & (b > 80) & (b < 190) \
        & (r > g + 18) & (g > b + 4)
    mx, mn = a.max(2), a.min(2)
    hair = (mx < 210) & (mn > 120) & ((mx - mn) < 30) & (mx > 150)   # grey/silver
    shirt = (mn > 236) & ((mx - mn) < 14)
    return skin, hair, shirt


def report(path, name, box=None):
    img = Image.open(path)
    W, H = img.size
    if box:
        img = img.crop((int(box[0] * W), int(box[1] * H), int(box[2] * W), int(box[3] * H)))
        W, H = img.size
    skin, hair, shirt = masks(img)
    head = skin | hair
    ys, xs = np.nonzero(head)
    print(f"\n== {name}  ({W}x{H}{' crop' if box else ''})")
    if len(ys) == 0:
        print("  no head ink"); return None
    # head = the top cluster of skin|hair
    y0, y1 = ys.min(), ys.max()
    # chin: lowest head row that is mostly skin and near the horizontal centre
    cx = int(np.median(xs))
    for y in range(y1, y0, -1):
        row = np.nonzero(skin[y])[0]
        if len(row) > 4 and abs(np.median(row) - cx) < W * 0.06:
            chin = y
            break
    else:
        chin = y1
    hw = xs[(ys > y0 + (chin - y0) * 0.35) & (ys < y0 + (chin - y0) * 0.85)]
    headW = hw.max() - hw.min()
    headH = chin - y0
    # neck: skin in the band just under the chin
    band = skin[chin + 2: chin + int(H * 0.03) + 6]
    ny, nx = np.nonzero(band)
    neckW = (nx.max() - nx.min()) if len(nx) else 0
    neckCx = (nx.max() + nx.min()) / 2 if len(nx) else 0
    # collar: first near-white shirt row under the chin
    collar = None
    for y in range(chin + 2, min(H, chin + int(H * 0.2))):
        if shirt[y].sum() > W * 0.02:
            collar = y
            break
    out = dict(W=W, H=H, crownY=int(y0), chinY=int(chin), headH=int(headH), headW=int(headW),
               cx=int(cx), neckW=int(neckW), neckCx=round(float(neckCx), 1),
               collarY=None if collar is None else int(collar),
               headW_over_neckW=round(float(headW / neckW), 3) if neckW else None,
               gap_over_headH=round(float((collar - chin) / headH), 3) if collar else None)
    print("  " + json.dumps(out))
    return out


wide = report(os.path.join(ROOT, "art/plates/v2/p1-wide.png"), "p1-wide (head + body)", (0.0, 0.30, 0.55, 0.60))
body = report(os.path.join(ROOT, "art/plates/v2/p2-boss-body.png"), "p2-boss-body (headless)", (0.20, 0.44, 0.80, 0.66))
if wide and body:
    k = wide["headW_over_neckW"]
    headW = body["neckW"] * k
    headH = headW * (wide["headH"] / wide["headW"])
    chin = body["collarY"] - wide["gap_over_headH"] * headH
    print("\n== derived for p2-boss-body (fractions of the plate)")
    print(f"  headW {headW / body['W']:.4f}  headH {headH / body['H']:.4f}")
    print(f"  head x  {body['neckCx'] / body['W']:.4f}   chin y {chin / body['H']:.4f}")
