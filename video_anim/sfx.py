#!/usr/bin/env python3
"""sfx.py — synthesize the full soundtrack for "The Photograph" (30s, 48kHz stereo).

Layered like a real sound-design session:
  A1  room tone        - the room itself, always there, never noticed
  A2  dawn ambience    - birds, wind, far-off city (it rises as the light comes up)
  A3  foley            - socks/steps, cloth, ceramic, paper
  A4  memory motif     - a warm minor-third drone thatsurfaces under the photograph
  A5  score            - a distant dawn bell and a low pad that swells at the end
Everything is generated from sine waves and filtered noise; no samples are used.
"""
import numpy as np
import wave
import struct
import math
import sys

SR = 48000
DUR = 30.0
N = int(SR * DUR)

rng = np.random.default_rng(20260607)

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
    # a raw random walk is ~97% sub-38 Hz: it is not audible, but it slams the
    # DC and eats the headroom of everything else in the mix (measured: left
    # channel sat at +0.45 DC). high-pass it so "room tone" is room tone.
    x = one_pole_hp(x, 22)
    return x / (np.max(np.abs(x)) + 1e-9)

def pan(sig, p):
    # p: -1 left .. +1 right
    l = math.cos((p + 1) * math.pi / 4)
    r = math.sin((p + 1) * math.pi / 4)
    return sig * l, sig * r

masterL = buf(); masterR = buf()

def mix(sig, t0, amp, p=0.0):
    s = sig * amp
    l, r = pan(s, p)
    add(masterL, l, t0)
    add(masterR, r, t0)

# ---------------------------------------------------------------- A1 room tone
room = brown_noise(N, seed=11)
room = one_pole_lp(room, 240)
room = room * 0.55
# two decorrelated halves for width
roomR = one_pole_lp(brown_noise(N, seed=12), 240) * 0.55
# a faint fridge hum at 48 Hz + 96 Hz, mostly in the right side (kitchen)
t = np.arange(N) / SR
hum = 0.05 * np.sin(2 * math.pi * 48 * t + 0.3) + 0.028 * np.sin(2 * math.pi * 96 * t + 1.1) + 0.012 * np.sin(2 * math.pi * 144 * t)
add(masterL, room * 0.9, 0)
add(masterR, roomR * 0.9 + hum * 0.8, 0)

# ---------------------------------------------------------------- A2 dawn ambience
birds_t = [0.4, 1.3, 2.15, 3.0, 3.75, 4.55, 6.8, 7.9, 9.6, 11.3, 12.6, 14.2, 17.8, 18.9, 22.3, 24.0, 25.6, 27.4]
for i, bt in enumerate(birds_t):
    r = np.random.default_rng(100 + i)
    n = int(0.34 * SR)
    tt = np.arange(n) / SR
    f0 = 2300 + r.random() * 1400
    # a two-note chirp with vibrato
    f = f0 * (1 + 0.28 * np.sin(2 * math.pi * 13 * tt) * np.exp(-tt * 6))
    f = f * (1 + 0.5 * np.exp(-tt * 18) - 0.25 * np.clip((tt - 0.16) / 0.18, 0, 1))
    phase = 2 * math.pi * np.cumsum(f) / SR
    chirp = np.sin(phase) * np.exp(-tt * 7.5) * np.clip(tt / 0.012, 0, 1)
    # early birds distant & sparse; later ones closer (the light is rising)
    amp = 0.028 + 0.026 * (bt / DUR) + r.random() * 0.012
    pan_pos = r.uniform(-0.8, 0.8)
    mix(chirp, bt, amp, pan_pos)

# wind through the gap in the window, very low
wind = bandpass_noise(N, 90, 320, seed=31)
wind = one_pole_lp(wind, 260) * 0.05
wind *= (1 + 0.35 * np.sin(2 * math.pi * 0.09 * t + 0.7))
add(masterL, wind * 0.85, 0)
add(masterR, wind * 1.0, 0)

# far-off city: a low rumble that swells imperceptibly toward the end
city = bandpass_noise(N, 60, 160, seed=71) * 0.022
city *= (0.55 + 0.45 * np.clip((t - 22) / 8, 0, 1))
add(masterL, city, 0); add(masterR, city * 1.1, 0)

# ---------------------------------------------------------------- A3 foley
# floorboards creak + his footsteps (socks on wood), alternating pan
steps = [3.55, 4.15, 4.8, 5.4, 6.0, 6.55]
for i, st in enumerate(steps):
    n = int(0.22 * SR)
    thump = np.sin(2 * math.pi * 74 * np.arange(n) / SR) * exp_env(n, 0.004, 0.055)
    heel = bandpass_noise(n, 120, 900, seed=500 + i) * 0.6 * exp_env(n, 0.002, 0.028)
    board = bandpass_noise(int(0.4 * SR), 160, 700, seed=900 + i) * 0.16 * exp_env(int(0.4 * SR), 0.02, 0.16)
    p = -0.4 if i % 2 == 0 else 0.4
    mix(thump * 0.8 + heel, st, 0.16, p)
    mix(board, st + 0.02, 0.05, p)

# cloth shifts as he stops walking (6.1-7.0)
cloth = bandpass_noise(int(0.7 * SR), 500, 2200, seed=42)
mix(cloth * exp_env(int(0.7 * SR), 0.05, 0.24), 6.35, 0.045, 0.1)

# tea cup: pick-up from the table (soft ceramic slide) at 8.7, placed/to-lips clink at 10.05
pickup = bandpass_noise(int(0.16 * SR), 900, 2600, seed=61)
mix(pickup * exp_env(int(0.16 * SR), 0.01, 0.05), 8.72, 0.05, -0.25)
for tc, panpos in [(10.02, -0.2), (10.6, -0.15)]:
    n = int(0.07 * SR)
    clink = np.sin(2 * math.pi * 1670 * np.arange(n) / SR)
    clink += 0.6 * np.sin(2 * math.pi * 2380 * np.arange(n) / SR)
    mix(clink * exp_env(n, 0.001, 0.035), tc, 0.055, panpos)

