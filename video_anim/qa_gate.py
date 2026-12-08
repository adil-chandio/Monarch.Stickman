#!/usr/bin/env python3
"""Monarch auto-QA gate — one command, pass/fail JSON.

Usage:
  FFMPEG=/path/to/ffmpeg python qa_gate.py VIDEO.mp4 \
      --fps 24 --w 1080 --h 1920 --dur 30.0 \
      --black-allow "0-0.6,29.5-30.0" --lufs-max -12.0 --tp-max -1.0

Checks: duration/fps/resolution/streams (ffprobe), freeze events,
black events (vs allowed windows), integrated LUFS, true peak,
signalstats YMIN floor (never prints illegal black).
Exit 0 = PASS, 1 = FAIL. Prints machine JSON to stdout.
"""
import argparse, json, os, re, subprocess, sys, shutil

FF = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
if not FF:
    sys.exit("FFMPEG env var or ffmpeg on PATH required")

p = argparse.ArgumentParser()
p.add_argument("video")
p.add_argument("--fps", type=float, default=24.0)
p.add_argument("--w", type=int, default=1080)
p.add_argument("--h", type=int, default=1920)
p.add_argument("--dur", type=float, default=None, help="expected duration seconds (±0.1)")
p.add_argument("--black-allow", default="", help="comma list of allowed black windows a-b,a-b")
p.add_argument("--lufs-max", type=float, default=-12.0, help="integrated loudness must be <= this (less hot)")
p.add_argument("--lufs-min", type=float, default=-16.0, help="integrated loudness must be >= this")
p.add_argument("--tp-max", type=float, default=-1.0, help="true peak dBTP must be <= this")
p.add_argument("--ymin-min", type=int, default=16, help="minimum signalstats YMIN allowed")
p.add_argument("--freeze-max", type=int, default=0)
a = p.parse_args()

out = {}
def run(args):
    return subprocess.run(args, capture_output=True, text=True)

# --- container probe via ffmpeg -i (imageio ships no ffprobe)
probe = run([FF, "-hide_banner", "-i", a.video])
err = probe.stderr
m_dur = re.search(r"Duration:\s*(\d+):(\d+):([\d.]+)", err)
dur = int(m_dur.group(1)) * 3600 + int(m_dur.group(2)) * 60 + float(m_dur.group(3))
v_m = re.search(r"Stream #\d+:\d+(?:\[[^\]]*\])?(?:\([a-z]+\))?: Video: ([a-z0-9_]+).*?(\d{3,5})x(\d{3,5}).*?([\d.]+) fps", err)
a_m = re.findall(r"Stream #\d+:\d+(?:\[[^\]]*\])?(?:\([a-z]+\))?: Audio: ([a-z0-9_]+)", err)
out["duration"] = round(dur, 3)
out["streams"] = {"video": 1 if v_m else 0, "audio": len(a_m)}
vs = [{"codec_name": v_m.group(1), "width": int(v_m.group(2)), "height": int(v_m.group(3)), "fps": float(v_m.group(4))}] if v_m else []
as_ = a_m
checks = []
ok_flag = True
def chk(name, cond, detail=""):
    global ok_flag
    checks.append({"check": name, "pass": bool(cond), "detail": detail})
    if not cond:
        ok_flag = False

chk("duration_30s" if a.dur == 30.0 else "duration", abs(dur - a.dur) <= 0.15 if a.dur else True, f"{dur:.3f}s")
if vs:
    v = vs[0]
    chk("resolution", v["width"] == a.w and v["height"] == a.h, f"{v['width']}x{v['height']}")
    chk("fps", abs(v["fps"] - a.fps) < 0.05, f"{v['fps']:.3f}")
    out["video_codec"] = v["codec_name"]
chk("audio_present", len(as_) >= 1, f"audio streams={len(as_)}")

# --- freezedetect
fr = run([FF, "-hide_banner", "-i", a.video, "-vf", "freezedetect=n=-45dB:d=0.5", "-an", "-f", "null", "-"])
freezes = re.findall(r"freeze_start", fr.stderr)
chk("freeze_events", len(freezes) <= a.freeze_max, f"{len(freezes)} events")

# --- blackdetect
bd = run([FF, "-hide_banner", "-i", a.video, "-vf", "blackdetect=d=0.2:pic_th=0.10", "-an", "-f", "null", "-"])
black_hits = [(float(m.group(1)), float(m.group(2))) for m in re.finditer(
    r"black_start:([\d.]+) black_end:([\d.]+)", bd.stderr)]
allowed = []
for spec in a.black_allow.split(","):
    spec = spec.strip()
    if spec:
        s, e = spec.split("-")
        allowed.append((float(s), float(e)))
unexpected = []
for (s, e) in black_hits:
    covered = any(s >= al - 0.06 and e <= ae + 0.06 for al, ae in allowed)
    if not covered:
        unexpected.append([round(s, 2), round(e, 2)])
chk("black_windows", not unexpected, f"unexpected={unexpected} allowed={allowed}")
out["black_hits"] = [[round(s, 3), round(e, 3)] for s, e in black_hits]

# --- loudness + true peak (ebur128)
lu = run([FF, "-hide_banner", "-i", a.video, "-af", "ebur128=peak=true", "-f", "null", "-"])
integ = re.search(r"^\s*I:\s*(-?[\d.]+)\s*LUFS", lu.stderr, re.M)
peak = re.search(r"^\s*Peak:\s*(-?[\d.]+)\s*dBTP", lu.stderr, re.M) or re.search(r"^\s*Peak:\s*(-?[\d.]+)\s*dBFS", lu.stderr, re.M)
ili, tp = (float(integ.group(1)) if integ else None, float(peak.group(1)) if peak else None)
chk("loudness", ili is not None and a.lufs_min <= ili <= a.lufs_max, f"{ili} LUFS (want {a.lufs_min}..{a.lufs_max})")
chk("true_peak", tp is not None and tp <= a.tp_max, f"{tp} dBTP (want <= {a.tp_max})")
out["lufs"] = ili
out["true_peak_dbtp"] = tp

# --- signalstats, window-aware: YMIN < threshold only allowed inside black-allow windows
ss = run([FF, "-hide_banner", "-i", a.video, "-vf",
          "signalstats,metadata=print:key=lavfi.signalstats.YMIN", "-an", "-f", "null", "-"])
frame_t, ymins = None, []
for line in (ss.stderr + ss.stdout).splitlines():
    m_t = re.search(r"pts_time:([\d.]+)", line)
    if m_t:
        frame_t = float(m_t.group(1)); continue
    m_y = re.search(r"lavfi\.signalstats\.YMIN=(\d+)", line)
    if m_y and frame_t is not None:
        ymins.append((frame_t, int(m_y.group(1))))
ymin_all = [y for _, y in ymins]
floor = min(ymin_all) if ymin_all else None
violations = [(t, y) for (t, y) in ymins if y < a.ymin_min
              and not any(al - 0.06 <= t <= ae + 0.06 for al, ae in allowed)]
chk("ymin_floor", floor is not None and not violations,
    f"min YMIN={floor}, sub-floor frames outside allowed windows={[(round(t,2),y) for t,y in violations][:6]}")
out["ymin_min"] = floor
out["ymin_violations_outside_allowed"] = len(violations)

out["checks"] = checks
out["pass"] = ok_flag
print(json.dumps(out, indent=2))
sys.exit(0 if ok_flag else 1)
