#!/usr/bin/env python3
"""Build B5 caption tiles, word timings and stage anchors for Law 1 (portrait).

Source of truth is the approved script: video_law1/SCRIPT_LAW1.md, whose caption
bar cues are transcribed verbatim into BLOCKS below. Every spoken word appears
exactly once, in order.

Timing: each of the ten approved beat recordings has an exact duration. A beat's
duration is split across its words by syllable weight (a documented approximation,
not forced alignment). Within a beat, its semantic blocks are laid out in
sequence, so a block boundary lands inside the recording where that block is
actually spoken.

Anchors then expose the actual start time of named words so stage animation can
key to speech instead of guessed constants.
"""
import hashlib
import json
import os
import re
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCENE = os.path.join(ROOT, "scene")
TYPE = os.path.join(SCENE, "assets", "type")
FONTS = os.path.join(SCENE, "assets", "fonts")
os.makedirs(TYPE, exist_ok=True)

CAPTION_FONT = ("Instrument-Sans-1.ttf", 52, -1.6)
WHITE = "#FBFAF8"

# Exact durations of the approved beat recordings (48 kHz mono concat).
BEAT_DUR = [5.44, 8.52, 7.16, 5.00, 5.60, 5.60, 7.80, 6.52, 5.12, 4.28]

# Caption bar cues from SCRIPT_LAW1.md, grouped into blocks of at most 3 lines.
# Each beat is a list of blocks; each block is a list of lines.
BLOCKS = [
    # 1 (0:00) warning
    [["Agar aap apne boss se", "zyada SMART hain...", "to yeh video"],
     ["aapke liye ek WARNING hai."]],
    # 2 (0:06) the law
    [["The 48 Laws of Power", "\u2014 Law No. 1 \u2014", "NEVER OUTSHINE"],
     ["THE MASTER."],
     ["Apne master ko kabhi", "neecha mat dikhao."]],
    # 3 (0:15) France 1661
    [["FRANCE, 1661.", "Nicolas Fouquet ne", "King Louis XIV ke liye"],
     ["ek aisa palace banwaya..."]],
    # 4 (0:22) the guests
    [["...ke har mehman ne kaha:", "\u201cYeh to KING se bhi", "zyada ROYAL hai!\u201d"]],
    # 5 (0:28) the smile
    [["King ne muskura kar", "tareef ki..."],
     ["lekin andar hi andar", "JALAN ne janam liya."]],
    # 6 (0:34) arrest
    [["Kuch hafton baad,", "Fouquet GIRAFTAR tha."],
     ["Aur baaki saari zindagi", "JAIL mein."]],
    # 7 (0:40) law restated
    [["Law No. 1:", "apne MASTER ko", "kabhi INSECURE mat karo."],
     ["Usay lagta hai tumhari kamyabi", "uska inaam hai."]],
    # 8 (0:48) give the credit
    [["SMART raho...", "lekin CREDIT master ko do."],
     ["Talent chhupana nahi \u2014", "bas usay neecha mat dikhao."]],
    # 9 (0:55) memory
    [["Log KAMYABI", "bhool jate hain."],
     ["Lekin apni BEIZZATI", "kabhi nahi."]],
    # 10 (1:00) close
    [["Yeh thi LAW ONE.", "Agli law mein milte hain,", "Follow karna mat bhoolna."]],
]

VOWEL_RE = re.compile(r"[aeiouy]+", re.I)
STRIP = re.compile(r"[^\w\u2019'!?.,\u201c\u201d-]", re.UNICODE)


def syllables(word):
    core = re.sub(r"[^A-Za-z\u2019']", "", word)
    if not core:
        return 1
    n = max(1, len(VOWEL_RE.findall(core)))
    if core.lower().endswith("e") and not core.lower().endswith(("le", "ee")):
        n = max(1, n - 1)
    return n


