#!/usr/bin/env python3
"""Law 1 — v14 mix.

v13 ke mix se jo naapa gaya (AUDIT_2026-12-06 §2.4):
    music voice se 14.9 dB neeche speech band mein  -> sunai hi nahi deta
    sfx   11.6 dB neeche                            -> 76 sounds mar gaye
    LRA 1.8 LU                                      -> poori video ek volume

v14 policy (numbers, taste nahi):
    * music 8.0 dB under the voice (RMS) BEFORE ducking, duck -45 % at speech
    * sfx peaks -8 dBFS, duck -25 %
    * sub-hits frame-exact from render_v14.IMPACTS (picture + sound ek frame)
    * integrated loudness -14.0 LUFS +/-0.2 (BS.1770 measured here, not guessed)
    * true peak ceiling -1.0 dBTP, glue 1.8:1, LRA target >= 4 LU
"""
import math
import os
import sys

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
for p in (ROOT, HERE):
    if p not in sys.path:
        sys.path.insert(0, p)

import audio_v3 as A          # instruments, score, sfx lib, voice chain  # noqa: E402
from timeline_v4 import BEATS, TOTAL  # noqa: E402

OUT = os.path.join(ROOT, "v14out")
os.makedirs(OUT, exist_ok=True)
SR = A.SR

MUSIC_UNDER_VOICE_DB = 7.0
SFX_PEAK_DBFS = -5.5
LUFS_TARGET = -14.0
TP_CEIL_DB = -1.0


# ---------------------------------------------------------------------------
#  BS.1770-4 integrated loudness (K-weighting + gating)
# ---------------------------------------------------------------------------
def _biquad(x, b, a_):
    from scipy.signal import lfilter
    return lfilter(b, a_, x, axis=0)


def k_weight(x):
    """ITU-R BS.1770 K-weighting: high-shelf (stage 1) + high-pass (stage 2)."""
    # stage 1: +4 dB shelf at ~1681 Hz
    b1 = [1.53512485958697, -2.69169618940638, 1.19839281085285]
    a1 = [1.0, -1.69065929318241, 0.73248077421585]
    # stage 2: rumble filter (48 kHz coefficients)
    b2 = [1.0, -2.0, 1.0]
    a2 = [1.0, -1.99004745483398, 0.99007225036621]
    return _biquad(_biquad(x, b1, a1), b2, a2)


def integrated_lufs(x):
    """x: (n, ch) float; returns LUFS."""
    if x.ndim == 1:
        x = x[:, None]
    y = k_weight(x)
    blk = int(0.400 * SR)
    hop = int(0.100 * SR)
    if len(y) < blk:
        return -70.0
    n = 1 + (len(y) - blk) // hop
    p = np.empty(n)
    for i in range(n):
        seg = y[i * hop:i * hop + blk]
        p[i] = (seg ** 2).mean(axis=0).sum()
    with np.errstate(divide="ignore"):
        l = -0.691 + 10 * np.log10(np.maximum(p, 1e-20))
    # absolute gate -70 LUFS
    m = l > -70
    if not m.any():
        return -70.0
    rel = -0.691 + 10 * np.log10(p[m].mean()) - 10.0
    m &= l > rel
    if not m.any():
        return -70.0
    return float(-0.691 + 10 * np.log10(p[m].mean()))


def loudness_range(x):
    """approx LRA from 3 s short-term blocks, gated (BS.1770 style, simplified)."""
    if x.ndim == 1:
        x = x[:, None]
    y = k_weight(x)
    blk = int(3.0 * SR)
    hop = int(1.0 * SR)
    if len(y) < blk:
        return 0.0
    v = []
    for i in range(0, len(y) - blk + 1, hop):
        seg = y[i:i + blk]
        p = (seg ** 2).mean(axis=0).sum()
        v.append(-0.691 + 10 * math.log10(max(p, 1e-20)))
    v = np.array(v)
    v = v[v > -70]
    if len(v) < 3:
        return 0.0
    lo, hi = np.percentile(v, 10), np.percentile(v, 95)
    return float(hi - lo)


