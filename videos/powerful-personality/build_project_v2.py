#!/usr/bin/env python3
"""Build v2 (next-level) project: Ryan V4-style detailed scenes, bold rounded
headings (Nunito 900), quiet Noto captions, semantic sequential builds.
Reuses v1 narration.wav timing/captions and chunk shot boundaries.
Run from repo root: .tools/venv/bin/python videos/powerful-personality/build_project_v2.py
"""
import json
import math
import os
import subprocess

from PIL import Image, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PROJ = os.path.join(ROOT, "videos", "powerful-personality")
SKILL_FONTS = os.path.join(PROJ, "assets-custom", "fonts")
NUNITO = os.path.join(SKILL_FONTS, "Nunito.ttf")

RED = "#E2483A"
YELLOW = "#E9A820"
GREY = "#767A74"
INK = "#191916"


def measure(text, size):
    f = ImageFont.truetype(NUNITO, size)
    return f.getlength(text)


def wrap_lines(text, size, max_w):
    lines, cur = [], ""
    for wd in text.split():
        trial = f"{cur} {wd}".strip()
        if cur and measure(trial, size) > max_w:
            lines.append(cur)
            cur = wd
        else:
            cur = trial
    if cur:
        lines.append(cur)
    return lines


def kf(dur, points):
    return [{"t": round(f * dur, 3), **k} for f, k in points]


def scene_keys(dur, x, y, w):
    keys = [
        {"t": 0.0, "x": x, "y": y + 38, "w": w, "alpha": 0, "angle": 0.0},
        {"t": round(min(0.55, dur * 0.12), 3), "x": x, "y": y, "w": w, "alpha": 1, "angle": 0.0},
    ]
    t, i = keys[-1]["t"], 0
    while t < dur - 0.45:
        t = round(t + 1.15, 3)
        if t >= dur - 0.1:
            break
        s = 1 if i % 2 == 0 else -1
        keys.append({"t": t, "x": x + 10 * s, "y": y - 6 * s, "w": w, "angle": 0.012 * s})
        i += 1
    keys.append({"t": round(dur - 0.06, 3), "x": x, "y": y, "w": w, "angle": 0.0})
    return keys


