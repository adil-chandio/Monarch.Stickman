#!/usr/bin/env python3
"""sfx.py — "The Photograph" soundtrack v5 (30 s, 48 kHz stereo).

Sound design layered like a real session, mixed like one too:
  D1  a synthesized small-room IR (early taps + exponential decay) — one room
      for every transient, so cup, clasp, tap, slide and bell all live in it
  D2  bed  = A1 room tone + A2 dawn ambience + A4 memory motif
      — ducked under events with per-event depth/release (the "contrast
      silence" before the bell: bed −3.5 dB at 26.9 s)
  A1  room tone        — brown noise HP 22 Hz + fridge hum 48/96/144 + room
                         modes 73.4/146.8 Hz, decorrelated stereo halves
  A2  dawn ambience    — 18 seeded bird chirps (vibrato + pitch contour),
                         window-gap wind, far city rumble swelling toward dawn
  A3  foley            — layered: attack transient + body + tail for every hit;
                         6 floorboard steps (heel-toe on two), cloth shifts,
                         ceramic slide/tok/clinks, paper slides, photo tap,
                         NEW: clasp click pair at 12.72 s, heartbeat under the
                         photograph peak (55 Hz double-thump, −28 dB)
  A4  memory motif     — apartment hum "in another key": A2/E3/A3 detuned ±4 ¢
                         pair, 55 Hz sub for phones, lowpassed 1.15 kHz, gentle
                         4.5 Hz tremolo — the room itself, remembering
  A5  score            — dawn bell G4 with sub-hum + inharmonic partials and a
                         long wet tail (0.5→5.43×), C–E–G pad at the end
Master: tanh-ish soft limit, DC-free, peak −1.4 dBFS, fade in/out.
No samples anywhere; every sound is arithmetic.
"""
import numpy as np
import wave
import math

SR = 48000
DUR = 30.0
N = int(SR * DUR)

def buf():
    return np.zeros(N, dtype=np.float64)

def add(track, sig, t0):
    i0 = int(t0 * SR)
    i1 = min(N, i0 + len(sig))
    if i0 < N:
        track[i0:i1] += sig[: i1 - i0]

def exp_env(n, attack=0.004, release=0.09):
    t = np.arange(n) / SR
    a = np.clip(t / attack, 0, 1)
    e = a * np.exp(-t / release)
    fade = min(n, int(0.003 * SR))
    e[-fade:] *= np.linspace(1, 0, fade)
    return e

