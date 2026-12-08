#!/usr/bin/env python3
"""5 s dawn-ECU bed for the 3D pilot: room tone + distant bell + A4 swell. -14 LUFS target."""
import math, sys
import numpy as np

SR = 48000
DUR = 5.0
N = int(SR * DUR)
t = np.arange(N) / SR
rng = np.random.default_rng(20261208)

# HP-brown room tone, 22 Hz-ish, very quiet
white = rng.standard_normal(N)
brown = np.cumsum(white)
brown /= np.max(np.abs(brown)) + 1e-9
bed = brown * 0.10 + 0.012 * np.sin(2 * np.pi * 48 * t + 0.4) * np.exp(-t * 0.05)

def env(x0, a, d):
    e = np.zeros_like(t)
    i0 = int(x0 * SR)
    if i0 < N:
        seg = np.arange(N - i0) / SR
        e[i0:] = (1 - np.exp(-seg / a)) * np.exp(-seg / d)
    return e

# distant bell, inharmonic G4 partials at t = 2.6 s
bell = np.zeros_like(t)
for ratio, amp in [(1.0, 1.0), (2.01, 0.62), (2.74, 0.44), (3.36, 0.30), (4.16, 0.19), (5.43, 0.11)]:
    bell += amp * np.sin(2 * np.pi * 392.0 * ratio * (t - 2.6)) * np.exp(-np.maximum(t - 2.6, 0) * 2.1) * (t >= 2.6)
bell *= 0.30

# A4 motif swell, enters gently at t = 3.1, ends with the picture
motif = np.zeros_like(t)
for f, amp in [(220.0, 0.55), (440.0, 0.5), (659.25, 0.28), (110.0, 0.35)]:
    motif += amp * np.sin(2 * np.pi * f * t + 0.7)
motif *= env(3.1, 0.9, 1.6) * 0.16

mix = bed * 0.5 + bell * 0.7 + motif
# gentle fade in/out
mix *= np.clip(t / 0.35, 0, 1) * np.clip((DUR - t) / 0.45, 0, 1)
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 10 ** (-16.0 / 20)

import wave, os
OUT = "/tmp/pilot_5s.wav"
stereo = np.stack([np.tanh(mix), np.tanh(mix * 0.94)], axis=1)
pcm = (stereo * 32767).astype(np.int16)
with wave.open(OUT, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("wrote", OUT)
