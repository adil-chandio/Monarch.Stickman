#!/usr/bin/env python3
"""qa-short.py — measure the short the way a viewer experiences it.

Not "did it encode" — four things that make a cut feel alive or dead:

  1. freeze      longest run of frames with no visible change (dead air on screen)
  2. motionless  share of the runtime with no visible change (a slideshow score)
  3. churn       mean frame-to-frame change (too low = static, too high = noise)
  4. loop        difference between the first and last frame, plus the ink level
                 (a cut that ends where it began can be replayed without a jump)

Run:  python tools/qa-short.py ledger/output/short-g4.mp4
"""
import json
import subprocess
import sys

import numpy as np

sys.path.insert(0, "/home/user/Monarch.Stickman/video_law1")
from ffbin import FF  # noqa: E402

W, H = 360, 640


def frames(path):
    raw = subprocess.run([FF, "-v", "error", "-i", path, "-vf", f"scale={W}:{H}",
                          "-pix_fmt", "gray", "-f", "rawvideo", "-"],
                         capture_output=True).stdout
    n = len(raw) // (W * H)
    return np.frombuffer(raw[: n * W * H], dtype=np.uint8).reshape(n, H, W).astype(np.float32)


def main(path):
    f = frames(path)
    n = len(f)
    diff = np.abs(np.diff(f, axis=0)).mean(axis=(1, 2))
    fps = 60.0
    dead = diff < 0.35                       # below this a frame reads as frozen
    # longest run
    best = cur = 0
    for d in dead:
        cur = cur + 1 if d else 0
        best = max(best, cur)
    loop_diff = float(np.abs(f[0] - f[-1]).mean())
    ink = float((f < 235).mean())
    out = dict(
        frames=n, seconds=round(n / fps, 2),
        motionless_pct=round(100 * dead.mean(), 2),
        freeze_s=round(best / fps, 2),
        churn=round(float(diff.mean()), 2),
        loop_diff=round(loop_diff, 2),
        ink_pct=round(100 * ink, 1),
    )
    print(json.dumps(out, indent=1))
    return out


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "ledger/output/short-g4.mp4")