def main():
    old = json.load(open(os.path.join(PROJ, "project.json")))
    captions = old["captions"]
    times = [(s["start"], s["end"]) for s in old["shots"]]
    assert len(times) == 8, times

    narr = os.path.join(PROJ, "narration.wav")
    probe = subprocess.run([os.path.join(ROOT, ".tools", "bin", "ffprobe"), "-v", "error",
                            "-show_format", "-of", "json", narr],
                           capture_output=True, text=True, check=True)
    shim_dur = float(json.loads(probe.stdout)["format"]["duration"])
    ambience_end = math.floor((shim_dur + 0.2 + 0.6) * 1000) / 1000

    # (heading, size, heading_w, subline, accent, scene, target_h, chips, prop, intent, scene_reason)
    SPECS = [
        ("A POWERFUL MAN", 88, 1020, "NOT LOUD. NEVER DESPERATE.", YELLOW, "scene-hook", 880,
         [("CALM.", 60, INK, 0.38), ("FOCUSED.", 60, INK, 0.56), ("UNSHAKABLE.", 60, RED, 0.74)],
         ("@b1/idea-bulb-crayon.png", 215),
         "Hook: confident arms-crossed man in a detailed office scene under a bold heading, three trait words build below.",
         "Confident figure settles into the office scene and holds steady with a subtle sway"),
        ("CONTROL YOUR EMOTIONS", 96, 920, "BEFORE YOU REACT", RED, "scene-emotions", 830,
         [("PAUSE FIRST.", 66, INK, 0.42), ("REGRET LATER.", 66, RED, 0.68)],
         None,
         "Calm pause gesture at the desk is the focal action; the pause-first payoff builds below the scene.",
         "Seated figure raises the pause hand and the whole desk scene breathes with a gentle sway"),
        ("SPEAK LESS. LISTEN MORE.", 96, 920, "IN EVERY ROOM", YELLOW, "scene-listen", 720,
         [("FEW WORDS.", 66, INK, 0.42), ("MORE WEIGHT.", 66, INK, 0.68)],
         ("@b1/idea-note-crayon.png", 200),
         "Two-man table scene shows talking versus listening; the few-words payoff builds below.",
         "Listening scene holds while the note prop slides in and settles beside the payoff text"),
        ("DISCIPLINE EVERY DAY", 96, 780, "ESPECIALLY ON HARD DAYS", RED, "scene-discipline", 700,
         [("WAKE UP.", 60, INK, 0.36), ("TRAIN HARD.", 60, INK, 0.54), ("FINISH.", 60, RED, 0.72)],
         ("@b1/calendar-crayon.png", 210),
         "Sunrise push-up training scene with alarm, dumbbells and checked calendar; daily-action words build below.",
         "Training scene holds with sway while the calendar prop settles in beside the action words"),
        ("BECOME COMPETENT", 96, 920, "EARNED, NEVER FAKED", YELLOW, "scene-competence", 740,
         [("REAL SKILL.", 66, INK, 0.42), ("REAL CONFIDENCE.", 66, RED, 0.68)],
         ("@b1/idea-bulb-crayon.png", 205),
         "Man working at a laptop with books and coin jar gives a thumbs up; skill-to-confidence payoff builds below.",
         "Competent worker scene sways gently while the bulb prop rises and settles beside the payoff"),
        ("SET STRONG BOUNDARIES", 96, 920, "NO APOLOGY. NO EXPLANATION.", RED, "scene-boundaries", 740,
         [("SAY NO.", 118, RED, 0.45), ("WITHOUT FEAR.", 54, INK, 0.72)],
         None,
         "Firm stop gesture in the doorway; the big NO payoff stamps in below the scene.",
         "Doorway scene holds firm with a subtle sway as the boundary message lands"),
        ("CARRY YOURSELF LIKE A KING", 88, 980, "HOW HE CARRIES HIMSELF", YELLOW, "scene-presence", 700,
         [("POSTURE.", 60, INK, 0.36), ("EYES.", 60, INK, 0.54), ("PRESENCE.", 60, RED, 0.72)],
         None,
         "Confident hallway walk past onlookers; posture, eyes and presence words build below.",
         "Walking figure scene drifts gently with sway under the presence payoff words"),
        ("MASTER YOURSELF", 104, 900, "EARN RESPECT. EVERY DAY.", RED, "scene-closing", 740,
         [("START TODAY.", 92, INK, 0.55)],
         None,
         "Closing podium sunrise scene; START TODAY payoff lands with a red underline below.",
         "Podium figure holds powerful and still with a slow gentle sway for the closing"),
    ]

    shots, sfx = [], []
    for idx, (heading, hsize, hw, subline, accent, scene, target_h, chips, prop, intent, scene_reason) in enumerate(SPECS):
        s, e = times[idx]
        dur = e - s
        n = idx + 1
        layers = []

        lines = wrap_lines(heading, hsize, hw)
        heading_h = len(lines) * hsize * 1.22
        hx, hy = 90, 205
        layers.append({
            "id": f"s{n}-heading", "type": "text", "text": heading, "x": hx, "y": hy,
            "w": hw, "size": hsize, "bold": True,
            "keys": kf(dur, [(0.0, {"y": hy + 22}), (0.09, {"y": hy})]),
        })
        uw = min(hw, max(measure(ln, hsize) for ln in lines) + 12)
        uy = round(hy + heading_h + 16)
        layers.append({
            "id": f"s{n}-heading-line", "type": "underline", "x": hx + 4, "y": uy, "w": round(uw),
            "color": accent, "lineWidth": 8,
            "keys": kf(dur, [(0.03, {"progress": 0}), (0.16, {"progress": 1})]),
        })
        sy = uy + 40
        layers.append({
            "id": f"s{n}-subline", "type": "text", "text": subline, "x": hx, "y": sy,
            "w": 1030, "size": 40, "bold": True, "color": GREY, "from": round(dur * 0.06, 3),
            "keys": kf(dur, [(0.06, {"y": sy + 14}), (0.16, {"y": sy})]),
        })

        # scene image sized by target height, capped by width/safe area
        with Image.open(os.path.join(PROJ, "assets-v2", f"{scene}-cut.png")) as im:
            iw, ih = im.size
        sc_y = round(sy + 86)
        sc_w = target_h * iw / ih
        sc_h = target_h
        if sc_w > 940:
            sc_w, sc_h = 940, 940 * ih / iw
        if sc_h > 820:
            sc_h, sc_w = 820, 820 * iw / ih
        sc_w, sc_h = round(sc_w), round(sc_h)
        sc_x = round((1280 - sc_w) / 2)
        layers.append({
            "id": f"s{n}-scene", "type": "image", "path": f"assets-v2/{scene}-cut.png",
            "x": sc_x, "y": sc_y, "w": sc_w,
            "motion": {"role": "actor", "reason": scene_reason},
            "keys": scene_keys(dur, sc_x, sc_y, sc_w),
        })
        sfx.append({"time": round(s + 0.35, 3), "kind": "pop", "gain": 0.025})

        info_y = round(sc_y + sc_h + 44)
        # prop beside the info build
        if prop:
            ppath, pw = prop
            px, py = 862, info_y - 26
            pkeys = kf(dur, [
                (0.16, {"x": px + 36, "y": py + 46, "w": pw, "alpha": 0, "angle": -0.14}),
                (0.30, {"x": px, "y": py, "w": pw, "alpha": 1, "angle": 0.05}),
                (0.42, {"x": px - 6, "y": py - 6, "w": pw, "angle": -0.03}),
                (0.62, {"x": px + 5, "y": py + 4, "w": pw, "angle": 0.025}),
                (0.82, {"x": px, "y": py, "w": pw, "angle": 0.0}),
                (0.98, {"x": px, "y": py, "w": pw, "angle": 0.0}),
            ])
            layers.append({
                "id": f"s{n}-prop", "type": "image", "path": ppath, "x": px, "y": py, "w": pw,
                "motion": {"role": "prop", "reason": "Story prop slides in and settles beside the payoff text as its meaning arrives"},
                "keys": pkeys,
            })
            sfx.append({"time": round(s + dur * 0.30, 3), "kind": "paper", "gain": 0.02})

        # payoff chips
        chip_y_cursor = info_y
        for ci, (ctext, csize, ccolor, frac) in enumerate(chips):
            cy = chip_y_cursor
            chip_y_cursor = cy + round(csize * 1.45 + 18)
            layers.append({
                "id": f"s{n}-chip{ci+1}", "type": "text", "text": ctext, "x": hx, "y": cy,
                "w": 720 if prop else 1030, "size": csize, "bold": True, "color": ccolor,
                "from": round(dur * frac, 3),
                "keys": kf(dur, [(frac, {"y": cy + 28}), (frac + 0.07, {"y": cy})]),
            })
            sfx.append({"time": round(s + dur * frac + 0.06, 3),
                        "kind": "chime" if idx == 7 else "tap", "gain": 0.022})
            if idx in (2, 7) and ci == len(chips) - 1:
                # info underline under final payoff (S3 yellow, S8 red full)
                iw2 = min(1000, measure(ctext, csize) + 12)
                layers.append({
                    "id": f"s{n}-info-line", "type": "underline", "x": hx + 4, "y": round(cy + csize * 1.22 + 10),
                    "w": round(iw2), "color": accent, "lineWidth": 7,
                    "keys": kf(dur, [(frac + 0.07, {"progress": 0}), (frac + 0.22, {"progress": 1})]),
                })

        shots.append({
            "id": f"s{n}-shot", "start": round(s, 3), "end": round(e, 3),
            "portrait": {
                "intent": intent,
                "regions": [{
                    "id": f"s{n}-main-region", "role": "actor",
                    "layer_ids": [l["id"] for l in layers],
                    "region": {"x": 77, "y": 190, "w": 1049, "h": 1485},
                    "intent": "Heading, detailed scene and payoff build stay stacked inside the phone-safe picture area above the caption band, with the complete scene visible at phone size.",
                }],
            },
            "layers": layers,
        })
        print(f"s{n} heading_lines={lines} scene_y={sc_y} scene={sc_w}x{sc_h} info_y={info_y} "
              f"chips_bottom={info_y + sum(round(c[1] * 1.45 + 18) for c in chips)}")

    project = {
        "version": 1, "style": "B1", "width": 720, "height": 1280, "fps": 30,
        "font": "assets-custom/fonts/Nunito.ttf",
        "captionFont": "assets-custom/fonts/NotoSans.ttf",
        "caption_override": {
            "reason": "Match the approved Ryan V4 reference treatment: quiet readable sans captions instead of thin Caveat script, which the user rejected as low quality in v1.",
            "user_approval": "User on 2026-12-05: 'Yeh to bilkul hi low quality ha repo me skills Jo best videos bani hui ha unko Dekho na unka Kaam Dekho phr Aage brho tabHi next level lajke' — directed following the best approved reference videos in the skill repo for a next-level result.",
        },
        "voice": {"path": "narration.wav", "lead": 0.2, "tail": 0.6},
        "captions": captions,
        "shots": shots,
        "sfx": sfx,
        "ambience": [{"path": "../../.agents/skills/directing-stickman-videos/assets/b-audio-library/audio/music/bgm-decisions.mp3",
                      "start": 0, "end": ambience_end, "gain": 0.06}],
        "reference_review": {
            "author_id": "arena-agent",
            "capability": {
                "mode": "limited",
                "environment": "Arena sandbox; Node 22; ffmpeg via imageio-ffmpeg (.tools/bin); ffprobe shim (.tools/bin/ffprobe); TTS via Arena voice-00",
                "limitations": [
                    {"capability": "Real ffprobe binary for frame-accurate media probing",
                     "observed": "Sandbox has no ffprobe and GitHub release downloads are blocked; a shim in .tools/bin/ffprobe parses ffmpeg -i output, exact WAV frame counts and decoded video frame counts",
                     "impact": "Durations and frame counts are verified through the shim, which may differ in edge cases from a real ffprobe build"},
                    {"capability": "Hand-authored Ryan V4 layered artwork at sample quality",
                     "observed": "v2 scenes are AI-generated detailed stickman scene illustrations in the Ryan style (office/desk/doorway/hallway environments with props and exaggerated expressions), cut out by connected-background removal; they are not the original artist's layered artwork",
                     "impact": "Candidate is a disclosed limited best effort targeting the Ryan V4 effect through story-specific scenes, bold reference typography and sequential builds; it is not sample-equivalent until independent review says so"},
                    {"capability": "Independent human sample-effect review before full production",
                     "observed": "Author agent inspected extracted frames and audio levels; no independent reviewer has watched the v2 preview yet in this sandbox",
                     "impact": "Preview approval and full render wait for the user's own review of the v2 preview.mp4; equivalence stays not_sample_equivalent until then"},
                ],
            },
        },
    }
    with open(os.path.join(PROJ, "project.json"), "w") as f:
        json.dump(project, f, indent=2)
    print("wrote project.json shots:", len(shots), "sfx:", len(sfx), "ambience_end:", ambience_end)


if __name__ == "__main__":
    main()
