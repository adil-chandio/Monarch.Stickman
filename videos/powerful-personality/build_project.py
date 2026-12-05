#!/usr/bin/env python3
"""Build narration.wav, transparent cut-outs, captions and project.json
for the Powerful Personality B1 portrait video. Run from repo root:
  .tools/venv/bin/python videos/powerful-personality/build_project.py
"""
import json
import os
import subprocess
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PROJ = os.path.join(ROOT, "videos", "powerful-personality")
FFMPEG = os.path.join(ROOT, ".tools", "bin", "ffmpeg")
SKILL = os.path.join(ROOT, ".agents", "skills", "directing-stickman-videos")

CHUNKS = [
    "A powerful man is not loud. He is calm, focused, and impossible to shake.",
    "Number one, control your emotions. Pause before you react, because anger makes weak men say things they regret.",
    "Number two, speak less and listen more. A calm man who uses few words carries more weight in any room.",
    "Number three, build discipline every day. Train your body, wake up early, and finish what you start, especially when you do not feel like it.",
    "Number four, become competent. Learn a valuable skill and earn your own money. Confidence built on real ability can never be faked.",
    "Number five, set strong boundaries. Say no without fear, and never chase approval or beg for respect.",
    "Number six, carry yourself like a king. Straight posture, steady eye contact, clean dress, and slow, confident movements.",
    "Remember, power is not about dominating others. It is about mastering yourself. Master yourself, and the world will respect you.",
]
LEAD, TAIL, GAP = 0.2, 0.6, 0.35
SR = 24000


def cutout(src, dst):
    from PIL import Image
    im = Image.open(src).convert("RGB")
    px = im.load()
    w, h = im.size
    alpha = Image.new("L", (w, h), 0)
    ap = alpha.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            lum = min(r, g, b)
            a = max(0, min(255, int((242 - lum) * 255 / 130)))
            ap[x, y] = a
    out = Image.merge("RGBA", (*im.split(), alpha))
    bbox = out.split()[3].point(lambda v: 255 if v > 40 else 0).getbbox()
    if bbox:
        pad = 24
        box = (max(0, bbox[0] - pad), max(0, bbox[1] - pad),
               min(w, bbox[2] + pad), min(h, bbox[3] + pad))
        out = out.crop(box)
    out.save(dst)
    print("cutout", os.path.basename(dst), out.size)


def width_for_height(name, target_h):
    from PIL import Image
    with Image.open(os.path.join(PROJ, "assets-custom", name)) as im:
        iw, ih = im.size
    return round(target_h * iw / ih)


def decode_chunk(i):
    src = os.path.join(PROJ, "audio_chunks", f"chunk-{i:02d}.mp3")
    dst = os.path.join(PROJ, "audio_chunks", f"chunk-{i:02d}.wav")
    subprocess.run([FFMPEG, "-y", "-v", "error", "-i", src, "-ar", str(SR),
                    "-ac", "1", "-f", "wav", dst], check=True)
    with wave.open(dst) as wf:
        frames = wf.getnframes()
        return wf.readframes(frames), frames / SR