# a quiet sip — breath through lips, barely there
n = int(0.55 * SR)
sip = bandpass_noise(n, 400, 1300, seed=77)
mix(sip * exp_env(n, 0.09, 0.12), 10.05, 0.020, -0.2)

# cup returns to the table at 11.85
setdown = bandpass_noise(int(0.12 * SR), 700, 2000, seed=88)
mix(setdown * exp_env(int(0.12 * SR), 0.01, 0.05), 11.85, 0.045, -0.25)
n = int(0.08 * SR)
tok = np.sin(2 * math.pi * 1490 * np.arange(n) / SR) * exp_env(n, 0.001, 0.04)
mix(tok, 11.93, 0.05, -0.25)

# photograph: picked up at 12.8 (paper slide), held, set down at 19.9
paper_n = int(0.42 * SR)
slide = bandpass_noise(paper_n, 800, 1800, seed=97)
slide *= np.sin(np.linspace(0, math.pi, paper_n)) ** 2
mix(slide, 12.85, 0.075, -0.3)
paper2 = bandpass_noise(paper_n, 700, 1700, seed=98)
paper2 *= np.sin(np.linspace(0, math.pi, paper_n)) ** 2
mix(paper2, 19.9, 0.06, -0.3)
n = int(0.06 * SR)
tap = np.sin(2 * math.pi * 1240 * np.arange(n) / SR) * exp_env(n, 0.001, 0.03)
mix(tap, 20.15, 0.045, -0.3)

# a long slow breath in and out around the window gaze (22.5 onward)
n = int(2.6 * SR)
breath = bandpass_noise(n, 250, 750, seed=110)
b_env = np.sin(np.linspace(0, math.pi, n)) ** 1.6
mix(breath * b_env, 24.2, 0.035, 0.0)

# ---------------------------------------------------------------- A4 memory motif
# the apartment hum, remembered "in another key": a warm minor-third under the photograph
motif_t0, motif_t1 = 12.2, 21.5
i0, i1 = int(motif_t0 * SR), int(motif_t1 * SR)
mt = np.arange(i1 - i0) / SR
attack = np.clip(mt / 1.6, 0, 1)
release = np.clip((motif_t1 - motif_t0 - mt) / 2.2, 0, 1)
motif = (0.055 * np.sin(2 * math.pi * 110.0 * mt) +
         0.034 * np.sin(2 * math.pi * 164.81 * mt + 0.4) +   # E (major 3rd below A? no: E vs A = perfect 5th below)
         0.022 * np.sin(2 * math.pi * 220.0 * mt + 0.9))
motif *= attack * release
# gentle 4.5 Hz tremolo, like a voice about to speak and not speaking
motif *= 1 + 0.18 * np.sin(2 * math.pi * 4.5 * mt)
add(masterL, motif * 0.9, motif_t0)
add(masterR, motif * 1.1, motif_t0)

# ---------------------------------------------------------------- A5 score
# a single distant dawn bell at 27.1s, inharmonic partials, long decay
bell_partials = [(1.0, 0.30), (2.01, 0.16), (2.76, 0.14), (3.36, 0.07), (4.07, 0.055), (5.40, 0.035)]
bell_freq = 392.0  # G4 — open, unresolved, like a door left ajar
n = int(4.5 * SR)
bt = np.arange(n) / SR
bell = np.zeros(n)
for k, a in bell_partials:
    bell += a * np.sin(2 * math.pi * bell_freq * k * bt + 0.13 * k) * np.exp(-bt * (0.55 + 0.35 * k))
bell *= np.clip(bt / 0.002, 0, 1)
mix(bell, 27.15, 0.16, 0.15)

# a low warm pad swells with the light at the end (24.5 → 30)
pad_t0, pad_t1 = 24.0, 30.0
i0, i1 = int(pad_t0 * SR), int(pad_t1 * SR)
pt = np.arange(i1 - i0) / SR
pad = (0.052 * np.sin(2 * math.pi * 130.81 * pt) +     # C3
       0.036 * np.sin(2 * math.pi * 164.81 * pt + 0.5) +  # E3
       0.030 * np.sin(2 * math.pi * 196.00 * pt + 1.0) +  # G3
       0.020 * np.sin(2 * math.pi * 261.63 * pt + 1.7))   # C4
pad_env = np.sin(np.linspace(0, math.pi * 0.92, len(pt))) ** 1.35
pad *= pad_env
add(masterL, pad, pad_t0)
add(masterR, pad * 1.08, pad_t0)

# ---------------------------------------------------------------- mix bus
mixL, mixR = masterL, masterR
# soft limit
mixL = np.tanh(mixL * 1.05)
mixR = np.tanh(mixR * 1.05)
# overall gentle fade in/out so nothing starts on a click
n_fade = int(0.06 * SR)
mixL[:n_fade] *= np.linspace(0, 1, n_fade)
mixR[:n_fade] *= np.linspace(0, 1, n_fade)
tail = int(1.35 * SR)
mixL[-tail:] *= np.linspace(1, 0, tail) ** 1.4
mixR[-tail:] *= np.linspace(1, 0, tail) ** 1.4
# peak normalize to -1.4 dBFS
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

# simple loudness report
rms = math.sqrt(np.mean(mixL ** 2) + np.mean(mixR ** 2)) / 1.414
print(f"integrated-ish RMS level: {20*math.log10(max(rms,1e-9)):.1f} dBFS")
