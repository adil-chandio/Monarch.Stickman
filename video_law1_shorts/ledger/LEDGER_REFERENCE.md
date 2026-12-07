# Reference forensic ledger

Everything below was measured off `1FB6npLn1g4IxlA6FL-2ufemq0aYBTBuf`
("40 Years of Experience at Just 30! 😂 #stickman") — 720x1280, 60 fps,
15.9688 s, 2.10 Mbit/s, H.264 High, yuv420p, tv range, bt709, audio AAC 44.1 kHz
stereo 128 kbit/s, keyframe interval 7 s.

Every number here is a measurement, not a guess. Where a number is a *target*
it is marked so, because the reference gets it wrong for us and copying it
blindly would be a defect.

## 1. Picture

| Property | Reference (measured) | Our target | Why |
| :--- | :--- | :--- | :--- |
| Resolution | 720x1280 | **720x1280** | Native short, no upscale |
| Frame rate | 60 | **60** | Reference ships 60; motion blur not available on 2D plates so 60 keeps pans smooth |
| Shots | 2 (picture, then live-action meme) | **1 base + 4 expression cuts** | Same single-location economy |
| Picture motion | *drifting* static base | **deliberate** push | Reference drift is AI artefact, not craft |
| Global drift | +/-18 px vertical over 16 s (desk edge 799 -> 817 -> 780 -> 799) | **0 px** | The reference "boils"; we must not |
| Clock hands | sweep wildly (10:08 -> 1:56 -> 10:15) | **correct**: second hand advances once per second | A visible clock that lies is the loudest tell in a static shot |
| Character motion | expression swaps only, no lip sync | **expression swaps** | Measured: kid mouth region diff mean 50.6 on expression frames vs 1.5 baseline |
| Expression cadence | 5 swaps in 12.9 s (~2.6 s each) | ~1 per line | Matches dialogue beat |

### Expression set observed on the kid
`2.5 s` eyes closed, neutral (bored) -> `3.5 s` eyes wide, brows up (surprised)
-> `4.5 s` eyes wide, small smile (pleased) -> `5.5 s` half-lidded, bored
-> `11.5 s` half-lidded smug. Boss barely animates: mouth region diff mean 3.7,
i.e. he is essentially a held pose. That asymmetry is a *staging choice*: the
listener reacts, the speaker holds.

## 2. Captions

| Property | Reference (measured) | Our target | Why |
| :--- | :--- | :--- | :--- |
| Group width | up to 100 % of frame (x 4..719) | <= 0.94 W | Reference clips the glyph edge at x=719; we must not |
| Vertical band | y 760..1125 = 0.594..0.879 H | 0.60..0.87 H | Safe from Shorts UI (bottom ~15 %) and above the subject |
| Cap height | 365 px = 0.285 H (includes wrap) | 0.20 H per line max | One line preferred |
| Case | mixed, sentence case | same | ALL CAPS only for the punchline word |
| Stress colour | saturated green (#39e04a-family) | `#39e04a` | Locked, matches |
| Non-stress | white | `#ffffff` | Locked |
| Stroke | heavy black outline + drop shadow | 12 px @ 720 | Locked |
| Cadence | **0.5 changes/s** (6 events / 12.8 s), gaps 0.6-4.4 s | **>= 0.55 s hold**, group = full phrase | Ours was 1.26 /s = 2.5x too fast |
| Grouping | whole phrase ("your last job", "you are 30") | 2-4 words | Not word-by-word |
| Stress drift | green moves across the held phrase ("40 years what's" -> "what's your **age** 30") | same | Stress re-lands as the line is spoken |

**This is the single biggest deviation we were making.** We shipped 17 cues over
13.55 s. The reference ships 6 events over 12.8 s.

## 3. Sound

| Property | Reference (measured) | Our target | Why |
| :--- | :--- | :--- | :--- |
| Integrated loudness | **-8.5 LUFS** | **-9.0 LUFS** | Phone-first, matches reference punch |
| Loudness range | **3.2 LU** | <= 4 LU | Tight, brickwalled |
| True peak | (not metered, est. -0.2) | **-1.0 dBTP** | Reference clips; we will not |
| Codec | AAC 44.1 kHz stereo 128k | AAC 48 kHz stereo 192k | Better bed for platforms |
| Bed | continuous, sits *at* voice level (per-0.5 s RMS -5..-9 dBFS across the whole clip, dips only -20..-38 at line breaks) | bed -6 dB under voice, **constant** | The bed never drops out; it is a wall of sound |
| Silence | none longer than ~0.5 s | none | No dead air |

## 4. Structure (measured, and the one thing to copy exactly)

```
0.0  hook line starts mid-sentence, caption already on screen at 0.67
2.1  line 2   (14 s of dialogue is 4-6 lines, not 6 exchanges of 2 s each)
...
12.9 reaction insert (live action)
15.9 end
```

Loop: the final caption lands on the punchline and holds; no end card, no logo,
no fade. The last frame is still the joke.

## 5. What we are deliberately NOT copying

1. **The live-action reaction insert.** The reference cuts to a real person at
   12.9 s. We are an illustrated channel; that insert is someone else's footage
   and would be a rights problem. Our equivalent is a **fourth-wall reaction
   cut**: the picture punches in on the kid's face, the colour grade shifts, and
   a hand-drawn "reaction" beat lands the laugh. Same structural job — release
   valve after the setup — without borrowing anything.
2. **The drift.** Copying an artefact is how you get a worse artefact.
3. **The clipped caption edge** at x=719.
4. **-8.5 LUFS true peak.** We hit the same perceived loudness with a limiter.

## 6. Acceptance tests this file creates

| Test | Pass condition |
| :--- | :--- |
| T1 drift | desk/edge pixel position identical at start and end of each held shot (max 1 px) |
| T2 clock | second-hand angle at frame n equals 6 deg * (n / fps), mod 360, +-1 deg |
| T3 caption cadence | <= 9 caption events in 16 s; >= 0.55 s between events |
| T4 caption bounds | no caption pixel outside x 0.03..0.97 W, y 0.58..0.89 H |
| T5 loudness | -9.0 +-0.5 LUFS integrated, LRA <= 4.5, true peak <= -1.0 dBTP |
| T6 bed continuity | no 1 s window below -30 dBFS between first and last speech |
| T7 expression | >= 4 expression changes, none within 0.4 s of another |
| T8 loop | final frame RGB distance to first frame < 12/255 mean |
