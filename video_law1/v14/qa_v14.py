#!/usr/bin/env python3
"""qa_v14.py — the audit, automated.

AUDIT_2026-12-06 ne jo naapa tha (motionless %, caption churn, stem balance,
ink coverage) woh ab har build par khud naapa jata hai, taake koi bhi naya cut
inko dobara na tor sake.

    python v14/qa_v14.py                 # latest v14 mp4
    python v14/qa_v14.py <file.mp4> [...] # any set of files, side by side
"""
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
from ffbin import FF  # noqa: E402

TARGETS = {
    "motionless_pct": ("<=", 12.0),      # audit: v1 65 %, B5 54 %, ref 37 %, v13 2 %
    "frozen_stretch_s": ("<=", 1.5),     # audit: v1 4.0 s, ref 1.2 s
    "caption_churn": ("<=", 12.0),       # audit: reference 4.2, v13 6.2, shorts 22.4
    "ink_pct": (">=", 18.0),             # audit: B5 8.6 %, ref 17.1 %
    "lufs": ("between", (-14.5, -13.3)),
    "lra": (">=", 1.5),
    "peak_dbfs": ("<=", -0.9),
}


def probe_image(path, fps=4, w=180):
    d = tempfile.mkdtemp(prefix="qa_")
    subprocess.run([FF, "-v", "error", "-y", "-i", path, "-vf", f"fps={fps},scale={w}:-1",
                    "-pix_fmt", "rgb24", os.path.join(d, "%04d.png")], check=True)
    fs = sorted(os.listdir(d))
    return [np.asarray(Image.open(os.path.join(d, f)).convert("L"), dtype=np.float32) for f in fs]


def measure(path):
    """picture numbers, all measured on the encoded file"""
    fr = probe_image(path)
    h = fr[0].shape[0]
    dif = np.array([np.abs(fr[i] - fr[i - 1]).mean() for i in range(1, len(fr))])
    dur = len(fr) / 4.0
    motionless = float((dif < 0.8).mean() * 100)
    run = best = 0
    for v in dif:
        run = run + 1 if v < 0.8 else 0
        best = max(best, run)
    caps = np.array([np.abs(fr[i] - fr[i - 1])[int(h * .55):, :].mean()
                     for i in range(1, len(fr))])
    ink = []
    for f in fr[::4]:
        bg = np.median(f)
        ink.append(float((np.abs(f - bg) > 18).mean() * 100))
    return dict(duration_s=round(dur, 2), motionless_pct=round(motionless, 1),
                frozen_stretch_s=round(best * .25, 2),
                caption_churn=round(float(caps.mean()), 2),
                ink_pct=round(float(np.mean(ink)), 1),
                cut_events=int((dif > max(2.0, 6 * np.median(dif))).sum()))


def loudness(path):
    out = subprocess.run([FF, "-hide_banner", "-nostats", "-i", path,
                          "-af", "ebur128=peak=true", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    tail = out[out.rfind("Summary:"):]
    def grab(key):
        for line in tail.splitlines():
            if key in line:
                return float(line.split(":")[-1].strip().split()[0])
        return float("nan")
    return dict(lufs=round(grab("I:"), 2), lra=round(grab("LRA:"), 2),
                peak_dbfs=round(grab("Peak:"), 2))


def check(m):
    rows = []
    for k, (op, tgt) in TARGETS.items():
        if k not in m:
            continue
        v = m[k]
        if op == "<=":
            ok = v <= tgt
        elif op == ">=":
            ok = v >= tgt
        else:
            ok = tgt[0] <= v <= tgt[1]
        rows.append((k, v, tgt, ok))
    return rows


def main():
    files = sys.argv[1:]
    if not files:
        cand = [os.path.join(ROOT, "v14out", "Law1_v14_NEXT_LEVEL_9x16.mp4"),
                os.path.join(ROOT, "v3out", "Law1_v6_CINEMATIC_9x16.mp4"),
                os.path.join(ROOT, "out", "MonarchVoice_Law1_Never_Outshine_The_Master_9x16.mp4")]
        files = [f for f in cand if os.path.exists(f)]
    report = {}
    for f in files:
        print(f"\n=== {os.path.relpath(f, ROOT)}")
        m = measure(f)
        m.update(loudness(f))
        rows = check(m)
        for k, v, tgt, ok in rows:
            print(f"   {'PASS' if ok else 'FAIL'}  {k:18s} {v:>8}   target {tgt}")
        m["pass"] = all(r[3] for r in rows)
        report[os.path.basename(f)] = m
        print(f"   -> {'PASS' if m['pass'] else 'FAIL'}   {json.dumps(m, default=str)}")
    out = os.path.join(HERE, "qa_v14.json")
    json.dump(report, open(out, "w"), indent=1)
    print("\nwrote", out)
    return 0 if all(v.get("pass") for v in report.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