def main():
    os.makedirs(os.path.join(PROJ, "assets-custom"), exist_ok=True)
    for name in ["confident-arms-crossed", "calm-pause", "training-pushup", "confident-walk", "sitting-thinking"]:
        cutout(os.path.join(PROJ, "assets-custom", f"{name}.png"),
               os.path.join(PROJ, "assets-custom", f"{name}-cut.png"))

    pcm_parts, durations = [], []
    silence = b"\x00" * int(SR * GAP) * 2
    for i in range(1, 9):
        data, dur = decode_chunk(i)
        pcm_parts.append(data)
        durations.append(dur)
        if i < 8:
            pcm_parts.append(silence)
    narr = os.path.join(PROJ, "narration.wav")
    with wave.open(narr, "wb") as wf:
        wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(SR)
        wf.writeframes(b"".join(pcm_parts))
    print("durations", [round(d, 2) for d in durations], "total", round(sum(durations) + GAP * 7, 2))
    # Loader computes duration via ffprobe (shim here: centisecond precision).
    # Ambience end must be <= that duration yet cover rangeEnd within 0.002.
    import math as _math
    _probe = subprocess.run([os.path.join(ROOT, ".tools", "bin", "ffprobe"), "-v", "error",
                             "-show_format", "-of", "json", narr],
                            capture_output=True, text=True, check=True)
    _shim_dur = float(json.loads(_probe.stdout)["format"]["duration"])
    ambience_end = _math.floor((_shim_dur + LEAD + TAIL) * 1000) / 1000
    print("shim duration", _shim_dur, "ambience_end", ambience_end)

    # ---- captions: proportional word timing within each chunk ----
    captions = []
    starts = []
    t = LEAD
    for idx, (text, dur) in enumerate(zip(CHUNKS, durations)):
        starts.append(t)
        words = text.split()
        # group into cues of <=32 chars
        cues, cur = [], []
        for wd in words:
            trial = " ".join(cur + [wd])
            if cur and len(trial) > 32:
                cues.append(cur); cur = [wd]
            else:
                cur = trial.split()
        if cur:
            cues.append(cur)
        total_chars = len(text)
        pos = 0
        for cue in cues:
            cue_text = " ".join(cue)
            cstart = t + dur * pos / total_chars
            pos += len(cue_text) + 1
            cend = t + dur * pos / total_chars
            captions.append({"start": round(cstart, 3), "end": round(min(cend, t + dur) - 0.03, 3), "text": cue_text})
        t += dur + GAP
    total_end = t - GAP + TAIL

    def shot_times(i):
        s = starts[i]
        e = (starts[i + 1] if i < 7 else starts[i] + durations[i] + TAIL)
        return s, e

    def keys_for(dur, points):
        # points: list of (fraction, {key...})
        return [{"t": round(f * dur, 3), **k} for f, k in points]

    def figure_keys(dur, x, y, w, sway=25):
        return keys_for(dur, [
            (0.0, {"x": x - sway, "y": y + 18, "w": w, "alpha": 0}),
            (0.12, {"x": x, "y": y, "w": w, "alpha": 1}),
            (0.45, {"x": x + sway, "y": y - 14, "w": w}),
            (0.75, {"x": x - sway // 2, "y": y + 8, "w": w}),
            (0.98, {"x": x, "y": y, "w": w}),
        ])

    shots, sfx = [], []

    def add_shot(i, heading, subline, layers, intent, region_intent):
        s, e = shot_times(i)
        if i == 0:
            s = 0.0
        dur = e - s
        all_layers = [
            {"id": f"s{i+1}-heading", "type": "text", "text": heading, "x": 90, "y": 230, "w": 1020, "size": 86, "bold": True},
            {"id": f"s{i+1}-heading-line", "type": "underline", "x": 95, "y": 345, "w": 520,
             "keys": keys_for(dur, [(0.05, {"progress": 0}), (0.22, {"progress": 1})])},
            {"id": f"s{i+1}-subline", "type": "text", "text": subline, "x": 90, "y": 385, "w": 1000, "size": 52},
        ] + layers
        shots.append({
            "id": f"s{i+1}-shot", "start": round(s, 3), "end": round(e, 3),
            "portrait": {
                "intent": intent,
                "regions": [{"id": f"s{i+1}-main-region", "role": "actor",
                             "layer_ids": [l["id"] for l in all_layers],
                             "region": {"x": 80, "y": 200, "w": 1040, "h": 1460},
                             "intent": region_intent}],
            },
            "layers": all_layers,
        })
        sfx.append({"time": round(s + 0.3, 3), "kind": "pop", "gain": 0.02})

    def img_layer(i, name, path, x, y, w, dur, role_reason, kf=None, extra=None):
        layer = {"id": f"s{i+1}-{name}", "type": "image", "path": path, "x": x, "y": y, "w": w,
                 "motion": {"role": role_reason[0], "reason": role_reason[1]},
                 "keys": kf or figure_keys(dur, x, y, w)}
        if extra:
            layer.update(extra)
        return layer

    def pose_layer(i, name, pose, x, y, w, dur, role_reason, kf=None, extra=None):
        layer = {"id": f"s{i+1}-{name}", "type": "pose", "pose": pose, "x": x, "y": y, "w": w,
                 "motion": {"role": role_reason[0], "reason": role_reason[1]},
                 "keys": kf or figure_keys(dur, x, y, w)}
        if extra:
            layer.update(extra)
        return layer

    # S1 hook
    _, e1 = shot_times(0); d1 = e1 - shot_times(0)[0]
    add_shot(0, "A POWERFUL MAN", "is calm, not loud.", [
        img_layer(0, "hero", "assets-custom/confident-arms-crossed-cut.png", 380, 600, 520, d1,
                  ("actor", "Confident figure settles into a steady stance as the hook lands")),
        img_layer(0, "bulb", "@b1/idea-bulb-crayon.png", 900, 1180, 200, d1,
                  ("prop", "Idea bulb rises beside the figure to mark the lesson")),
    ], "Hook: confident figure centered under the big heading, above the caption band.",
       "Keep the full confident figure and bulb inside the phone-safe picture area.")

    # S2 emotions
    s, e = shot_times(1); d = e - s
    add_shot(1, "CONTROL YOUR EMOTIONS", "Pause before you react.", [
        img_layer(1, "hero", "assets-custom/calm-pause-cut.png", 440, 600, 400, d,
                  ("actor", "Calm figure raises a pause hand and holds steady")),
        pose_layer(1, "old-reaction", 0, 760, 1020, 280, d,
                   ("actor", "Shouting inset shows the old uncontrolled reaction fading away"),
                   kf=keys_for(d, [(0.0, {"x": 760, "y": 1020, "alpha": 1}),
                                   (0.3, {"x": 780, "y": 1040, "alpha": 0.85}),
                                   (0.55, {"x": 800, "y": 1060, "alpha": 0})]),
                   extra={"to": round(d * 0.6, 3)}),
        {"id": "s2-arrow", "type": "arrow", "x": 700, "y": 980, "w": 230,
         "keys": keys_for(d, [(0.35, {"progress": 0}), (0.55, {"progress": 1})])},
    ], "Calm pause gesture is the focal action; the shouting inset fades as control replaces reaction.",
       "Frame the pause hand, figure and fading shouting inset within the safe picture area.")

    # S3 speak less
    s, e = shot_times(2); d = e - s
    _sit_w3 = 990
    _sit_x3 = 105
    add_shot(2, "SPEAK LESS. LISTEN MORE.", "Few words. More weight.", [
        img_layer(2, "listener", "assets-custom/sitting-thinking-cut.png", _sit_x3, 780, _sit_w3, d,
                   ("actor", "Thinking listener holds a calm attentive pose with gentle sway")),
        img_layer(2, "note", "@b1/idea-note-crayon.png", 880, 1180, 220, d,
                  ("prop", "Note prop appears as the listening point settles"),
                  kf=keys_for(d, [(0.3, {"x": 880, "y": 1240, "alpha": 0}),
                                  (0.5, {"x": 880, "y": 1180, "alpha": 1}),
                                  (0.98, {"x": 870, "y": 1170, "alpha": 1})])),
    ], "Listening figure centered below the heading with the note prop joining late.",
       "Keep the listener and note prop fully visible above the caption band.")

    # S4 discipline (push-up reps)
    s, e = shot_times(3); d = e - s
    rep_keys, tt, up = [], 0.15, True
    while tt < d - 0.3:
        rep_keys.append({"t": round(tt, 3), "x": 150, "y": 900 if up else 942, "w": 960})
        up = not up; tt += 0.85
    rep_keys.append({"t": round(d - 0.15, 3), "x": 150, "y": 900, "w": 960})
    add_shot(3, "DISCIPLINE EVERY DAY", "Train. Wake early. Finish.", [
        img_layer(3, "training", "assets-custom/training-pushup-cut.png", 150, 900, 960, d,
                  ("actor", "Figure does repeated push-ups showing daily training discipline"),
                  kf=rep_keys),
        img_layer(3, "calendar", "@b1/calendar-crayon.png", 880, 1180, 240, d,
                  ("prop", "Calendar prop marks the every-day habit"),
                  kf=keys_for(d, [(0.45, {"x": 880, "y": 1250, "alpha": 0}),
                                  (0.65, {"x": 880, "y": 1180, "alpha": 1}),
                                  (0.98, {"x": 870, "y": 1170, "alpha": 1})])),
    ], "Push-up training figure spans the width below the heading with a calendar prop.",
       "Keep the whole training figure and calendar inside the safe picture area.")

    # S5 competence
    s, e = shot_times(4); d = e - s
    _sit_w5 = 900
    _sit_x5 = round(560 - _sit_w5 / 2)
    add_shot(4, "BECOME COMPETENT", "Real skill. Real confidence.", [
        img_layer(4, "thinker", "assets-custom/sitting-thinking-cut.png", _sit_x5, 880, _sit_w5, d,
                   ("actor", "Thinking figure leans toward the idea as skill becomes confidence")),
        img_layer(4, "bulb", "@b1/idea-bulb-crayon.png", 830, 1080, 240, d,
                  ("prop", "Bulb rises and brightens as competence grows"),
                  kf=keys_for(d, [(0.25, {"x": 830, "y": 1200, "alpha": 0}),
                                  (0.5, {"x": 830, "y": 1080, "alpha": 1}),
                                  (0.98, {"x": 820, "y": 1060, "alpha": 1})])),
    ], "Thinking figure looks toward the rising bulb; arrow links person to competence.",
       "Frame figure, arrow and bulb together above the caption band.")

    # S6 boundaries
    s, e = shot_times(5); d = e - s
    add_shot(5, "SET BOUNDARIES", "Say no without fear.", [
        pose_layer(5, "old-self", 1, 310, 620, 620, d,
                   ("actor", "Panicked old self shrinks and fades behind the new boundary"),
                   kf=keys_for(d, [(0.0, {"x": 310, "y": 620, "w": 620, "alpha": 1}),
                                   (0.5, {"x": 350, "y": 660, "w": 540, "alpha": 0.7}),
                                   (0.95, {"x": 390, "y": 700, "w": 470, "alpha": 0.3})])),
        {"id": "s6-barrier", "type": "line", "points": [[0, 300], [170, 150], [340, 0]],
         "x": 760, "y": 820, "lineWidth": 7,
         "keys": keys_for(d, [(0.3, {"progress": 0}), (0.55, {"progress": 1})])},
        {"id": "s6-no", "type": "text", "text": "NO.", "x": 820, "y": 640, "w": 260, "size": 130, "bold": True,
         "keys": keys_for(d, [(0.5, {"alpha": 0, "y": 680}), (0.68, {"alpha": 1, "y": 640}),
                              (0.98, {"alpha": 1, "y": 630})])},
    ], "Boundary line draws in and the word NO appears while the panicked figure fades back.",
       "Keep barrier line, NO text and fading figure inside the safe picture area.")

    # S7 presence (walk)
    s, e = shot_times(6); d = e - s
    add_shot(6, "LIKE A KING", "Posture. Eyes. Presence.", [
        img_layer(6, "walker", "assets-custom/confident-walk-cut.png", 170, 720, 440, d,
                  ("actor", "Confident figure walks across with upright king-like posture"),
                  kf=keys_for(d, [(0.0, {"x": 170, "y": 720, "alpha": 0}),
                                  (0.1, {"x": 200, "y": 712, "alpha": 1}),
                                  (0.35, {"x": 330, "y": 728}),
                                  (0.6, {"x": 470, "y": 712}),
                                  (0.85, {"x": 600, "y": 724}),
                                  (0.98, {"x": 660, "y": 718})])),
    ], "Walking figure crosses the stage under the heading, showing posture and presence.",
       "Keep the complete walking figure inside the safe area for the whole crossing.")

    # S8 closing
    s, e = shot_times(7); d = e - s
    add_shot(7, "MASTER YOURSELF", "Master yourself. Earn respect.", [
        img_layer(7, "hero", "assets-custom/confident-arms-crossed-cut.png", 380, 620, 520, d,
                  ("actor", "Confident figure returns and settles for the closing lesson"),
                  kf=keys_for(d, [(0.0, {"x": 380, "y": 640, "alpha": 0}),
                                  (0.18, {"x": 380, "y": 620, "alpha": 1}),
                                  (0.6, {"x": 370, "y": 608}),
                                  (0.98, {"x": 380, "y": 618})])),
        {"id": "s8-start", "type": "text", "text": "START TODAY.", "x": 90, "y": 1320, "w": 700, "size": 72, "bold": True,
         "keys": keys_for(d, [(0.55, {"alpha": 0, "y": 1360}), (0.75, {"alpha": 1, "y": 1320}),
                              (0.98, {"alpha": 1, "y": 1315})])},
    ], "Closing returns to the confident figure with the final call to action below.",
       "Keep closing figure and START TODAY text readable above the caption band.")
    sfx.append({"time": round(total_end - 0.7, 3), "kind": "tap", "gain": 0.025})

    project = {
        "version": 1, "style": "B1", "width": 720, "height": 1280, "fps": 30,
        "voice": {"path": "narration.wav", "lead": LEAD, "tail": TAIL},
        "captions": captions,
        "shots": shots,
        "sfx": sfx,
        "ambience": [{"path": "../../.agents/skills/directing-stickman-videos/assets/b-audio-library/audio/music/bgm-decisions.mp3", "start": 0, "end": ambience_end, "gain": 0.06}],
        "reference_review": {
            "author_id": "arena-agent",
            "capability": {
                "mode": "limited",
                "environment": "Arena sandbox; Node 22; ffmpeg via imageio-ffmpeg (.tools/bin); ffprobe shim (.tools/bin/ffprobe); TTS via Arena voice-00",
                "limitations": [
                    {"capability": "Real ffprobe binary for frame-accurate media probing",
                     "observed": "Sandbox has no ffprobe and GitHub release downloads are blocked; doctor initially reported ffprobe false, so a shim in .tools/bin/ffprobe parses ffmpeg -i output and showinfo timestamps",
                     "impact": "Durations use centisecond precision from ffmpeg -i text; frame counts and cadence are verified through the shim, which may differ from a real ffprobe build"},
                    {"capability": "Story-specific B1 character artwork at Ryan V4 sample quality",
                     "observed": "Bundled three-pose atlas is a demo fixture of bust crops; key shots use generated full-body stickman art and atlas poses are reused only where semantically apt (panic old-self)",
                     "impact": "Candidate is a disclosed limited best effort, not sample-equivalent; drawing/acting polish remains below the approved Ryan V4 baseline"},
                    {"capability": "Independent human sample-effect review before full production",
                     "observed": "Author agent inspected extracted frames and audio levels; no independent reviewer has watched the preview yet in this sandbox",
                     "impact": "Preview approval and full render wait for the user's own review of preview.mp4; equivalence stays not_sample_equivalent until then"},
                ],
            },
        },
    }
    with open(os.path.join(PROJ, "project.json"), "w") as f:
        json.dump(project, f, indent=2)
    with open(os.path.join(PROJ, "captions.json"), "w") as f:
        json.dump(captions, f, indent=2)
    # SRT sidecar
    def srt_time(x):
        ms = int(round(x * 1000))
        return f"{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}"
    with open(os.path.join(PROJ, "Powerful_Personality_as_a_Man.srt"), "w") as f:
        for i, c in enumerate(captions, 1):
            f.write(f"{i}\n{srt_time(c['start'])} --> {srt_time(c['end'])}\n{c['text']}\n\n")
    print("captions:", len(captions), "shots:", len(shots), "total_end:", round(total_end, 2))
    print("shot times:", [(sh["id"], sh["start"], sh["end"]) for sh in shots])


if __name__ == "__main__":
    main()