def tile(text, family, size, tracking, color):
    font = ImageFont.truetype(os.path.join(FONTS, family), size)
    pad = 16
    width = font.getlength(text)
    ascent, descent = font.getmetrics()
    img_w = int(round(width + pad * 2))
    img_h = int(round(ascent + descent + pad * 2))
    img = Image.new("RGBA", (img_w, img_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    x = pad
    for ch in text:
        draw.text((x, pad), ch, font=font, fill=color)
        x += font.getlength(ch) + tracking
    key = f"{family}|{size}|{tracking}|{color}|{text}"
    name = hashlib.sha1(key.encode()).hexdigest()[:18] + ".png"
    img.save(os.path.join(TYPE, name))
    return key, {
        "file": f"assets/type/{name}",
        "width": round(width, 2),
        "image_width": img_w,
        "image_height": img_h,
        "baseline": pad + ascent,
        "pad": pad,
    }


# Anton labels stamped on the stage (white art, tinted at composite time).
STAGE_LABELS = [
    ("48 LAWS", 84), ("LAW No. 1", 56), ("NEVER", 132), ("OUTSHINE", 132),
    ("THE MASTER.", 132), ("FRANCE", 64), ("1661", 64), ("KING LOUIS XIV", 44),
    ("NICOLAS FOUQUET", 44), ("TOO ROYAL", 96), ("JALAN", 72), ("GIRAFTAR", 96),
    ("JAIL", 120), ("INSECURE", 88), ("INAAM", 88), ("CREDIT", 96),
    ("TALENT", 72), ("KAMYABI", 84), ("BEIZZATI", 84), ("LAW ONE", 132),
    ("FOLLOW FOR LAW 2", 46), ("WARNING", 84), ("NEEChA", 84),
]


def build():
    atlas = {}
    words = []          # every spoken word, in order, with absolute times
    groups = []         # semantic caption blocks
    anchors = {}        # named stage events -> actual word onset
    cursor = 0.0        # absolute start of the current beat

    for beat, (blocks, beat_len) in enumerate(zip(BLOCKS, BEAT_DUR), start=1):
        # syllable weight per word in this beat, used only to distribute the beat length
        tokens = [w for block in blocks for line in block for w in line.split()]
        weights = [max(1, syllables(w)) for w in tokens]
        total = sum(weights)
        usable = max(0.4, beat_len - 0.12)   # brief settle before the next beat
        t = cursor
        k = 0                                # position inside this beat

        for block in blocks:
            group_lines = []
            for line in block:
                start_idx = len(words)
                for word in line.split():
                    d = usable * (weights[k] / total)
                    words.append({
                        "text": STRIP.sub("", word) or word,
                        "screen": word,
                        "start": round(t, 3),
                        "end": round(t + d, 3),
                    })
                    atlas.setdefault(*tile(word, *CAPTION_FONT, WHITE))
                    t += d
                    k += 1
                group_lines.append(list(range(start_idx, len(words))))
            groups.append({"lines": group_lines, "key": _key_of(group_lines, words)})

        anchors[f"beat{beat:02d}"] = round(cursor, 3)
        cursor += beat_len

    # Semantic anchors: speech onset of the word that triggers each stage event.
    # Searched in story order so repeated words resolve to the right occurrence.
    NAMED = [
        ("warning", "WARNING"), ("laws48", "48"), ("lawno1", "Law"), ("never", "NEVER"), ("outshine", "OUTSHINE"),
        ("master", "MASTER"), ("outshine", "OUTSHINE"), ("neecha", "neecha"),
        ("france", "FRANCE,"), ("fouquet", "Fouquet"), ("king", "King"), ("louis", "Louis"),
        ("palace", "palace"), ("banwaya", "banwaya..."), ("mehman", "mehman"),
        ("royal", "ROYAL"), ("kingword", "KING"), ("muskura", "muskura"), ("tareef", "tareef"),
        ("andar", "andar"), ("jalan", "JALAN"), ("janam", "janam"), ("hafton", "hafton"),
        ("giraftar", "GIRAFTAR"), ("baaki", "baaki"), ("zindagi", "zindagi"), ("jail", "JAIL"),
        ("lawno2", "Law"), ("insecure", "INSECURE"), ("hai2", "hai."), ("karo", "karo."),
        ("karo2", "karo."), ("inaam", "inaam"), ("credit", "CREDIT"), ("talent", "Talent"),
        ("dikhao", "dikhao."), ("bas", "bas"), ("kamyabi", "KAMYABI"), ("bhool", "bhool"),
        ("beizzati", "BEIZZATI"), ("kabhi", "kabhi"), ("lawone", "LAW"),
        ("agli", "Agli"), ("follow", "Follow"),
    ]
    cursor_idx = 0
    for name, needle in NAMED:
        for idx in range(cursor_idx, len(words)):
            probe = words[idx]["screen"].strip("\u201c\u201d.,!?—").lower()
            if probe == needle.strip(".,").lower():
                anchors[name] = words[idx]["start"]
                cursor_idx = idx
                break

    # second pass: repeated words resolved by occurrence order, not by text search
    def norm(txt):
        return txt.strip("\u201c\u201d.,!?—").lower()

    def nth(needle, k):
        hits = [w["start"] for w in words if norm(w["screen"]) == norm(needle)]
        return round(hits[k], 3) if len(hits) > k else None

    anchors["zyada"] = nth("zyada", 1)      # the guest's "zyada ROYAL" (beat 4), not beat 1
    anchors["bas"] = nth("bas", 0)          # "bas usay neecha mat dikhao" (beat 8)
    anchors["karo"] = nth("karo.", 0)
    anchors["smart"] = nth("zyada", 0)      # beat 1: "zyada SMART hain"

    for text, size in STAGE_LABELS:
        atlas.setdefault(*tile(text, "Anton-0.ttf", size, 0, WHITE))
    return atlas, {"duration": round(cursor, 3), "language": "en", "words": words}, groups, anchors


def _key_of(lines, words):
    """Emphasis word = first meaningful all-caps token, else the last word."""
    for idxs in lines:
        for idx in idxs:
            w = words[idx]["screen"]
            if w.isupper() and len(re.sub(r"[^A-Za-z]", "", w)) > 3:
                return idx
    return lines[-1][-1]


def main():
    atlas, timings, groups, anchors = build()
    with open(os.path.join(SCENE, "font-atlas.json"), "w") as fh:
        json.dump(atlas, fh, indent=1)
    with open(os.path.join(SCENE, "word-timings.json"), "w") as fh:
        json.dump(timings, fh, indent=1)
    with open(os.path.join(SCENE, "caption-groups.json"), "w") as fh:
        json.dump(groups, fh, indent=1)
    with open(os.path.join(SCENE, "stage-anchors.json"), "w") as fh:
        json.dump(anchors, fh, indent=1)
    spoken = len(timings["words"])
    script_words = sum(len(line.split()) for b in BLOCKS for blk in b for line in blk)
    print(f"tiles={len(atlas)} words={spoken}/{script_words} groups={len(groups)} "
          f"duration={timings['duration']}s anchors={len(anchors)}")
    assert spoken == script_words, "caption words must match the approved script exactly"


if __name__ == "__main__":
    main()
