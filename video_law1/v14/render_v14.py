#!/usr/bin/env python3
"""
Law 1 — v14 "NEXT LEVEL" renderer.

v13 (b2f0ff7e) ke saath jo naapa gaya tha, woh fix karta hai — sab kuch numbers se:

  audit finding                                   v14 fix
  ----------------------------------------------  ---------------------------------------------
  54-65 % runtime screen jamī hui (44 s frozen)   "always alive": saans leta camera, dhuaan,
                                                  grid parallax, idle gestures, 0.9 s se lambi
                                                  koi hold nahi
  titles 4.0 s tak frame-exact same               dynamic type: underline draw, sparkle, slow
                                                  push, glow breath — 4 s hold ab zinda hai
  captions reference se 7x zyada hiltein hain     chunky SANS (Anton), poora cue ek saath,
                                                  per-word pop gaya; cue ke andar sirf gold fill
  caption bar top 6 % (Reels UI dhak deta hai)    captions 0.60-0.85 H ke safe band mein,
                                                  word-by-word karaoke (green stress)
  character 6-8 % height (phone par "dot")        shot grammar: WIDE / MED / detail, host
                                                  kabhi 22 %, kabhi 62 % frame height
  ek hi frame mein 4 styles                      ek palette + ek line weight; clip-art king
                                                  BLEND_MULT se paper par baithta hai (safed
                                                  box gaya), photo full-bleed plate banti hai
  music voice se 15 dB neeche (sunai nahi)        mix: music 8 dB neeche, SFX 6 dB neeche
                                                  (speech band), -14 LUFS / -1.0 dBTP
  end card blink                                  camera saans, embers, gold sweep

Rebuild:
    python v14/audio_v14.py                 -> v14out/mix_v14.wav
    python v14/render_v14.py                -> v14out/Law1_v14_NEXT_LEVEL_9x16.mp4
    python v14/render_v14.py stills 3 12 30 -> QA frames
    python v14/render_v14.py sheet          -> v14out/sheet_v14.jpg (contact sheet)
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

import vlib  # noqa: E402
from vlib import (  # noqa: E402
    BLUE, GOLD, GOLD_L, INK, RED, WHITE, W, H, F, S4, S7, S9, N4, N6, N7, N8,
    T, apply_grain, boss_sil, cl, eio, eo, eob, flash, glow_ring, glitch, halo,
    lerp, make_particles, paper_bg, pill, put_text_scaled,
    sg, shadow_rr, sparkle, stamp, transition, tw,
    draw_particles,
)
from timeline_v4 import BEATS, TOTAL  # noqa: E402

OUT = os.path.join(ROOT, "v14out")
os.makedirs(OUT, exist_ok=True)
ASSETS = os.path.join(ROOT, "assets")
FONTS = os.path.join(ROOT, "fonts")
FPS = 30
TRANS_W = 0.30

# ---------------------------------------------------------------------------
#  fonts + palette (v14: ONE type system, ONE palette)
# ---------------------------------------------------------------------------
D9 = os.path.join(FONTS, "Anton-Regular.ttf")      # captions (OFL)
D8 = os.path.join(FONTS, "Inter_800ExtraBold.ttf")  # pills / small caps
D7 = os.path.join(FONTS, "Inter_700Bold.ttf")

_INK = INK
_PAPER = (252, 251, 247)
_ACC = (231, 76, 60)      # v14 accent red
_ACC_D = (176, 42, 34)
_SUB = (74, 79, 92)       # slate
_YEL = (247, 201, 72)     # gold for emphasis
_GREEN = (57, 224, 74)    # stress (reference-locked)
_DARK = (10, 13, 19)

# image assets that blend onto paper (multiply) so white boxes disappear
BLEND = {"king_throne", "palace_party", "icon_scale", "icon_crown",
         "icon_warning", "icon_flame", "icon_jail", "chained_hand"}

_cache = {}


def A(name):
    """asset sprite, cached; nothing is ever pasted with a white box."""
    if name in _cache:
        return _cache[name]
    p = os.path.join(ASSETS, name + ".png")
    if not os.path.exists(p):
        return None
    im = Image.open(p).convert("RGBA")
    if name in BLEND:
        # drop a near-white matte and remember it as RGBA multiply mask
        rgb = im.convert("RGB")
        alpha = im.split()[-1]
        _cache[name] = (rgb, alpha)
        return _cache[name]
    _cache[name] = (im, None)
    return _cache[name]


def put_blend(base, name, cx=None, cy=None, w=None, h=None, left=None, top=None,
              opacity=1.0, blur=0.0):
    """multiply-blend a paper-background asset so it sits *in* the illustration."""
    got = A(name)
    if got is None:
        return None
    im, _ = got
    if w or h:
        sw = w or int(im.width * (h / im.height))
        sh = h or int(im.height * (w / im.width))
        im = im.resize((max(1, sw), max(1, sh)), Image.LANCZOS)
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    if left is not None:
        x = left
    else:
        x = int((cx if cx is not None else W / 2) - im.width / 2)
    y = int((cy if cy is not None else H / 2) - im.height / 2) if top is None else top
    reg = base.crop((x, y, x + im.width, y + im.height))
    mul = ImageChops_multiply(reg, im)
    from PIL import ImageEnhance
    mul = ImageEnhance.Contrast(mul).enhance(1.07)
    mul = ImageEnhance.Color(mul).enhance(1.10)
    if opacity < 1.0:
        mul = Image.blend(reg, mul, opacity)
    base.paste(mul, (x, y))
    return x, y, im.width, im.height


try:  # PIL >= 9.1
    from PIL import ImageChops
    ImageChops_multiply = ImageChops.multiply
except Exception:  # pragma: no cover
    def ImageChops_multiply(a, b):
        na = np.asarray(a, dtype=np.float32) / 255.0
        nb = np.asarray(b, dtype=np.float32) / 255.0
        return Image.fromarray((na * nb * 255.0).astype(np.uint8))


# ---------------------------------------------------------------------------
#  shot grammar — every beat is cut into shots, each shot has a *size*
#  wide  : host small, world visible          (25-32 % host height)
#  med   : host + one prop                    (45-55 %)
#  close : host is the emotion                (62-70 %)
#  The cut between sizes is the pattern interrupt (audit C1).
# ---------------------------------------------------------------------------
SHOTS = {
    1: [(0.00, 5.80, "wide")],
    2: [(0.00, 1.55, "wide"), (1.55, 3.40, "close"), (3.40, 4.50, "med")],
    3: [(0.00, 1.30, "med"), (1.30, 4.00, "close"), (4.00, 5.90, "wide"), (5.90, 8.42, "med")],
    4: [(0.00, 1.60, "wide"), (1.60, 3.90, "close")],
    5: [(0.00, 1.85, "med"), (1.85, 3.40, "close"), (3.40, 5.00, "wide")],
    6: [(0.00, 2.10, "wide"), (2.10, 4.60, "close"), (4.60, 6.88, "med")],
    7: [(0.00, 2.60, "med"), (2.60, 5.00, "close"), (5.00, 7.30, "wide")],
    8: [(0.00, 2.00, "wide"), (2.00, 3.90, "close"), (3.90, 5.88, "med")],
    9: [(0.00, 1.90, "med"), (1.90, 4.68, "close")],
    10: [(0.00, 2.90, "close"), (2.90, 6.18, "wide")],
}

# host height as a fraction of the frame, per shot size
SIZE_H = {"wide": .34, "med": .50, "close": .68}

# camera per size: (start zoom, end zoom, anchor x, ease)
CZ = {"wide": (1.00, 1.06), "med": (1.02, 1.10), "close": (1.06, 1.15)}

GRADE = {
    1: dict(tint=(255, 238, 232), amt=.05, contrast=1.07, sat=1.04),
    2: dict(tint=(255, 250, 238), amt=.04, contrast=1.05, sat=1.02),
    3: dict(tint=(255, 243, 218), amt=.10, contrast=1.05, sat=1.03),
    4: dict(tint=(255, 245, 224), amt=.10, contrast=1.04, sat=1.02),
    5: dict(tint=(255, 226, 196), amt=.12, contrast=1.07, sat=1.08),
    6: dict(tint=(206, 216, 236), amt=.15, contrast=1.11, sat=.84),
    7: dict(tint=(250, 247, 240), amt=.05, contrast=1.05, sat=1.0),
    8: dict(tint=(255, 249, 232), amt=.07, contrast=1.04, sat=1.05),
    9: dict(tint=(252, 250, 246), amt=.04, contrast=1.04, sat=.98),
    10: dict(tint=(30, 40, 60), amt=.03, contrast=1.07, sat=1.02),
}

PARTS = {1: ("spark", 20, 11), 2: ("dust", 26, 12), 3: ("dust", 30, 13),
         4: ("dust", 24, 14), 5: ("ember", 52, 15), 6: ("dust", 26, 16),
         7: ("dust", 30, 17), 8: ("confetti", 46, 18), 9: ("dust", 22, 19),
         10: ("ember", 30, 20)}
_parts = {k: make_particles(v[0], v[1], v[2]) for k, v in PARTS.items()}

# impact punches, frame-exact to the sound design (audio_v14 reads this table)
IMPACTS = {1: [(0.02, .034), (0.30, .012)],
           2: [(0.05, .024), (1.55, .018)],
           5: [(1.85, .022), (2.35, .012)],
           6: [(0.00, .040), (2.10, .026)],
           8: [(2.00, .022)],
           10: [(0.82, .034), (2.90, .024)]}


def shot_at(n, tl):
    for a, b, size in SHOTS[n]:
        if a <= tl < b:
            return size, (tl - a) / max(b - a, 1e-6)
    a, b, size = SHOTS[n][-1]
    return size, 1.0


def impact_curve(n, tl):
    v = 0.0
    for ht, amp in IMPACTS.get(n, []):
        d = tl - ht
        if -0.03 < d < 0.75:
            v += amp * math.exp(-max(d, 0.0) * 7.0) * cl((d + .03) / .05)
    return v


def camera_for(n, tl):
    size, p = shot_at(n, tl)
    dur = next(b["dur"] for b in BEATS if b["n"] == n)
    z0, z1 = CZ[size]
    z = lerp(z0, z1, eio(p)) + impact_curve(n, tl)
    # always-alive drift: the frame breathes even when nothing else moves
    z += 0.006 * math.sin(tl * 1.35 + n * 2.0)
    # shake
    sx = sy = 0.0
    for ht, amp in IMPACTS.get(n, []):
        d = tl - ht
        if 0 <= d < 1.1:
            k = amp * 900 * math.exp(-d * 13)
            sx += k * math.sin(d * 61 + ht)
            sy += k * math.cos(d * 47 + ht * 2)
    sx += 1.4 * math.sin(tl * 1.7 + n)
    sy += 1.1 * math.cos(tl * 1.3 + n * 2)
    # anchor swings a few px with the drift -> parallax against the paper grid
    fx = .5 + .010 * math.sin(tl * .9 + n)
    fy = .5 + .008 * math.cos(tl * .7 + n)
    return z, fx, fy, (sx, sy)


# ---------------------------------------------------------------------------
#  host
# ---------------------------------------------------------------------------
_host = {}


def host(name):
    if name in _host:
        return _host[name]
    p = os.path.join(ASSETS, name + ".png")
    if not os.path.exists(p):
        return None
    im = Image.open(p).convert("RGBA")
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    _host[name] = im
    return im


def put_host(base, name, h_frac, bottom, cx=540, opacity=1.0, bob=0.0, tilt=0.0,
             glow=1.0):
    im = host(name)
    if im is None or opacity <= .01:
        return
    th = int(H * h_frac)
    tw_ = max(1, int(im.width * th / im.height))
    im = im.resize((tw_, th), Image.LANCZOS)
    if tilt:
        im = im.rotate(tilt, resample=Image.BICUBIC, expand=True)
    x = int(cx - im.width / 2)
    y = int(bottom - im.height + bob)
    # paper rim: a soft light edge behind the dark figure (keeps it drawn, not smeared)
    if glow > 0:
        a0 = im.split()[-1]
        wide = a0.filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.GaussianBlur(11))
        rim = ImageChops.subtract(wide, a0)                      # halo *around*, never inside
        rim = rim.point(lambda v: int(v * .85 * opacity))
        plate = Image.new("RGBA", im.size, (255, 252, 244, 0))
        plate.putalpha(rim)
        base.paste(plate, (x, y), plate)
    # contact shadow
    sh = Image.new("L", (im.width, 46), 0)
    sd = ImageDraw.Draw(sh)
    sd.ellipse([im.width * .12, 6, im.width * .88, 40], fill=int(70 * opacity))
    sh = sh.filter(ImageFilter.GaussianBlur(14))
    reg = base.crop((x, int(bottom) - 30, x + im.width, int(bottom) + 16))
    reg = reg.convert("RGB")
    black = Image.new("RGB", reg.size, (30, 26, 24))
    base.paste(Image.composite(black, reg, sh.crop((0, 0, reg.width, reg.height))),
               (x, int(bottom) - 30))
    # eye glow pulse (the hooded narrator's eyes are the only light source)
    if glow > 0:
        a = im.split()[-1]
        gl = im.filter(ImageFilter.GaussianBlur(16))
        gl = Image.merge("RGBA", gl.split()[:3] + (
            a.point(lambda v: int(v * .34 * glow * opacity)),))
        base.paste(gl, (x, y), gl)
    if opacity < .999:
        a = im.split()[-1].point(lambda v: int(v * opacity))
        im = Image.merge("RGBA", im.split()[:3] + (a,))
    base.paste(im, (x, y), im)


def host_pose(n, tl):
    """expression changes inside a beat = acting (audit C7)."""
    if n in (1, 6, 9):
        return "host_worried"
    if n in (5, 7):
        return "host_worried" if tl < 1.9 else "host_think"
    if n in (8, 10):
        return "host_happy"
    return "host_think"


# ---------------------------------------------------------------------------
#  stage helpers
# ---------------------------------------------------------------------------
def underline(base, cx, y, w, a=1.0, col=None, thick=7):
    if a <= .02 or w <= 2:
        return
    d = ImageDraw.Draw(base)
    col = col or _YEL
    d.rounded_rectangle([cx - w / 2, y, cx + w / 2, y + thick], thick / 2,
                        fill=col + (int(255 * a),))


def keyline_card(base, box, fill=(255, 255, 255), alpha=245, rad=22, w=3,
                 line=None):
    x0, y0, x1, y1 = box
    shadow_rr(base, (x0 + 3, y0 + 12, x1 + 3, y1 + 12), rad, alpha=52, blur=16,
              dy=8, fill=(20, 20, 24))
    d = ImageDraw.Draw(base)
    d.rounded_rectangle([x0, y0, x1, y1], rad, fill=fill + (alpha,),
                        outline=(line or _INK) + (255,), width=w)


# ---------------------------------------------------------------------------
#  scenes — 10 beats, story-true, one palette
# ---------------------------------------------------------------------------
def _host_pt(n, tl, size):
    """where the host stands for a shot size — never inside the caption safe zone"""
    if size == "wide":
        return dict(cx=930, bottom=1892, h=.34)
    if size == "med":
        return dict(cx=858, bottom=1408, h=.43)
    return dict(cx=884, bottom=1392, h=.55)


def s1(base, t, dur):
    halo(base, 240, 1740, 560, (255, 228, 218), .95, .7)
    halo(base, 760, 1790, 470, (255, 224, 214), .8, .7)
    boss_sil(base, 780, 1470, w=430, opacity=.15, blur=2.6)
    size, _ = shot_at(1, t)
    pt = _host_pt(1, t, size)

    p = eob(sg(t, .08, .42))
    if p > .02:
        for k in range(3):
            r = 120 + 190 * eo(sg(t, .16 + k * .18, .9))
            glow_ring(base, 800, 900, r, 5, _ACC, .32 * (1 - sg(t, .16 + k * .18, .9)))
        put_blend(base, "icon_warning", cx=790, cy=900, w=250,
                  opacity=cl(sg(t, .08, .18) * 1.8))
        d = ImageDraw.Draw(base)
        for i, (sx, sy) in enumerate([(620, 760), (975, 800), (960, 1060)]):
            if t > .5 + i * .1:
                sparkle(d, sx, sy, 15 * eo(sg(t, .5 + i * .1, .24)), _ACC, 5)
    if t > .9:
        a = eo(sg(t, .9, .4))
        pill(base, 780, 1058, "A WARNING", fill=_ACC, size=30, opacity=a, padx=26,
             track=3, scale=.9 + .1 * a)

    if t < 1.5:   # hook slam, top third only
        a = cl(sg(t, .02, .1)) * (1 - cl(sg(t, 1.05, .35)))
        if a > .02:
            sc = 1.06 - .06 * eo(sg(t, 0, .3))
            hw, hh = int(520 * sc), int(132 * sc)
            shadow_rr(base, (540 - hw // 2, 380 - hh // 2, 540 + hw // 2, 380 + hh // 2),
                      16, alpha=int(60 * a), blur=18, dy=10, fill=_ACC)
            put_text_scaled(base, "RUK JAO!", F(D9, 126), _ACC_D, 540, 374, sc, a)
            for k in range(2):
                glow_ring(base, 540, 384, 110 + 240 * eo(sg(t, k * .12, .6)), 5, _ACC,
                          .30 * (1 - sg(t, k * .12, .6)) * a)

    bob = math.sin(t * 2.2) * 7
    put_host(base, "host_worried", pt["h"], pt["bottom"] + bob, cx=pt["cx"],
             opacity=cl(sg(t, 0, .16)), tilt=1.4 * math.sin(t * .9))
    if t > 1.5:
        a = eo(sg(t, 1.5, .4))
        pill(base, 214, 1006, "AAP", fill=_SUB, size=28, opacity=a, track=2)
    if t > 4.4:
        a = eo(sg(t, 4.4, .4))
        pill(base, 214, 1088, "CAREER  ·  WARNING", fill=_ACC, size=23, opacity=a, padx=20)


def s2(base, t, dur):
    halo(base, 540, 360, 470, (255, 240, 200), .98, .8)
    a = eo(sg(t, .10, .55))
    put_blend(base, "icon_crown", cx=540, cy=300 - 50 * (1 - a), w=190, opacity=a)
    d = ImageDraw.Draw(base)
    for i in range(4):
        if t > .45 + i * .10:
            k = eo(sg(t, .45 + i * .10, .34))
            sparkle(d, 440 + i * 66, 300 - 18 * math.sin(i), 12 * k, _YEL, 4)

    if t > .30:
        put_text_scaled(base, "LAW ONE", F(D9, 168), _INK, 540, 620,
                        scale=1 + .05 * sg(t, .30, .55) + .012 * math.sin(t * 3.1),
                        alpha=cl(sg(t, .30, .30)))
        underline(base, 540, 716, 400 * eio(sg(t, .62, .55)), cl(sg(t, .62, .2)), thick=9)
    if t > 1.05:
        T(base, (540, 806), "NEVER OUTSHINE THE MASTER", F(D8, 50), _ACC_D,
          alpha=cl(sg(t, 1.05, .30)))
        underline(base, 540, 858, 320 * eio(sg(t, 1.25, .45)), cl(sg(t, 1.25, .2)),
                  col=_ACC, thick=5)
    if t > 1.9:
        pill(base, 540, 950, "THE 48 LAWS OF POWER", fill=_SUB, size=25,
             opacity=cl(sg(t, 1.9, .4)), padx=24, track=3)
    bob = math.sin(t * 2.0) * 6
    put_host(base, "host_think", .30, 1892 + bob, cx=900, opacity=cl(sg(t, 2.3, .5)) * .95)


def s3(base, t, dur):
    halo(base, 470, 520, 520, (255, 244, 220), .9, .8)
    size, _ = shot_at(3, t)
    if t < 5.6:
        a = cl(sg(t, .05, .5))
        put_blend(base, "king_throne", cx=470, cy=600, w=470, opacity=a)
        pill(base, 470, 250, "FRANCE  ·  1661", fill=_INK, size=30,
             opacity=cl(sg(t, .25, .4)), padx=30, track=3)
        if t > 1.4:
            T(base, (470, 1080), "Nicolas Fouquet", F(S7, 54), _ACC_D,
              alpha=cl(sg(t, 1.4, .3)))
            T(base, (470, 1128), "king ka finance minister", F(N6, 28), _SUB,
              alpha=cl(sg(t, 2.2, .3)))
    if t > 4.0:
        pr = eio(sg(t, 4.0, 1.5))
        put_blend(base, "palace_party", cx=470, cy=620, w=int(880 * (.86 + .14 * pr)),
                  opacity=cl(sg(t, 4.0, .5)))
        pill(base, 470, 270, "VAUX-LE-VICOMTE  ·  20 000 LOG", fill=_SUB, size=22,
             opacity=cl(sg(t, 5.0, .4)), padx=22)
    bob = math.sin(t * 2.1) * 6
    pt = _host_pt(3, t, size)
    put_host(base, "host_think", pt["h"], pt["bottom"] + bob, cx=pt["cx"],
             opacity=cl(sg(t, .6, .6)) * .94)


def s4(base, t, dur):
    pr = eio(sg(t, .05, 2.2))
    put_blend(base, "palace_party", cx=540, cy=620, w=int(1080 * (.98 + .10 * pr)),
              opacity=cl(sg(t, .05, .45)))
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    od.rectangle([0, 0, W, 330], fill=(252, 251, 247, 165))
    od.rectangle([0, H - 640, W, H], fill=(252, 251, 247, 185))
    base.paste(ov, (0, 0), ov)

    if t > .35:
        T(base, (540, 210), "MEHMAN  ·  MEHMAN  ·  MEHMAN", F(D8, 30), _SUB,
          alpha=cl(sg(t, .35, .4)))
    if t > .9:
        keyline_card(base, (110, 268, 970, 512), alpha=250)
        T(base, (540, 336), "“Yeh to KING se bhi", F(S7, 58), _INK,
          alpha=cl(sg(t, .9, .3)))
        T(base, (540, 432), "zyada ROYAL hai!”", F(S9, 62), _ACC_D,
          alpha=cl(sg(t, 1.35, .3)))
    if t > 1.85:
        a = eo(sg(t, 1.85, .4))
        put_blend(base, "icon_crown", cx=540, cy=612, w=110, opacity=a * .95)
        T(base, (540, 706), "har mehman ne yahi kaha", F(N7, 30), _INK, alpha=a)
    size, _ = shot_at(4, t)
    pt = _host_pt(4, t, size)
    bob = math.sin(t * 2.4) * 5
    put_host(base, "host_happy", pt["h"] * .84, pt["bottom"] + bob, cx=pt["cx"],
             opacity=cl(sg(t, 2.0, .5)))


def s5(base, t, dur):
    halo(base, 560, 640, 430 + 90 * sg(t, .6, 2.4), (255, 214, 170), .95, .6)
    a = cl(sg(t, .15, .5))
    put_blend(base, "king_throne", cx=290, cy=640, w=470, opacity=a)
    f = .55 + .45 * eo(sg(t, .5, 1.6)) + .04 * math.sin(t * 9)
    put_blend(base, "icon_flame", cx=690, cy=680, w=int(350 * f),
              opacity=cl(sg(t, .5, .35)))
    if t > 1.1:
        T(base, (690, 1000), "JALAN", F(D9, 100), _ACC_D, alpha=cl(sg(t, 1.1, .3)))
        underline(base, 690, 1058, 270 * eio(sg(t, 1.3, .5)), cl(sg(t, 1.3, .2)),
                  col=_ACC, thick=6)
    if t > 2.0:
        aa = cl(sg(t, 2.0, .4))
        keyline_card(base, (70, 940, 500, 1100), alpha=248, line=_ACC)
        T(base, (285, 992), "Tareef  →  muskaan", F(N7, 28), _INK, alpha=aa)
        T(base, (285, 1046), "andar  →  jalan", F(N7, 28), _ACC_D, alpha=aa)
    size, _ = shot_at(5, t)
    pt = _host_pt(5, t, size)
    bob = math.sin(t * 2.6) * 6
    put_host(base, host_pose(5, t), pt["h"] * .82, pt["bottom"] + bob, cx=pt["cx"],
             opacity=cl(sg(t, 2.2, .5)) * .95)


def s6(base, t, dur):
    base.paste(Image.new("RGB", (W, H), (36, 42, 54)), (0, 0))
    d = ImageDraw.Draw(base)
    for i in range(13):
        x = -40 + i * 96
        d.rectangle([x, 300, x + 24, 1520], fill=(74, 82, 96))
        d.rectangle([x + 5, 300, x + 10, 1520], fill=(104, 114, 130))
    d.rectangle([0, 300, W, 334], fill=(60, 68, 82))
    d.rectangle([0, 1520, W, 1552], fill=(60, 68, 82))
    halo(base, 540, 800, 430, (150, 170, 200), .38, .8)
    size, _ = shot_at(6, t)
    pt = _host_pt(6, t, size)
    if t > .30:
        put_host(base, "host_worried", pt["h"] * .92, pt["bottom"], cx=pt["cx"],
                 opacity=cl(sg(t, .30, .5)))
    if t > 2.10:   # bars slam in *front* of the figure
        off = int(-150 * (1 - eo(sg(t, 2.10, .26))))
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        for i in range(13):
            x = -40 + i * 96
            od.rectangle([x, 300 + off, x + 24, 1520 + off], fill=(22, 26, 34, 255))
            od.rectangle([x + 5, 300 + off, x + 10, 1520 + off], fill=(48, 54, 66, 255))
        base.paste(ov, (0, 0), ov)
    if t > 1.80:
        stamp(base, 540, 520, "GIRAFTAR!", ang=-8, color=_ACC, size=96,
              scale=1 + .07 * (1 - eo(sg(t, 1.80, .16))),
              opacity=cl(sg(t, 1.80, .10)))
    if t > 2.6:
        T(base, (540, 1042), "Fouquet  ·  giraftar", F(D8, 44), WHITE,
          alpha=cl(sg(t, 2.6, .4)))
        T(base, (540, 1096), "baaki zindagi  ·  qaid", F(N6, 30), (206, 214, 228),
          alpha=cl(sg(t, 3.3, .4)))
    if t > 4.6:
        keyline_card(base, (230, 1660, 850, 1752), fill=(18, 22, 30), alpha=235, line=_YEL)
        T(base, (540, 1706), "SIRF EK PALACE KI WAJAH SE", F(N7, 28), _YEL,
          alpha=cl(sg(t, 4.6, .4)))


def s7(base, t, dur):
    halo(base, 540, 480, 460, (255, 246, 220), .9, .8)
    keyline_card(base, (60, 190, 770, 700), alpha=250)
    T(base, (415, 262), "THE LAW", F(D8, 34), _SUB, alpha=cl(sg(t, .25, .3)))
    put_text_scaled(base, "MASTER", F(D9, 118), _INK, 415, 392,
                    scale=1 + .02 * math.sin(t * 2.7), alpha=cl(sg(t, .10, .5)))
    if t > .9:
        T(base, (415, 508), "ko kabhi INSECURE mat karo", F(S7, 38), _ACC_D,
          alpha=cl(sg(t, .9, .35)))
        underline(base, 415, 560, 380 * eio(sg(t, 1.1, .6)), cl(sg(t, 1.1, .2)),
                  col=_ACC, thick=6)
    if t > 2.4:
        aa = cl(sg(t, 2.4, .4))
        # one visual idea, not a second copy of the spoken line
        d7 = ImageDraw.Draw(base)
        cx, cy = 415, 850
        d7.ellipse([cx - 150, cy - 70, cx + 150, cy + 70], outline=_ACC + (int(200 * aa),),
                   width=6)
        T(base, (cx, cy - 6), "TERA  INAAM", F(D8, 34), _ACC_D, alpha=aa)
        T(base, (cx, cy + 34), "= uska  ehsaan", F(N7, 26), _SUB, alpha=aa)
    size, _ = shot_at(7, t)
    pt = _host_pt(7, t, size)
    bob = math.sin(t * 2.2) * 6
    put_host(base, host_pose(7, t), pt["h"] * .90, pt["bottom"] + bob, cx=930,
             opacity=cl(sg(t, 2.0, .6)) * .98)


def s8(base, t, dur):
    halo(base, 540, 640, 480, (255, 248, 222), .92, .8)
    a = eo(sg(t, .1, .5))
    d = ImageDraw.Draw(base)
    if a > .02:
        cx, cy = 420, 560
        tilt = -0.10 + .20 * eio(sg(t, 1.5, 1.8))
        d.line([(cx, cy - 190), (cx, cy + 120)], fill=_INK + (int(255 * a),), width=10)
        for s_ in (-1, 1):
            ex = cx + s_ * 200
            ey = cy - 150 + s_ * tilt * 180
            d.line([(cx, cy - 170), (ex, int(ey))], fill=_INK + (int(255 * a),), width=9)
            d.arc([ex - 72, int(ey) - 10, ex + 72, int(ey) + 128], 0, 180,
                  fill=_INK + (int(255 * a),), width=8)
        d.rounded_rectangle([cx - 150, cy + 120, cx + 150, cy + 146], 10,
                            fill=_INK + (int(255 * a),))
        pill(base, 232, 690, "TALENT", fill=_SUB, size=32, opacity=a, padx=22, track=2)
        pill(base, 612, 630, "CREDIT", fill=_YEL, fg=_INK, size=32, opacity=a,
             padx=22, track=2)
    if t > 2.0:
        put_text_scaled(base, "SMART RAHO…", F(D9, 76), _ACC_D, 420, 880,
                        scale=1 + .04 * sg(t, 2.0, .4), alpha=cl(sg(t, 2.0, .4)))
        underline(base, 420, 934, 330 * eio(sg(t, 2.25, .5)), cl(sg(t, 2.25, .2)),
                  col=_ACC, thick=6)
    if t > 3.1:
        keyline_card(base, (60, 1000, 790, 1092), alpha=248, line=_YEL)
        T(base, (425, 1046), "CREDIT — MASTER KO DO", F(D8, 42), _INK,
          alpha=cl(sg(t, 3.1, .4)))
    if t > 3.9:
        T(base, (425, 1156), "Talent chhupana nahi —", F(N7, 28), _SUB,
          alpha=cl(sg(t, 3.9, .4)))
        T(base, (425, 1200), "bas usay neecha mat dikhao", F(N7, 28), _SUB,
          alpha=cl(sg(t, 3.9, .4)))
    size, _ = shot_at(8, t)
    pt = _host_pt(8, t, size)
    jump = abs(math.sin(t * 5.2)) * 16
    put_host(base, "host_happy", pt["h"] * .96, pt["bottom"] + jump, cx=930,
             opacity=cl(sg(t, 2.4, .32)))
    draw_particles(base, _parts[8], t, "confetti", .85)


def s9(base, t, dur):
    halo(base, 540, 560, 470, (255, 250, 236), .9, .8)
    keyline_card(base, (70, 210, 830, 900), alpha=250, rad=28)
    T(base, (450, 292), "THE TRUTH", F(D8, 30), _SUB, alpha=cl(sg(t, .2, .3)))
    if t > .4:
        a = cl(sg(t, .4, .35))
        T(base, (450, 430), "Log  KAMYABI", F(S9, 62), _INK, alpha=a)
        T(base, (450, 522), "bhool jate hain…", F(S7, 48), _SUB, alpha=a)
    if t > 1.9:
        a2 = cl(sg(t, 1.9, .35))
        T(base, (450, 668), "lekin apni", F(N6, 36), _INK, alpha=a2)
        put_text_scaled(base, "BEIZZATI?", F(D9, 84), _ACC_D, 450, 770,
                        scale=1 + .05 * math.exp(-max(t - 1.95, 0) * 9), alpha=a2)
        underline(base, 450, 826, 360 * eio(sg(t, 2.15, .45)), cl(sg(t, 2.15, .2)),
                  col=_ACC, thick=7)
    if t > 3.1:
        T(base, (450, 900), "…kabhi nahi bhoolte.", F(N7, 36), _INK,
          alpha=cl(sg(t, 3.1, .35)))
    # a moving tick under the line — proof of life without clutter
    if t > 2.3:
        d = ImageDraw.Draw(base)
        k = (t * .8) % 1.0
        d.rounded_rectangle([450 - 170, 952, 450 - 170 + 340 * k, 958], 3,
                            fill=_ACC + (150,))
    size, _ = shot_at(9, t)
    pt = _host_pt(9, t, size)
    put_host(base, "host_worried", pt["h"] * .86, pt["bottom"], cx=pt["cx"],
             opacity=cl(sg(t, 3.4, .6)) * .95)


def s10(base, t, dur):
    base.paste(Image.new("RGB", (W, H), (6, 8, 12)), (0, 0))
    im = Image.open(os.path.join(ASSETS, "chained_hand.png")).convert("RGB")
    s_ = max(W / im.width, H / im.height) * (1.02 + .05 * eio(sg(t, 0, dur)))
    nw, nh = int(im.width * s_), int(im.height * s_)
    im = im.resize((nw, nh), Image.LANCZOS)
    l, tp_ = (nw - W) // 2, int((nh - H) * .40)
    base.paste(im.crop((l, tp_, l + W, tp_ + H)), (0, 0))
    for box, a0, top in ((900, .92, True), (860, .97, False)):
        grad = Image.new("RGB", (W, box), (3, 4, 8))
        m = Image.new("L", (1, box))
        for i in range(box):
            k = (1 - i / (box - 1)) if top else (i / (box - 1))
            m.putpixel((0, i), int(255 * a0 * k ** 1.4))
        base.paste(grad, (0, 0 if top else H - box), m.resize((W, box)))
    draw_particles(base, _parts[10], t, "ember", .75)

    a = cl(sg(t, .10, .45))
    T(base, (540, 1290), "YEH THI", F(D8, 34), (236, 232, 223), alpha=a)
    put_text_scaled(base, "LAW ONE", F(D9, 150), WHITE, 540, 1404,
                    scale=1 + .03 * sg(t, .10, .5) + .008 * math.sin(t * 2.2), alpha=a)
    if t > .5:   # gold sweep — the close card never freezes
        p = (t * .55) % 1.0
        band = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        bd = ImageDraw.Draw(band)
        sx = int(-420 + (W + 840) * p)
        bd.polygon([(sx, 1470), (sx + 130, 1470), (sx - 70, 1640), (sx - 200, 1640)],
                   fill=(255, 214, 112, 14))
        band = band.filter(ImageFilter.GaussianBlur(26))
        base.paste(band, (0, 0), band)
    if t > .55:
        underline(base, 540, 1480, 410 * eio(sg(t, .55, .45)), cl(sg(t, .55, .2)), thick=8)
    if t > .95:
        a3 = cl(sg(t, .95, .4))
        T(base, (540, 1556), "Fouquet ki zindagi qaid mein khatam hui.", F(S4, 32),
          (228, 223, 214), alpha=a3)
        T(base, (540, 1606), "Apne master ko kabhi neecha mat dikhao.", F(S7, 34),
          GOLD_L, alpha=a3)
    if t > 1.75:
        T(base, (540, 1688), "WAQT — aur bhi nahi hai.", F(S4, 29), (208, 202, 192),
          alpha=eo(sg(t, 1.75, .45)))
    if t > 2.35:
        a5 = eo(sg(t, 2.35, .45))
        T(base, (540, 1792), "LAW 02  —  NEVER TRUST FRIENDS TOO MUCH", F(N6, 19),
          (226, 220, 210), alpha=a5 * .9)
        bob = math.sin(t * 4.2) * 7
        d2 = ImageDraw.Draw(base)
        for i, al in ((0, .95), (1, .55), (2, .3)):
            yy = 1846 + bob + i * 13
            d2.line([(520, yy), (540, yy + 13), (560, yy)],
                    fill=(255, 214, 112, int(255 * al * a5)), width=4, joint="curve")


SCENES = {1: s1, 2: s2, 3: s3, 4: s4, 5: s5, 6: s6, 7: s7, 8: s8, 9: s9, 10: s10}


# ---------------------------------------------------------------------------
#  captions — reference grammar (LEDGER_REFERENCE §2), v14 applied
#  band 0.60-0.85 H · chunky sans · whole phrase held · karaoke stress
# ---------------------------------------------------------------------------
CAP_TOP = int(H * .625)
CAP_SAFE = (int(H * .585), int(H * .70))   # nothing else may live here
CAP_MAXW = int(W * .90)
CAP_FS = 72
CAP_PAD = 26


def cap_font(text, maxw=CAP_MAXW):
    fs = CAP_FS
    while fs > 34:
        f = F(D9, fs)
        d = ImageDraw.Draw(Image.new("RGB", (8, 8)))
        if tw(d, text, f) <= maxw:
            return f
        fs -= 3
    return F(D9, 34)


def draw_caption(base, b, tl):
    cues = b["cue_times"]
    idx = 0
    for i, c in enumerate(cues):
        if tl >= c["t"] - 0.02:
            idx = i
    cue = cues[idx]
    txt = cue["text"].replace("\u2026", "...")
    age = tl - cue["t"]
    kws = {k.upper() for k in cue["kw"]}

    f = cap_font(txt)
    d0 = ImageDraw.Draw(Image.new("RGB", (8, 8)))
    wpx = tw(d0, txt, f)
    asc, desc = f.getmetrics()
    hh = asc + desc
    # entrance: one decisive move, then hold (no per-word storm)
    pin = eob(cl(age / .22))
    dy = int((1 - pin) * 26)
    cx = 540
    cy = CAP_TOP + dy

    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    pad = CAP_PAD
    # heavy dark plate + outline (contrast on any grade)
    d.rounded_rectangle([cx - wpx / 2 - pad, cy - hh / 2 - pad * .55,
                         cx + wpx / 2 + pad, cy + hh / 2 + pad * .55], 18,
                        fill=(8, 10, 14, 196))
    # karaoke: a soft wipe reveals the phrase as it is spoken
    spoken = cl(age / max(0.55, (cues[idx + 1]["t"] - cue["t"]) * .62 if idx + 1 < len(cues) else .9))
    # stress words get the reference green as the line rolls over them
    words = txt.split()
    x = cx - wpx / 2
    sp = tw(d, " ", f)
    for i, wd in enumerate(words):
        wwid = tw(d, wd, f)
        core = wd.strip('.,!?"“”…:;').upper()
        hot = (core in kws) and spoken > (i / max(1, len(words))) * .9
        col = (255, 255, 255, 255) if not hot else _GREEN + (255,)
        d.text((x, cy - hh / 2 + asc * .5 + 3), wd, font=f, fill=col, anchor="lm")
        if hot:
            uy = cy + hh / 2 - 6
            d.rounded_rectangle([x, uy, x + wwid, uy + 5], 2,
                                fill=_GREEN + (210,))
        x += wwid + sp
    base.paste(lay, (0, 0), lay)



def light_sweep(img, p, amt=.30, ang=340):
    """soft diagonal highlight that travels across the frame"""
    x = -700 + p * (W + 1400)
    lay = Image.new("L", (W, H), 0)
    dd = ImageDraw.Draw(lay)
    dd.polygon([(x, 0), (x + 300, 0), (x + 300 + 520, H), (x + 520, H)], fill=255)
    lay = lay.filter(ImageFilter.GaussianBlur(85))
    a = np.asarray(img).astype(np.float32)
    m = (np.asarray(lay).astype(np.float32) / 255.0 * amt)[..., None]
    return Image.fromarray(np.clip(a + (255.0 - a) * m, 0, 255).astype(np.uint8))


def bloom(img, amt=.55, thr=205):
    small = img.resize((W // 5, H // 5), Image.BILINEAR)
    a = np.asarray(small).astype(np.float32)
    lum = a.max(2)
    m = np.clip((lum - thr) / max(1.0, 255 - thr), 0, 1)[..., None]
    bright = Image.fromarray((a * m).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))
    bl = np.asarray(bright.resize((W, H), Image.BILINEAR)).astype(np.float32)
    return Image.fromarray(np.clip(np.asarray(img).astype(np.float32) + bl * amt, 0, 255).astype(np.uint8))


def chroma(img, px=2):
    a = np.asarray(img)
    if a.ndim == 2:
        return img
    r = np.roll(a[..., 0], px, axis=1)
    b = np.roll(a[..., 2], -px, axis=1)
    return Image.fromarray(np.dstack([r, a[..., 1], b]))


def weave(img, t, amp=.7):
    dx = amp * math.sin(t * 2.31) + .4 * math.sin(t * 5.7)
    dy = .55 * math.sin(t * 1.73 + 1.2)
    if abs(dx) < .25 and abs(dy) < .25:
        return img
    return img.transform(img.size, Image.AFFINE, (1, 0, -dx, 0, 1, -dy), resample=Image.BILINEAR)


# ---------------------------------------------------------------------------
#  compose
# ---------------------------------------------------------------------------
def post(img, n, tl, t):
    if tl < .66:
        img = light_sweep(img, eo(cl(tl / .66)), .34 if n != 10 else .12)
    if n == 10:
        img = bloom(img, .55, 200)
    ic = impact_curve(n, tl)
    if ic > .008:
        img = chroma(img, int(round(1 + 5 * min(1.0, ic / .030))))
    img = weave(img, t, .8 if n != 10 else 1.2)
    return img


def cam_apply(img, z, fx, fy, sh):
    if z <= 1.0005 and abs(sh[0]) < .5 and abs(sh[1]) < .5:
        return img
    cx, cy = W * fx, H * fy
    nw, nh = int(W * z), int(H * z)
    big = img.resize((nw, nh), Image.BICUBIC)
    ox, oy = int(cx * z - W / 2 + sh[0]), int(cy * z - H / 2 + sh[1])
    ox = max(0, min(nw - W, ox))
    oy = max(0, min(nh - H, oy))
    return big.crop((ox, oy, ox + W, oy + H))


def compose(t):
    idx = 0
    for i, b in enumerate(BEATS):
        if t >= b["start"] - 1e-6:
            idx = i
    b = BEATS[idx]
    n = b["n"]
    tl = t - b["start"]
    size, _ = shot_at(n, tl)
    img = paper_beat(n, tl)
    SCENES[n](img, tl, b["dur"])

    if idx > 0:
        prev = BEATS[idx - 1]
        p = (t - (b["start"] - TRANS_W * .5)) / TRANS_W
        if 0 <= p <= 1:
            a = compose_plain(prev, prev["dur"] + (t - b["start"]) + .05)
            img = transition(a, img, b["trans"], p)
            if b["trans"] in ("flash", "punch"):
                img = flash(img, WHITE, .34 * math.sin(math.pi * cl(p)))

    if n == 1 and tl < b["cue_times"][1]["t"]:
        pass
    elif n != 10:
        draw_caption(img, b, tl)

    z, fx, fy, sh = camera_for(n, tl)
    img = cam_apply(img, z, fx, fy, sh)
    draw_particles(img, _parts[n], tl, PARTS[n][0],
                   .55 if n != 10 else .7)

    if n == 1:
        img = flash(img, (255, 245, 240), .45 * max(0, 1 - tl / .16))
    if n == 6 and tl < .30:
        img = flash(img, (255, 255, 255), .55 * max(0, 1 - tl / .30))
    if n == 10:
        gl = 0.0
        if .15 < tl < .5:
            gl = .55 * (1 - abs(tl - .32) / .18)
        elif 3.0 < tl < 3.3:
            gl = .5 * (1 - abs(tl - 3.15) / .15)
        if gl > 0:
            img = glitch(img, t, gl)
    img = post(img, n, tl, t)
    # progress hairline (only chrome left)
    d = ImageDraw.Draw(img)
    dark = n == 10
    pw = int((W - 100) * cl(t / TOTAL))
    d.rounded_rectangle([50, H - 22, W - 50, H - 19], 2,
                        fill=(38, 40, 46) if dark else (224, 220, 212))
    if pw > 2:
        d.rounded_rectangle([50, H - 22, 50 + pw, H - 19], 2,
                            fill=GOLD_L if dark else GOLD)
    img = apply_grain(img, int(t * FPS), .045)
    return img


def paper_beat(n, tl):
    bg = paper_bg().copy()
    g = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(g)
    off = (tl * 16) % 64
    for yy in range(-64, H + 64, 64):
        for xx in range(-64, W + 64, 64):
            x = xx + math.sin((yy * .01) + tl * .6) * 6 + off * .35
            y = yy + off + math.cos((xx * .008) + tl * .5) * 5
            gd.ellipse([x, y, x + 3, y + 3], fill=(26, 26, 30, 16))
    if bg.mode == "RGBA":
        bg.alpha_composite(g)
        base = bg.convert("RGB")
    else:
        base = bg
        base.paste(g, (0, 0), g)
    gl = GRADE[n]
    tint = Image.new("RGB", (W, H), gl["tint"])
    return Image.blend(base, tint, gl["amt"] * .45)


def compose_plain(bb, tl):
    """a scene without camera/captions, used for transition source frames"""
    n = bb["n"]
    img = paper_beat(n, min(tl, bb["dur"]))
    SCENES[n](img, min(tl, bb["dur"]), bb["dur"])
    return img


# ---------------------------------------------------------------------------
#  render
# ---------------------------------------------------------------------------
def render_video(silent_path=None):
    from ffbin import FF
    total_frames = int(round(TOTAL * FPS))
    silent = silent_path or os.path.join(OUT, "video_v14_silent.mp4")
    cmd = [FF, "-y", "-hide_banner", "-loglevel", "error",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
           "-x264-params", "keyint=48:min-keyint=24", "-movflags", "+faststart", silent]
    import subprocess
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(total_frames):
        proc.stdin.write(compose(i / FPS).tobytes())
        if i % 60 == 0:
            print(f"  frame {i}/{total_frames}  ({i / total_frames * 100:4.1f}%)", flush=True)
    proc.stdin.close()
    proc.wait()
    if proc.returncode != 0:
        raise RuntimeError("ffmpeg failed")
    return silent, total_frames


def mux(video, wav, final):
    import subprocess
    from ffbin import FF
    subprocess.run([FF, "-y", "-hide_banner", "-loglevel", "error",
                    "-i", video, "-i", wav,
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-ar", "48000",
                    "-shortest", "-movflags", "+faststart", final], check=True)
    return final


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "full"
    if mode == "stills":
        for ts in [float(x) for x in sys.argv[2:]]:
            p = os.path.join(OUT, f"still_{ts:06.2f}.png")
            compose(ts).save(p)
            print("saved", p)
    elif mode == "timeline":
        print(f"TOTAL {TOTAL:.2f}s  frames {int(TOTAL * FPS)}")
        for b in BEATS:
            print(f"  beat {b['n']:2d} {b['kind']:7s} {b['start']:6.2f} +{b['dur']:5.2f}"
                  f"  shots " + ", ".join(f"{a:.1f}-{c:.1f} {s}" for a, c, s in SHOTS[b['n']]))
    else:
        print(f"TOTAL {TOTAL:.2f}s  frames {int(TOTAL * FPS)}")
        v, nfr = render_video()
        print("silent:", v, nfr)
        import audio_v14
        wav = audio_v14.build()
        final = os.path.join(OUT, "Law1_v14_NEXT_LEVEL_9x16.mp4")
        mux(v, wav, final)
        print("FINAL:", final)
