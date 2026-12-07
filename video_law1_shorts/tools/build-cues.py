#!/usr/bin/env python3
"""build-cues.py — recover the short's cue grid from the published cut.

`ledger/cues.json` is decoded from the per-line TTS files, and those files are not
in the repo, so a fresh clone had no cue sheet and the renderer could not run.
The published `ledger/output/short-g3.mp4` still contains the finished mix, so the
grid is measured from it:

  1. take the voice band (300-3200 Hz) and follow its envelope against a ~1 s
     running floor — the bed is steady, so a rise above that floor is speech;
  2. that gives the phrase regions (11 of them in this cut);
  3. the 21 spoken words of script.json are distributed across those regions in
     order, weighted by syllables, so each region holds a whole number of words;
  4. script.json's authored cue grouping (`w` weights) then cuts the words into
     the caption groups, and each cue owns its own start/end.

The result is an *energy* alignment, not a phoneme alignment: word onsets inside
a region drift by up to ~100 ms. That is good enough to lay picture, captions and
cuts back on the cut, and it is stated here rather than implied.
"""
import json
import os
import subprocess
import sys

import numpy as np
from scipy.signal import butter, lfilter
from scipy.ndimage import median_filter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "..", "video_law1"))
from ffbin import FF  # noqa: E402

SR = 16000
SRC = os.path.join(ROOT, "ledger", "output", "short-g3.mp4")


def decode(path):
    raw = subprocess.run([FF, "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR),
                          "-f", "s16le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def regions_of(x):
    b, a = butter(4, [300 / (SR / 2), 3200 / (SR / 2)], btype="band")
    v = lfilter(b, a, x)
    w = int(0.02 * SR)
    env = np.array([np.sqrt((v[i:i + w] ** 2).mean()) for i in range(0, len(v) - w, w)])
    db = 20 * np.log10(np.maximum(env, 1e-9))
    act = db - median_filter(db, size=51)          # ~1 s running floor
    voiced = act > 3.5
    out, i, n = [], 0, len(voiced)
    while i < n:
        if voiced[i]:
            j = i
            while j < n:
                if voiced[j]:
                    j += 1
                else:
                    k = j
                    while k < n and not voiced[k] and (k - j) * 0.02 < 0.28:
                        k += 1
                    if k < n and voiced[k]:
                        j = k
                    else:
                        break
            if (j - i) * 0.02 > 0.25:
                out.append((i * 0.02, j * 0.02))
            i = j
        else:
            i += 1
    return out


def syllables(word):
    """vowel groups — the same estimate caption-timing.mjs uses"""
    w = "".join(c for c in word.lower() if c.isalpha())
    groups, prev = 0, False
    for c in w:
        v = c in "aeiouy"
        if v and not prev:
            groups += 1
        prev = v
    return max(1, groups)


def build():
    script = json.load(open(os.path.join(ROOT, "ledger", "script.json")))
    lines = script["lines"]
    x = decode(SRC)
    total_s = len(x) / SR
    regs = regions_of(x)
    if not regs:
        raise SystemExit("no speech regions found in " + SRC)

    # every spoken word, in order, with its syllable weight
    words = []
    for li, line in enumerate(lines):
        for tok in line["text"].split():
            words.append(dict(text=tok, line=li, syl=syllables(tok)))
    syl = np.array([w["syl"] for w in words], dtype=float)
    reg_dur = np.array([b - a for a, b in regs], dtype=float)
    # words per region, proportional to that region's share of the speech
    share = reg_dur / reg_dur.sum()
    target = np.maximum(1, np.round(share * len(words)).astype(int))
    while target.sum() > len(words):
        target[np.argmax(target - share * len(words))] -= 1
    while target.sum() < len(words):
        target[np.argmin(target)] += 1

    # place words: inside a region, spread by syllable weight
    wi = 0
    for (a, b), k in zip(regs, target):
        k = min(k, len(words) - wi)
        if k <= 0:
            continue
        sl = syl[wi:wi + k]
        edges = np.concatenate([[0], np.cumsum(sl) / sl.sum()])
        for j in range(k):
            words[wi + j]["start"] = round(a + (b - a) * edges[j], 3)
            words[wi + j]["end"] = round(a + (b - a) * edges[j + 1], 3)
        wi += k
    last_end = regs[-1][1]
    for w in words:
        w.setdefault("start", round(last_end, 3))
        w.setdefault("end", round(last_end + 0.2, 3))

    # script cue grouping -> cues
    cues, cursor = [], 0
    for li, line in enumerate(lines):
        mine = [w for w in words if w["line"] == li]
        weights = [c.get("w", len(c["text"].split())) for c in line["cues"]]
        if sum(weights) != len(mine):
            raise SystemExit(f"line {li}: cue weights {sum(weights)} != words {len(mine)}")
        pos = 0
        for ci, cue in enumerate(line["cues"]):
            k = weights[ci]
            chunk = mine[pos:pos + k]
            pos += k
            cues.append(dict(start=chunk[0]["start"], end=round(chunk[-1]["end"] + 0.02, 3),
                             text=cue["text"], speaker=line["speaker"], plate=line["plate"],
                             line=li, stress=cue.get("stress", []),
                             words=[dict(text=w["text"], start=w["start"], end=w["end"]) for w in chunk]))
        cursor = mine[-1]["end"]

    # chain the cues inside a line; hold the last one so the button can land
    for i in range(len(cues) - 1):
        if cues[i]["line"] == cues[i + 1]["line"]:
            cues[i]["end"] = max(cues[i]["start"] + 0.12, cues[i + 1]["start"])
    cues[-1]["end"] = round(cues[-1]["end"] + 0.6, 3)

    out = dict(duration=round(total_s, 2), source="energy-aligned from " + os.path.basename(SRC),
               regions=[[round(a, 2), round(b, 2)] for a, b in regs], cues=cues)
    p = os.path.join(ROOT, "ledger", "cues.json")
    json.dump(out, open(p, "w"), indent=1)
    print(f"{len(cues)} cues · speech {cursor:.2f}s · cut {total_s:.2f}s -> {p}")
    for c in cues:
        print(f"  {c['start']:6.2f}-{c['end']:6.2f} L{c['line']} {c['speaker']:4s} {c['text']}")


if __name__ == "__main__":
    build()
