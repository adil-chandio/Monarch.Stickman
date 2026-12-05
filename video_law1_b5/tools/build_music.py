#!/usr/bin/env python3
"""Generate the original background music bed for Law 1 (B5 portrait).

This is deliberately simple, self-authored music — not a sampled or downloaded
track — so the piece has real music under the narration without any licensing
question. Everything here is synthesised from sine/triangle partials and shaped
envelopes, which makes the provenance trivial to state: the file is created by
this script, in this repository, at build time.

Form follows the story's ten beats:
  A (warning)      sparse, dotted, a little uneasy
  B (the law)      the theme states plainly
  C (France 1661)  open fifths, "period" colour
  D (too royal)    the theme rises and sours
  E (the smile)    warm, then a minor-second rub as jealousy lands
  F (arrest)       low and closed
  G (insecure)     the theme in minor
  H (credit)       the theme resolves, generous
  I (memory)       thinning out
  J (close)        cadence on the tonic
"""
import math
import struct
import wave

SR = 48000
DUR = 61.04
N = int(SR * DUR)
OUT = "scene/audio/bed.wav"

# A minor, but the piece keeps resolving to A so the close feels settled.
A3, C4, D4, E4, F4, G4, A4, B4, C5, D5, E5 = (
    220.00, 261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25, 587.33, 659.25)

# (start, end, chord tones, melody note or None, level)
SECTIONS = [
    (0.00, 5.44, [A3, E4], None, 0.55),          # warning: bare fifth
    (5.44, 13.96, [A3, C4, E4], A4, 0.62),       # the law: minor triad, theme
    (13.96, 21.12, [D4, A4], D5, 0.58),          # France: open fourths/fifths
    (21.12, 26.12, [A3, C4, E4], E5, 0.66),      # too royal: theme climbs
    (26.12, 31.72, [F4, A4, C5], C5, 0.60),      # the smile: brighter
    (31.72, 37.32, [A3, E4], A3, 0.52),          # arrest: low, closed
    (37.32, 45.12, [A3, C4, E4], B4, 0.56),      # insecure: minor, tense
    (45.12, 51.64, [F4, A4, C5], A4, 0.62),      # credit: warm subdominant
    (51.64, 56.76, [A3, C4, E4], E4, 0.54),      # memory: thinning
    (56.76, 61.04, [A3, C4, E4, A4], A4, 0.68),  # close: full tonic
]


def env(t, start, end, attack=0.35, release=0.5):
    """Smooth per-section fade so sections never click."""
    if t < start or t >= end:
        return 0.0
    a = min(1.0, (t - start) / attack) if attack > 0 else 1.0
    r = min(1.0, (end - t) / release) if release > 0 else 1.0
    return max(0.0, min(a, r)) ** 1.4


def tone(freq, t):
    """A soft pad voice: fundamental plus two quiet partials, gentle vibrato."""
    vib = 1.0 + 0.0016 * math.sin(2 * math.pi * 4.6 * t)
    w = math.sin(2 * math.pi * freq * vib * t)
    w += 0.26 * math.sin(2 * math.pi * freq * 2 * t + 0.7)
    w += 0.09 * math.sin(2 * math.pi * freq * 3 * t + 1.4)
    return w / 1.35


def bellish(freq, dt):
    """Plucked guide note for the melody: fast decay, bright partial."""
    if dt < 0:
        return 0.0
    a = math.exp(-dt * 2.6)
    return (math.sin(2 * math.pi * freq * dt) +
            0.30 * math.sin(2 * math.pi * freq * 3.01 * dt)) * a


def main():
    samples = [0.0] * N
    for start, end, chord, melody, level in SECTIONS:
        i0, i1 = int(start * SR), min(N, int(end * SR))
        # pad: one voice per chord tone, slightly detuned against itself
        for ci, f in enumerate(chord):
            det = 1.0 + (ci - 1) * 0.0012
            amp = level * (0.30 if ci == 0 else 0.22)
            for i in range(i0, i1):
                t = i / SR
                e = env(t, start, end)
                if e == 0.0:
                    continue
                # slow swell inside the section
                s = math.sin(math.pi * min(1.0, (t - start) / max(0.001, end - start)))
                samples[i] += amp * e * (0.45 + 0.55 * s) * tone(f * det, t)
        # melody guide: dotted quarter pulse
        if melody:
            step = 1.62
            k = 0
            while start + k * step < end:
                nt = start + k * step
                for i in range(int(nt * SR), min(i1, int((nt + 0.9) * SR))):
                    t = i / SR
                    samples[i] += level * 0.16 * bellish(melody, t - nt) * env(t, start, end, 0.05, 0.25)
                k += 1

    # gentle low-pass (one-pole) so the bed sits behind a voice, then soft limit
    alpha = 0.16
    prev = 0.0
    peak = 0.0
    for i in range(N):
        prev = prev + alpha * (samples[i] - prev)
        samples[i] = prev
        peak = max(peak, abs(prev))
    gain = 0.34 / peak if peak else 0.0

    frames = bytearray()
    for v in samples:
        x = max(-1.0, min(1.0, v * gain))
        frames += struct.pack("<hh", int(x * 32767), int(x * 32767))

    with wave.open(OUT, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(bytes(frames))
    print("wrote", OUT, "peak", round(peak, 4), "gain", round(gain, 4))


if __name__ == "__main__":
    main()