def one_pole_lp(x, cutoff):
    a = 1 - math.exp(-2 * math.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a * (x[i] - acc)
        y[i] = acc
    return y

def one_pole_hp(x, cutoff):
    a = 1 - math.exp(-2 * math.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a * (x[i] - acc)
        y[i] = x[i] - acc
    return y

def bandpass_noise(n, lo, hi, seed=0):
    r = np.random.default_rng(seed)
    x = r.uniform(-1, 1, n)
    x = one_pole_hp(x, lo)
    x = one_pole_lp(x, hi)
    return x

def brown_noise(n, seed=0):
    r = np.random.default_rng(seed)
    x = r.uniform(-1, 1, n).cumsum()
    x = x / (np.max(np.abs(x)) + 1e-9)
    x = one_pole_hp(x, 22)          # a random walk is ~97% sub-38 Hz: slams DC, feeds nothing
    return x / (np.max(np.abs(x)) + 1e-9)

def pan(sig, p):
    l = math.cos((p + 1) * math.pi / 4)
    r = math.sin((p + 1) * math.pi / 4)
    return sig * l, sig * r

masterL, masterR = buf(), buf()
bedL, bedR = buf(), buf()      # the duckable bed
wetL, wetR = buf(), buf()      # the shared-room send for transients

def mix(sig, t0, amp, p=0.0, wet=0.0):
    """dry into master + a post-fader send into the room IR."""
    s = sig * amp
    l, r = pan(s, p)
    add(masterL, l, t0)
    add(masterR, r, t0)
    if wet > 0:
        wl, wr = pan(sig * amp * wet, p)
        add(wetL, wl, t0)
        add(wetR, wr, t0)

def mix_bed(sigL, sigR, t0, amp):
    add(bedL, sigL * amp, t0)
    add(bedR, sigR * amp, t0)

t = np.arange(N) / SR

# ============================================================ D1 the room (IR)
ir_len = int(1.7 * SR)
pre = int(0.022 * SR)
tt = np.arange(ir_len) / SR
def synth_ir(seed):
    r = np.random.default_rng(seed)
    ir = r.uniform(-1, 1, ir_len) * np.exp(-tt / 0.42)          # exponential decay
    ir = one_pole_lp(ir, 3600) * 0.7 + one_pole_lp(ir, 1100) * 0.5   # darkens as it dies
    # early reflections: taps at 8, 17, 29, 43, 58, 79, 104, 131 ms
    for k, (ms, a) in enumerate([(8, .9), (17, .7), (29, .55), (43, .42), (58, .32), (79, .22), (104, .15), (131, .1)]):
        i = pre + int(ms * 0.001 * SR)
        if i < ir_len:
            ir[i] += a * r.uniform(0.7, 1.3)
    ir[:pre] = 0.0                                              # pre-delay eats the mush
    return ir / (np.sqrt(np.sum(ir ** 2)) + 1e-9) * 0.9
irL, irR = synth_ir(301), synth_ir(302)

def fft_convolve(x, ir):
    n_fft = 1 << (len(x) + len(ir) - 1).bit_length()
    X = np.fft.rfft(x, n_fft)
    H = np.fft.rfft(ir, n_fft)
    y = np.fft.irfft(X * H, n_fft)[: len(x)]
    return y

# =================================================================== A1 room tone
roomL = one_pole_lp(brown_noise(N, seed=11), 240) * 0.5
roomR = one_pole_lp(brown_noise(N, seed=12), 240) * 0.5
hum = 0.05 * np.sin(2 * math.pi * 48 * t + 0.3) + 0.026 * np.sin(2 * math.pi * 96 * t + 1.1) + 0.011 * np.sin(2 * math.pi * 144 * t)
modes = 0.016 * np.sin(2 * math.pi * 73.4 * t + 0.8) + 0.011 * np.sin(2 * math.pi * 146.8 * t + 2.1)
bedL += roomL * 0.9 + hum * 0.32 + modes
bedR += roomR * 0.9 + hum * 0.5 + modes * 0.85

# =================================================================== A2 dawn ambience
birds_t = [0.4, 1.3, 2.15, 3.0, 3.75, 4.55, 6.8, 7.9, 9.6, 11.3, 12.6, 14.2, 17.8, 18.9, 22.3, 24.0, 25.6, 27.4]
birdSigL = np.zeros(N); birdSigR = np.zeros(N)
for i, bt in enumerate(birds_t):
    r = np.random.default_rng(100 + i)
    n = int(0.34 * SR)
    ttb = np.arange(n) / SR
    f0 = 2300 + r.random() * 1400
    f = f0 * (1 + 0.28 * np.sin(2 * math.pi * 13 * ttb) * np.exp(-ttb * 6))
    f = f * (1 + 0.5 * np.exp(-ttb * 18) - 0.25 * np.clip((ttb - 0.16) / 0.18, 0, 1))
    phase = 2 * math.pi * np.cumsum(f) / SR
    chirp = np.sin(phase) * np.exp(-ttb * 7.5) * np.clip(ttb / 0.012, 0, 1)
    amp = 0.028 + 0.026 * (bt / DUR) + r.random() * 0.012
    p = r.uniform(-0.8, 0.8)
    l, rr = pan(chirp * amp, p)
    i0 = int(bt * SR); i1 = min(N, i0 + n)
    birdSigL[i0:i1] += l; birdSigR[i0:i1] += rr
bedL += birdSigL; bedR += birdSigR

wind = bandpass_noise(N, 90, 320, seed=31)
wind = one_pole_lp(wind, 260) * 0.05 * (1 + 0.35 * np.sin(2 * math.pi * 0.09 * t + 0.7))
bedL += wind * 0.85; bedR += wind * 1.0

city = bandpass_noise(N, 60, 160, seed=71) * 0.022 * (0.55 + 0.45 * np.clip((t - 22) / 8, 0, 1))
bedL += city; bedR += city * 1.1

# =================================================================== A4 memory motif
motif_t0, motif_t1 = 12.2, 21.5
i0, i1 = int(motif_t0 * SR), int(motif_t1 * SR)
mt = np.arange(i1 - i0) / SR
attack = np.clip(mt / 1.6, 0, 1)
release = np.clip((motif_t1 - motif_t0 - mt) / 2.2, 0, 1)
def det(freq, cents):   # detune helper
    return freq * (2 ** (cents / 1200))
mL = (0.055 * np.sin(2 * math.pi * det(110.0, -4) * mt) +
      0.043 * np.sin(2 * math.pi * det(164.81, -4) * mt + 0.4) +
      0.022 * np.sin(2 * math.pi * det(220.0, -4) * mt + 0.9) +
      0.016 * np.sin(2 * math.pi * det(55.0, 0) * mt))            # sub for phone speakers
mR = (0.055 * np.sin(2 * math.pi * det(110.0, +4) * mt) +
      0.043 * np.sin(2 * math.pi * det(164.81, +4) * mt + 0.4) +
      0.022 * np.sin(2 * math.pi * det(220.0, +4) * mt + 0.9) +
      0.016 * np.sin(2 * math.pi * det(55.0, 0) * mt))
halo = 0.010 * np.sin(2 * math.pi * 880.0 * mt + 0.6) * np.sin(2 * math.pi * 1.7 * mt)  # a voice about to speak
mL *= attack * release; mR *= attack * release
mL += halo * attack * release; mR += halo * 0.8 * attack * release
tremolo = 1 + 0.18 * np.sin(2 * math.pi * 4.5 * mt)
mL = one_pole_lp(mL * tremolo, 1150)
mR = one_pole_lp(mR * tremolo, 1150)
i0g, i1g = int(motif_t0 * SR), int(motif_t1 * SR)
bedL[i0g:i1g] += mL * 0.9; bedR[i0g:i1g] += mR * 1.1

# =================================================================== A3 foley
# floorboards + steps (socks on wood) — attack / body / tail, heel-toe on two
steps = [3.55, 4.15, 4.8, 5.4, 6.0, 6.55]
for i, st in enumerate(steps):
    n = int(0.22 * SR)
    ttn = np.arange(n) / SR
    fDrop = 78 * (1 - 0.18 * np.clip(ttn / 0.09, 0, 1))       # pitch drop = weight
    thump = np.sin(2 * math.pi * fDrop * ttn) * exp_env(n, 0.004, 0.055)
    heel = bandpass_noise(n, 700, 1000, seed=500 + i) * exp_env(n, 0.002, 0.028) * 0.9
    scuff = bandpass_noise(int(0.06 * SR), 1500, 3500, seed=700 + i) * exp_env(int(0.06 * SR), 0.004, 0.03) * 0.35
    p = -0.4 if i % 2 == 0 else 0.4
    mix(thump * 0.8 + heel * 0.55, st, 0.17, p, wet=0.5)
    mix(scuff, st + 0.055, 0.035, p, wet=0.2)
    board = bandpass_noise(int(0.4 * SR), 160, 700, seed=900 + i) * exp_env(int(0.4 * SR), 0.02, 0.16)
    mix(board, st + 0.02, 0.05, p, wet=0.9)
# one board creaks mid-walk
mix(bandpass_noise(int(0.3 * SR), 300, 950, seed=314) * exp_env(int(0.3 * SR), 0.03, 0.22), 5.18, 0.05, 0.35, wet=0.8)

# cloth shift as he stops (6.1–7.0)
cloth = bandpass_noise(int(0.7 * SR), 500, 2200, seed=42)
mix(cloth * exp_env(int(0.7 * SR), 0.05, 0.24), 6.35, 0.05, 0.1, wet=0.6)

# tea cup: pick-up slide 8.7, tok/clinks 10.0/10.6, return 11.85, tok 11.93
pickup = bandpass_noise(int(0.16 * SR), 900, 2600, seed=61)
mix(pickup * exp_env(int(0.16 * SR), 0.01, 0.05), 8.72, 0.055, -0.25, wet=0.7)

def ceramic(t0, base, amp, p, wet=0.7):
    n = int(0.16 * SR)
    ttn = np.arange(n) / SR
    s = (np.sin(2 * math.pi * base * ttn) +
         0.6 * np.sin(2 * math.pi * base * 1.61 * ttn + 0.4) +
         0.35 * np.sin(2 * math.pi * base * 2.13 * ttn + 0.9))
    s += 0.22 * np.sin(2 * math.pi * 240 * ttn) * np.exp(-ttn * 9)
    mix(s * exp_env(n, 0.001, 0.085), t0, amp, p, wet=wet)

ceramic(10.02, 1670, 0.075, -0.2)
ceramic(10.60, 2380, 0.055, -0.15)
pickup2 = bandpass_noise(int(0.12 * SR), 900, 2600, seed=62)
mix(pickup2 * exp_env(int(0.12 * SR), 0.008, 0.05), 11.85, 0.05, -0.25, wet=0.7)
ceramic(11.93, 1490, 0.07, -0.25)

# a quiet sip — breath through lips
n = int(0.55 * SR)
sip = bandpass_noise(n, 400, 1300, seed=77)
mix(sip * exp_env(n, 0.09, 0.12), 10.05, 0.022, -0.2)

# photograph: slide at 12.85, clasp clicks at 12.72/12.76, tap at 20.15, slide down at 19.9
paper_n = int(0.42 * SR)
def paper_swish(t0, seed, amp, p, wet=0.5):
    s = bandpass_noise(paper_n, 750, 1900, seed=seed)
    s *= np.sin(np.linspace(0, math.pi, paper_n)) ** 2
    mix(s, t0, amp, p, wet=wet)
paper_swish(12.85, 97, 0.075, -0.3)
paper_swish(19.90, 98, 0.06, -0.3)

for k, (t0, amp) in enumerate([(12.72, 0.030), (12.76, 0.022)]):
    n2 = int(0.018 * SR)
    click = np.sin(2 * math.pi * (5200 + k * 2600) * np.arange(n2) / SR) * exp_env(n2, 0.0008, 0.008)
    mix(click, t0, amp, -0.3, wet=1.4)

n2 = int(0.06 * SR)
tap = np.sin(2 * math.pi * 1240 * np.arange(n2) / SR) * exp_env(n2, 0.001, 0.03)
mix(tap, 20.15, 0.05, -0.3, wet=1.0)

# heartbeat under the photograph peak — 55 Hz, felt more than heard, −28 dB
for hb in (15.35, 18.35):
    for k, off in enumerate((0.0, 0.34)):
        n2 = int(0.11 * SR)
        ttn = np.arange(n2) / SR
        thump = np.sin(2 * math.pi * 55 * ttn) * np.exp(-ttn * (16 if k == 0 else 22))
        mix(thump, hb + off, 0.05 if k == 0 else 0.036, 0.0, wet=0.15)

# exhale into the steam (24.2)
n = int(2.6 * SR)
breath = bandpass_noise(n, 250, 750, seed=110)
b_env = np.sin(np.linspace(0, math.pi, n)) ** 1.6
mix(breath * b_env, 24.2, 0.036, 0.0)

# =================================================================== A5 score
# dawn bell G4 — sub-hum + inharmonic partials into the room IR
bell_partials = [(0.5, 0.10), (1.0, 0.30), (2.01, 0.15), (2.74, 0.13), (3.36, 0.07), (4.16, 0.048), (5.43, 0.024)]
bell_freq = 392.0
n = int(4.5 * SR)
bt = np.arange(n) / SR
bell = np.zeros(n)
for k, a in bell_partials:
    bell += a * np.sin(2 * math.pi * bell_freq * k * bt + 0.13 * k) * np.exp(-bt * (0.5 + 0.38 * k))
bell *= np.clip(bt / 0.002, 0, 1)
mix(bell, 27.15, 0.17, 0.15, wet=1.6)

# C–E–G pad swells with the light (24.0 → 30)
pad_t0, pad_t1 = 24.0, 30.0
i0, i1 = int(pad_t0 * SR), int(pad_t1 * SR)
pt = np.arange(i1 - i0) / SR
pad = (0.052 * np.sin(2 * math.pi * 130.81 * pt) +
       0.038 * np.sin(2 * math.pi * 164.81 * pt + 0.5) +
       0.030 * np.sin(2 * math.pi * 196.00 * pt + 1.0) +
       0.020 * np.sin(2 * math.pi * 261.63 * pt + 1.7) +
       0.014 * np.sin(2 * math.pi * 65.41 * pt))                    # C2 anchor for phones
pad_env = np.sin(np.linspace(0, math.pi * 0.92, len(pt))) ** 1.35
pad = one_pole_lp(pad * pad_env, 1400)
add(bedL, pad, pad_t0); add(bedR, pad * 1.08, pad_t0)

# ============================================================ D2 sidechain duck
# bed dips under events; deepest before/at the bell (the silence that makes it ring)
duck_events = [
    (3.55, .40, .55), (4.15, .40, .55), (4.80, .40, .55), (5.40, .40, .55), (6.00, .40, .55),
    (6.55, .45, .65),
    (8.72, .30, .45), (10.02, .55, .60), (10.60, .55, .60), (11.93, .55, .70),
    (12.72, .35, .40), (12.85, .55, .70),
    (15.35, .30, 1.10), (18.35, .30, 1.10),
    (19.90, .45, .65), (20.15, .40, .60),
    (26.90, .75, 1.60),   # −3.5 dB contrast-silence into the bell
    (28.30, .15, 2.20),   # bell rings into a nearly empty room
]
gain = np.ones(N)
for (t0, depth, rel) in duck_events:
    i0 = int(t0 * SR)
    a = max(1, int(0.03 * SR))
    rel_n = int(rel * SR)
    for j in range(0, min(a, N - i0)):
        gain[i0 + j] *= 1 - depth * (j / a)
    for j in range(a, min(a + rel_n, N - i0)):
        gain[i0 + j] *= 1 - depth * math.exp(-(j - a) / (rel_n / 3.2))

# ============================================================ mix the room return
wetSigL = fft_convolve(wetL, irL)
wetSigR = fft_convolve(wetR, irR)
masterL += wetSigL * 0.9
masterR += wetSigR * 0.9

mixL = masterL + bedL * gain
mixR = masterR + bedR * gain

# ============================================================ bus: soft limit + fade
mixL = np.tanh(mixL * 1.05)
mixR = np.tanh(mixR * 1.05)
n_fade = int(0.06 * SR)
mixL[:n_fade] *= np.linspace(0, 1, n_fade)
mixR[:n_fade] *= np.linspace(0, 1, n_fade)
tail = int(1.35 * SR)
mixL[-tail:] *= np.linspace(1, 0, tail) ** 1.4
mixR[-tail:] *= np.linspace(1, 0, tail) ** 1.4
peak = max(np.max(np.abs(mixL)), np.max(np.abs(mixR))) + 1e-9
target = 10 ** (-1.4 / 20)
mixL *= target / peak
mixR *= target / peak

out = "/tmp/photograph_score.wav"
interleaved = np.empty(N * 2)
interleaved[0::2] = mixL
interleaved[1::2] = mixR
pcm = (interleaved * 32767).astype(np.int16)
with wave.open(out, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("wrote", out, f"{DUR}s  stereo  48kHz")

rms = math.sqrt(np.mean(mixL ** 2) + np.mean(mixR ** 2)) / 1.414
dcL = float(np.mean(mixL)); dcR = float(np.mean(mixR))
print(f"integrated-ish RMS level: {20*math.log10(max(rms,1e-9)):.1f} dBFS   DC L {dcL:.2e}  R {dcR:.2e}")
