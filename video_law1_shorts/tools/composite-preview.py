#!/usr/bin/env python3
"""composite-preview.py — paste a boss head onto the headless plate and look at it.

The renderer draws the head through canvas; this draws the same geometry in PIL so a
seat can be checked in a second instead of a full render. All values are fractions of
the PLATE, so whatever is tuned here is what goes into HEAD_ANCHOR.

    python tools/composite-preview.py --expr flat --headH 0.245 --chin 0.600 --x 0.486
"""
import argparse
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLATE = os.path.join(ROOT, "art/plates/v2/p2-boss-body.png")
OUT = "/tmp/composite.png"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--expr", default="flat")
    ap.add_argument("--headW", type=float, default=0.145, help="head (ink) width / plate width")
    ap.add_argument("--chin", type=float, default=0.550, help="where the sprite's bottom (jaw) sits")
    ap.add_argument("--x", type=float, default=0.486, help="sprite centre / plate width")
    ap.add_argument("--scale", type=float, default=0.5, help="plate downscale for speed")
    ap.add_argument("--crop", default="0.28,0.36,0.70,0.68", help="crop x0,y0,x1,y1")
    ap.add_argument("--out", default=OUT)
    a = ap.parse_args()

    plate = Image.open(PLATE).convert("RGBA")
    W, H = plate.size
    head = Image.open(os.path.join(ROOT, "art/plates/v3/boss-heads", a.expr + ".png")).convert("RGBA")
    destW = a.headW * W
    s = destW / head.width
    destH = head.height * s
    destW = head.width * s
    hw = head.resize((max(1, round(destW)), max(1, round(destH))), Image.LANCZOS)

    px = a.x * W - hw.width / 2
    py = a.chin * H - hw.height
    # soft 5 px bottom fade so the flat sprite edge melts into the plate's collar
    alpha = hw.split()[3]
    fade = Image.new("L", hw.size, 255)
    for y in range(max(0, hw.height - 6), hw.height):
        k = 255 - int(255 * (y - (hw.height - 7)) / 6)
        for x in range(hw.width):
            fade.putpixel((x, y), k)
    hw.putalpha(Image.composite(alpha, Image.new("L", hw.size, 0), fade))
    plate.alpha_composite(hw, (int(px), int(py)))

    x0, y0, x1, y1 = [float(v) for v in a.crop.split(",")]
    box = (int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H))
    c = plate.crop(box)
    if a.scale != 1:
        c = c.resize((round(c.width * a.scale), round(c.height * a.scale)), Image.LANCZOS)
    c.convert("RGB").save(a.out, quality=94)
    print(a.out, c.size, f"head {round(destW)}x{round(destH)} ({a.headW:.3f}W) at x {a.x} chin {a.chin}")


if __name__ == "__main__":
    main()