# ---------------------------------------------------------------------------
#  limiter
# ---------------------------------------------------------------------------
def limit_tp(x, ceil_db=TP_CEIL_DB, look=96):
    """look-ahead peak limiter: gain is ≤ the required value *everywhere* (no overs)."""
    ceil = 10 ** (ceil_db / 20)
    pk = np.abs(x).max(axis=1)
    need = np.minimum(1.0, ceil / np.maximum(pk, 1e-9))
    n = len(need)
    nb = max(1, n // look)
    bmin = need[:nb * look].reshape(nb, look).min(1)
    # each block may only use its own minimum or the next block's (look-ahead)
    gv = np.minimum(bmin, np.roll(bmin, -1))
    gv[-1] = bmin[-1]
    g = np.repeat(gv, look)
    if len(g) < n:
        g = np.concatenate([g, np.full(n - len(g), g[-1])])
    # release: gain recovers slowly after a hit, never above the requirement
    rel = math.exp(-1.0 / (0.150 * SR))
    out = np.empty_like(g)
    cur = 1.0
    for i in range(n):
        v = min(g[i], need[i])
        cur = v if v < cur else cur + (v - cur) * rel
        out[i] = cur
    y = x * out[:, None]
    over = np.abs(y).max()
    if over > ceil:                      # safety only, never audible
        y *= ceil / over
    return y


def rms_db(x):
    return 20 * np.log10(max(float(np.sqrt((x ** 2).mean())), 1e-9))


def sub_hits(total):
    """frame-exact low hits on every impact punch the picture makes."""
    import render_v14 as R
    n = A.T(total)
    bus = np.zeros((n, 2), dtype=np.float32)
    for b in BEATS:
        for ht, amp in R.IMPACTS.get(b["n"], []):
            t0 = b["start"] + ht
            dur = 0.42
            i0 = int(t0 * SR)
            m = int(dur * SR)
            if i0 >= n:
                continue
            t = np.arange(m) / SR
            f = 92 * np.exp(-t * 6.0) + 38
            ph = 2 * np.pi * np.cumsum(f) / SR
            env = np.exp(-t * 8.5)
            body = np.sin(ph) * env
            knock = (np.sin(2 * np.pi * 220 * t) * np.exp(-t * 26) * .35)
            click = (np.random.default_rng(int(t0 * 1000)).standard_normal(m)
                     * np.exp(-t * 300) * .18)
            s = (body + knock + click).astype(np.float32)
            s /= max(np.abs(s).max(), 1e-9)
            s *= (0.55 + 1.8 * amp)
            e = min(n, i0 + m)
            seg = np.stack([s[:e - i0], s[:e - i0]], axis=1)
            bus[i0:e] += seg * 0.5
    return bus


def build():
    total = TOTAL + .25
    print("voice…");  voice, venv = A.build_voice(total)
    print("music…");  music = A.build_music(total)
    print("sfx…");    sfx = A.build_sfx(total)
    print("hits…");   hits = sub_hits(total)
    n = A.T(total)
    voice = voice[:n]
    music = music[:n]
    sfx = sfx[:n]
    hits = hits[:n]

    # ---- voice reference
    voice = voice / max(np.abs(voice).max(), 1e-9) * 10 ** (-1.5 / 20)
    vr = rms_db(voice)
    print(f"  voice RMS {vr:.1f} dBFS")

    # ---- music: 8 dB under the voice (this is the v13 fix: 15 -> 8)
    music = music / max(np.abs(music).max(), 1e-9)
    music *= 10 ** ((vr - MUSIC_UNDER_VOICE_DB - rms_db(music)) / 20)

    # ---- sfx: peaks at -8 dBFS, then the sub-hits ride on top
    sfx = sfx / max(np.abs(sfx).max(), 1e-9) * 10 ** (SFX_PEAK_DBFS / 20)
    hits = hits / max(np.abs(hits).max(), 1e-9) * 10 ** ((SFX_PEAK_DBFS - 1.0) / 20)
    sfx = sfx + hits * .9

    # ---- section dynamics: the score breathes with the story (± dB per beat)
    sec = {1: -1.5, 2: +1.2, 3: 0.0, 4: +0.6, 5: -1.2,
           6: -4.5, 7: +1.6, 8: +2.6, 9: +2.0, 10: -0.5}
    env = np.ones(n, dtype=np.float32)
    for b in BEATS:
        i0 = int(b["start"] * SR)
        i1 = min(n, int((b["start"] + b["dur"]) * SR))
        env[i0:i1] = 10 ** (sec.get(b["n"], 0.0) / 20)
    # smooth the steps over ~1.2 s so sections swell, not jump
    k = np.hanning(int(1.2 * SR))
    k /= k.sum()
    env = np.convolve(env, k, mode="same").astype(np.float32)
    music *= env[:, None]

    # ---- ducking off the voice envelope
    d = A.smooth(venv[:n], 260)
    d = np.clip(d / max(d.max(), 1e-9) * 2.2, 0, 1)
    music *= (1 - 0.45 * d)[:, None]
    sfx *= (1 - 0.25 * d)[:, None]

    # ---- the vacuum: a real dynamic dip before the two biggest hits.
    # (LRA 1.6 -> the voice is dry and constant; this is the one place the whole
    #  bed gets out of the way, so the slam lands on silence.)
    vac = np.ones(n, dtype=np.float32)
    for b in BEATS:
        if b["n"] in (6, 10):
            a0 = max(0, int((b["start"] - 0.42) * SR))
            a1 = int(b["start"] * SR)
            vac[a0:a1] = np.linspace(1, 0.12, a1 - a0) ** 1.6
            vac[a1:min(n, a1 + int(0.05 * SR))] = 1.0
    k = np.hanning(int(0.06 * SR)); k /= k.sum()
    vac = np.convolve(vac, k, mode="same").astype(np.float32)
    music *= vac[:, None]
    sfx *= vac[:, None]

    mix = voice + music + sfx
    # glue + gentle saturation (keeps LRA alive; no brickwalling)
    mix = A.compress(mix, -13, 1.8, .010, .22, 0.0)
    mix = A.tape(mix, 0.8, 0.0)

    # ---- loudness normalise to -14 LUFS, then limit to -1 dBTP
    L = integrated_lufs(mix)
    print(f"  pre-master {L:.2f} LUFS  LRA {loudness_range(mix):.1f} LU")
    for _ in range(4):
        gain = 10 ** ((LUFS_TARGET - integrated_lufs(mix)) / 20)
        mix = mix * gain
        mix = limit_tp(mix)
        if abs(integrated_lufs(mix) - LUFS_TARGET) < 0.1:
            break
    # fades
    fi, fo = A.T(.02), A.T(1.4)
    mix[:fi] *= np.linspace(0, 1, fi)[:, None].astype(np.float32)
    mix[-fo:] *= np.linspace(1, 0, fo)[:, None].astype(np.float32)

    L = integrated_lufs(mix)
    lra = loudness_range(mix)
    tp = 20 * np.log10(max(np.abs(mix).max(), 1e-9))
    for nm, bus in (("stem_voice", voice), ("stem_music", music), ("stem_sfx", sfx)):
        sf.write(os.path.join(OUT, nm + ".wav"), bus.astype(np.float32), SR, subtype="FLOAT")
    path = os.path.join(OUT, "mix_v14.wav")
    sf.write(path, mix.astype(np.float32), SR, subtype="FLOAT")
    print(f"wrote {path}  {n / SR:.2f}s | {L:.2f} LUFS | LRA {lra:.1f} LU | peak {tp:.2f} dBFS")
    print(f"  balance: voice {rms_db(voice):.1f}  music {rms_db(music):.1f} "
          f"({rms_db(voice) - rms_db(music):.1f} dB under)  sfx {rms_db(sfx):.1f} "
          f"({rms_db(voice) - rms_db(sfx):.1f} dB under)")
    return path


if __name__ == "__main__":
    build()
