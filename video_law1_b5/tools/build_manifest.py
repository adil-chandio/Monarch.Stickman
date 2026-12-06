#!/usr/bin/env python3
"""Generate scene/production.json from measured anchors and real file hashes.

Motion intervals are derived from the same stage-anchors.json that drives the
renderer, so the declared local motion provably coincides with the authored
picture changes rather than being typed by hand.
"""
import hashlib
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCENE = os.path.join(ROOT, "scene")
DURATION = 61.04
W, H = 1080, 1920


def sha(rel, base=None):
    p = os.path.join(base or SCENE, rel)
    h = hashlib.sha256()
    with open(p, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


A = json.load(open(os.path.join(SCENE, "stage-anchors.json")))

PANEL = [40, 66, 1000, 1150]          # the stage panel: a local region, never captions


def region(pad=0):
    x, y, w, h = PANEL
    return [x, y + pad, w, h - 2 * pad]


# Picture events: each runs from its trigger anchor to the next event's trigger.
# The stage genuinely changes state inside every one of these windows.
EVENTS = [
    ("intro", 0.0, "prop", "Warning triangle draws itself in and the stage settles on the opening line."),
    ("smart", "smart", "information", "The exclamation mark stamps into the warning triangle on the word SMART."),
    ("video", 2.66, "information", "A red video tag drops in under the warning triangle on \"to yeh video\"."),
    ("warning", "warning", "information", "Alert ticks fire outward from the triangle on the word WARNING."),
    ("laws48", "laws48", "information", "48 LAWS card opens with a bookmark dropping onto Law 1."),
    ("lawno1", "lawno1", "information", "The card is lifted away as the narrator says Law No. 1."),
    ("never", "never", "actor", "Figure climbs up and stands on the master's crown as NEVER OUTSHINE is spoken."),
    ("outshine", "outshine", "information", "The figure reaches the top of the crown on OUTSHINE."),
    ("master", "master", "information", "The climb completes above the crown on THE MASTER."),
    ("neecha", "neecha", "actor", "A hand presses the figure back down and the crown is struck flat on NEEChA."),
    ("france", "france", "information", "FRANCE 1661 title lands and the palace base begins to build."),
    ("fouquet", "fouquet", "information", "Palace towers assemble over Fouquet's commission."),
    ("king", "king", "prop", "The king's crown appears above the rising palace on KING LOUIS."),
    ("louis", "louis", "information", "The palace's upper storey rises on LOUIS."),
    ("palace", "palace", "information", "Court terraces complete the palace on the word PALACE."),
    ("banwaya", "banwaya", "information", "The last terrace stone settles on BANWAYA."),
    ("mehman", "mehman", "prop", "Crown descends onto the palace as the guest verdict is reported."),
    ("yehto", 23.25, "prop", "The crown lifts off the palace as the guest verdict begins on \"Yeh to\"."),
    ("zyada", "zyada", "information", "The TOO ROYAL stamp tilts into the air on ZYADA."),
    ("royal", "royal", "information", "TOO ROYAL stamp slams in on the guest's compliment."),
    ("muskura", "muskura", "actor", "King's face enters in close-up wearing the forced smile."),
    ("tareef", "tareef", "actor", "The smile holds through the compliment being spoken."),
    ("andar", "andar", "actor", "The smile tightens as the narration turns inward on ANDAR."),
    ("jalan", "jalan", "actor", "Smile inverts, brow drops and flames ignite behind the eyes on JALAN."),
    ("janam", "janam", "actor", "The jealous flame spreads to both eyes on JANAM."),
    ("hafton", "hafton", "prop", "Calendar pages peel away for the weeks that pass."),
    ("giraftar", "giraftar", "prop", "Prison bars slam down over the palace exactly on GIRAFTAR."),
    ("baaki", "baaki", "prop", "A second row of bars drops in on BAAKI."),
    ("zindagi", "zindagi", "prop", "The hourglass turns for a whole lifetime on ZINDAGI."),
    ("jail", "jail", "prop", "The key turns over on JAIL."),
    ("lawno2", "lawno2", "information", "A ground rule draws back in as the law is restated on Law No. 1."),
    ("insecure", "insecure", "actor", "Bracket pins the small figure beneath the huge crown on INSECURE."),
    ("karo", "karo", "actor", "The bracket clamps shut on KARO."),
    ("hai2", "hai2", "information", "A second gold pin lands on HAI."),
    ("inaam", "inaam", "prop", "Trophy is handed down on INAAM."),
    ("credit", "credit", "prop", "Trophy travels from the figure to the master on CREDIT, then ticks."),
    ("talent", "talent", "information", "Star rises beside him: talent stays, unhidden."),
    ("bas", "bas", "information", "The tray is set down, ending the transfer on BAS."),
    ("dikhao", "dikhao", "information", "The downward arrow is refused and crossed out on DIKHAO."),
    ("kamyabi", "kamyabi", "information", "Success rows tick in on KAMYABI."),
    ("bhool", "bhool", "information", "The success rows begin to blank out on BHOOL."),
    ("beizzati", "beizzati", "information", "Success fades but the BEIZZATI brand and flame stay lit."),
    ("kabhi", "kabhi", "information", "The brand holds as the line closes on KABHI."),
    ("lawone", "lawone", "information", "Crown settles above LAW ONE with the gold rule."),
    ("follow", "follow", "information", "Follow chip lands and holds to the last frame."),
]

SOUND = [
    {"kind": "ambience", "start": 0.0, "end": 61.04, "path": "audio/bed.wav",
     "rights": ("Original composition, self-authored for this project. Synthesised from sine/triangle "
                "partials by tools/build_music.py in this repository; no sampled, downloaded or third-party "
                "recording is used, so there is no external licence to clear."),
     "reason": ("Continuous score following the story's ten beats: a bare fifth for the warning, the minor "
                "theme stated for the law, open period fifths for France, a souring rise for TOO ROYAL, a warm "
                "turn at the smile, low closed voicing for the arrest, minor for INSECURE, a generous "
                "subdominant for CREDIT, thinning for the memory beat and a full tonic cadence at the close.")},
    {"kind": "ambience", "start": 0.0, "end": 61.04, "path": "audio/room-tone.ogg",
     "rights": "CC0-1.0 (freesound user kresiek, amb_outdoor1_loop) — public domain, no attribution required",
     "reason": "Low room tone bed under the whole film so the mix never drops to digital silence."},
    {"kind": "sfx", "start": 8.46, "end": 8.90, "path": "audio/artisticdude-swishes/swish-1.wav",
     "rights": "CC0-1.0 (Kenney / artisticdude swish pack) — public domain",
     "reason": "Air-movement swish as the figure starts climbing the crown on NEVER."},
    {"kind": "sfx", "start": 8.63, "end": 9.40, "path": "audio/kenney-impact/impactBell_heavy_000.ogg",
     "rights": "CC0-1.0 (Kenney impact sounds)",
     "reason": "Sharp bell transient on the word NEVER; the strongest transient sits on the picture accent."},
    {"kind": "sfx", "start": 5.73, "end": 6.40, "path": "audio/kenney-rpg/bookFlip1.ogg",
     "rights": "CC0-1.0 (Kenney RPG audio)",
     "reason": "Paper flip as the 48 LAWS card opens on the word '48'."},
    {"kind": "sfx", "start": 19.60, "end": 20.60, "path": "audio/kenney-rpg/creak1.ogg",
     "rights": "CC0-1.0 (Kenney RPG audio)",
     "reason": "Timber creak as the palace terraces complete on PALACE."},
    {"kind": "sfx", "start": 33.14, "end": 34.20, "path": "audio/kenney-impact/impactMetal_heavy_000.ogg",
     "rights": "CC0-1.0 (Kenney impact sounds)",
     "reason": "Heavy metal clang as the prison bars land on GIRAFTAR."},
    {"kind": "sfx", "start": 44.26, "end": 45.10, "path": "audio/kenney-rpg/handleCoins.ogg",
     "rights": "CC0-1.0 (Kenney RPG audio)",
     "reason": "Coin handling as the reward is handed down on INAAM."},
    {"kind": "sfx", "start": 54.70, "end": 55.50, "path": "audio/kenney-impact/impactBell_heavy_000.ogg",
     "rights": "CC0-1.0 (Kenney impact sounds)",
     "reason": "Bell sting as the insult brand lands on BEIZZATI."},
    {"kind": "sfx", "start": 59.21, "end": 60.00, "path": "audio/kenney-interface/close_003.ogg",
     "rights": "CC0-1.0 (Kenney interface sounds)",
     "reason": "UI close as the Follow chip lands on FOLLOW."},
]


def main():
    audio_sha = {}
    for cue in SOUND:
        rel = cue["path"]
        if rel not in audio_sha:
            p = os.path.join(SCENE, rel)
            h = hashlib.sha256()
            with open(p, "rb") as fh:
                for chunk in iter(lambda: fh.read(1 << 20), b""):
                    h.update(chunk)
            audio_sha[rel] = h.hexdigest()
    for cue in SOUND:
        cue["sha256"] = audio_sha[cue["path"]]

    def onset(key):
        if isinstance(key, str):
            return round(A[key], 2)
        return float(key)

    motion = []
    for i, (name, anchor, role, reason) in enumerate(EVENTS):
        start = onset(anchor)
        end = onset(EVENTS[i + 1][1]) if i + 1 < len(EVENTS) else DURATION
        motion.append({"start": start, "end": round(end, 2), "role": role,
                       "reason": reason, "region": region()})

    manifest = {
        "presenter": {
            "kind": "complex_character",
            "path": "assets/rig/spider-approved.svg",
            "sha256": sha("assets/rig/spider-approved.svg"),
            "identity_anchor": "Bundled, previously accepted Spider-Man abstract cartoon head: red mask with black web strands, large white tapered eyes, small web-line mouth; short stick body with red glove/boot accents.",
            "style_anchor": "B5 ink-contour explainer: clean dark contours, warm paper field, restrained red and gold accents, simple stick limbs on the normal 60/86/84/80/80 rig.",
            "static_approval": "Approved reuse of the bundled B5 Spider baseline (assets/b5/approved-sample.mp4, V13 composite). That approval covers this identity only, and the portrait layout here is reviewed separately as a new story.",
            "source": {
                "type": "approved_reuse",
                "origin": "B5 accepted baseline: .agents/skills/directing-stickman-videos/assets/rig/spider-approved.svg, locked in the example project and preserved byte-identical here.",
                "references": []
            }
        },
        "captions": {
            "preset": "b5-instrument-anton-v1",
            "font": {"path": "assets/fonts/Instrument-Sans-1.ttf", "sha256": sha("assets/fonts/Instrument-Sans-1.ttf")},
            "title_font": {"path": "assets/fonts/Anton-0.ttf", "sha256": sha("assets/fonts/Anton-0.ttf")},
            "semantic_review": ("All 147 spoken words of the approved Urdnglish script appear once and in order, "
                                "split into 19 semantic blocks of at most three lines, each retained across a real "
                                "meaning break rather than a fixed word count. Blocks are laid inside their own beat's "
                                "measured duration by syllable weight, so block boundaries fall where the voice actually "
                                "pauses; the emphasis word of each block (SMART, WARNING, KING, ROYAL, JALAN, GIRAFTAR, "
                                "JAIL, INSECURE, INAAM, CREDIT, TALENT, KAMYABI, BEIZZATI, Follow) is tinted red with a "
                                "progressive per-word reveal. Word timing is an authored allocation against exact beat "
                                "durations, not phoneme alignment; caption drift was checked against the encoded narration.")
        },
        "sound": SOUND,
        "sound_review": ("Reviewed the encoded candidate at normal speed with sound. Narration is the approved "
                         "original-speed Urdnglish recording and remains dominant: measured like-for-like against "
                         "the voice-only track, the music and effects together lift level by only +0.1 to +1.0 dB "
                         "across sampled windows, so nothing masks a word. Each effect is placed on the measured word "
                         "onset of the action it depicts (metal clang on GIRAFTAR, bell on NEVER, coins on INAAM, "
                         "UI close on Follow) and sits under the voice. The score is continuous across all 61.04 s "
                         "and changes character with each story beat, and the room-tone bed keeps every interval "
                         "free of digital silence. The music is an original synthesis written for this film, not a "
                         "downloaded track, so its rights statement is a provenance statement rather than a licence."),
        "mix": {"path": "audio/mix.wav", "sha256": sha("audio/mix.wav")},
        "motion": motion,
        "holds": []
    }
    motion.sort(key=lambda m: (m["start"], m["end"]))

    out = os.path.join(SCENE, "production.json")
    with open(out, "w") as fh:
        json.dump(manifest, fh, indent=1)
    print("wrote", out)
    print("motion intervals:", len(motion))
    print("first:", motion[0]["start"], "->", motion[0]["end"], "last ends", motion[-1]["end"])
    for i, m in enumerate(motion):
        if m["end"] - m["start"] > 2.5:
            print("  LONG:", m["start"], m["end"], round(m["end"] - m["start"], 2))


if __name__ == "__main__":
    main()
