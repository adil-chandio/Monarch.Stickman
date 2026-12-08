# video_anim — "The Photograph" (code-animated short)

Self-contained experimental film: every frame is drawn by `film2.mjs` on a canvas;
no footage, no stock assets, no voice-over. Sound is synthesized by `sfx.py`
(sine/noise, no samples), mixed and muxed offline.

## Rebuild

```bash
npm install --no-save @napi-rs/canvas
python3 -m venv /tmp/venv && /tmp/venv/bin/pip install imageio-ffmpeg numpy
/tmp/venv/bin/python sfx.py            # -> /tmp/photograph_score.wav (30 s, 48 kHz)
cd video_anim && FFMPEG=$(/tmp/venv/bin/python -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())') node film2.mjs
```

## Status (2026-12-07)

- The committed `film2.mjs` (The Photograph, v3-era) was re-rendered after the
  v4 artifacts from the prior session were lost with the sandbox reset:
  `out/The_Photograph_1080x1920_silent.mp4` — 30.00 s, 30 fps, 1080×1920, h264.
- `sfx.py` fixed: the brown-noise "room tone" was a random walk, ~97 % sub-38 Hz,
  sitting at +0.45 DC (L) — inaudible but headroom-wrecking; now high-passed at
  22 Hz and peak-re-normalized. Score re-synthesized; DC ≈ 0.
- Loudness normalized to platform norm: **−14.2 LUFS integrated / −1.1 dBTP**
  (volume +4.1 dB into alimiter; verified by ebur128 on the muxed file),
  LRA 2.6 LU, **0 freeze events** (freezedetect n=-50dB d=0.5).
- Final mux: `out/The_Photograph_1080x1920.mp4` (silent + 320 kbps AAC, faststart).

## v4 "Ultra Monarch" (2026-12-07, this session)

Built end-to-end from `NEXT_LEVEL_PLAN.md` (M1–M5). The v4 film is
`The_Photograph_1080x1920_v4.mp4` (~15 MB, h264 High, yuv420p, crf 17,
+faststart, 24 fps locked, 30.00 s, 1080×1920, AAC 320 kbps @ 48 kHz).

- **M1 character:** sleeve closed-path (yoke → cap → U-hem, front 60% inked
  only, roots extended 26 u into the chest, ink 0), arm roots 14 → 7, rest arm
  86° + 4° flex, crotch pouch deleted (hip saddle bar + thigh-root capsules —
  zero wall-grey px at the waistline at 2× zoom), hand v2 (tapered palm,
  knuckle arc, four segmented fingers on the standard fan, 45° two-segment
  thumb with web, per-finger curl), far-leg dim 0.22 → 0.13, fly stitch
  deleted, collar overlap + jaw-shadow triple ellipse, eyes at exactly one
  eye-width spacing, blunt side locks, cheek plane down-jaw α 0.12, FFD chest
  row interpolated by pose.squash, skeleton/palm export — cup rides the solved
  palm (1.15×, forearm-linked tilt), photograph anchored to the palm with a
  4.5 Hz ±0.6 px tremble; grip tells only when raise > 0.6.
- **sdf.mjs root fix:** marching squares grid lines are now precomputed once,
  making shared cell edges bitwise-identical so contour chains actually close
  (was: every ring left a 78–586 px chord, and ringPath's implicit closePath
  zipped through the body — printed wall slivers at the waist/inseam). Plus
  asymptotic-decider saddle resolution, exact-key stitching, union winding in
  ringPath. One closed trouser ring (was 8 open chains).
- **M2 set v2:** full dawn arc (shaft 0.85 → 1.35 monotonic), dust brightness
  follows sunK, wainscot paint-peel seeded strokes, floor sheen streak under
  the window, door-knob halo resynced to the sun angle, gathered-cloth curtain
  (6.3 s gust, 4–9 px hem, hemi-shade only, never crosses the frame), 2.5D
  parallax stamped from a scratch canvas (far layer apparent zoom^0.86, dust
  zoom^0.95, curtain leads zoom^1.18), black floor #141010 via `lighten`.
- **M3 animation:** 24 fps locked, on-twos ink jitter ±0.35 px on even frames
  (setInkJitter; 0 on held drawings), rack-focus periphery veil on the CU push
  (13.9–20.6 s), gate weave ±1.5 px @ 0.8 Hz (handheld drift −30%), steam
  synced to the 22.3 s exhale (amplitude ×1.5 peak, sway +3 px).
- **M4 sound/grade:** motif 164 Hz partial +2 dB (phone speakers); mastered
  **−14.1 LUFS / −1.1 dBTP, LRA 2.9** (volume +4.1 dB → alimiter 0.88).
  48 kHz WAV master: `out/The_Photograph_1080x1920_v4_master.wav` (not committed).
- **M5 delivery:** silent intermediate `out/The_Photograph_1080x1920_v4_silent.mp4`;
  final `out/The_Photograph_1080x1920_v4.mp4`; warm key 0.45, vignette 0.22;
  **0 freeze events**, **0 black_start events**, YMIN 19–23 (never prints < #101010).

Rebuild: `FFMPEG=$(/tmp/venv/bin/python -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())') node film2.mjs`
then `/tmp/venv/bin/python sfx.py`, master it (`-af volume=4.1dB,alimiter=limit=0.88:level=false`),
and mux with `-movflags +faststart -shortest -c:a aac -b:a 320k -ar 48000`.

**Note.** The v3 master remains `The_Photograph_1080x1920.mp4` for baseline
comparison. v4 is the deliverable.

## v5 “Kissa”
Same story, same dawn arc — this pass buys attention and emotion, not polish.

- **Camera:** focus breathing — the gate weave in glass — ±1.2 % zoom at 0.13 Hz,
  only inside the two extreme-close-up holds (0.15–0.8 s and 14.0–19.0 s).
- **Body:** anticipation dips before both reaches (sip dip at 8.05–8.7 s, reach
  dip at 11.5–12.35 s) — the body commits before the mind does.
- **Eyes:** seven seeded blinks (0.16–0.22 s lid close at 2.9 / 6.35 / 9.75 /
  13.15 / 19.35 / 22.85 / 26.3 s) and saccade drift ±0.22 / ±0.14 while he holds
  the photograph (11.4–21.4 s) — still frames never read as dead.
- **Photo moment:** specular sweep crosses the glass at 15.05–17.9 s (screen
  clipped, additive, 55 % peak), plus halation blooms on the sun (pulses with
  the dawn), the teal lamp, and the held-photo glint.
- **Sound (sfx.py rewritten):** small-room synthesized IR (22 ms pre-delay,
  decorrelated early taps, exponential decay, LP-darkened), FFT convolution wet
  bus; bed/master/wet 3-bus with sidechain ducks incl. a contrast-silence dip
  at 26.9 s and a bell duck at 28.3 s; A4 motif detuned ±4 ¢ with 55 Hz sub and
  880 Hz halo under a 1.15 kHz low-pass with 4.5 Hz tremolo; inharmonic bell
  (2.01 / 2.74 / 3.36 / 4.16 / 5.43 partials) on G4 with sub-hum; ceramic clasp
  clicks at 12.72 / 12.76 s; 55 Hz heartbeat double-thumps at 15.35 / 18.35 s;
  pitch-dropping footstep thumps with heel transient; C–E–G+C2 phone-safe pad;
  HP22 brown-noise room tone + 48/96/144 Hz hum + room modes.
- **Delivery:** `The_Photograph_1080x1920_v5_silent.mp4` → mastered WAV
  (−13.9 LUFS / −1.1 dBTP, LRA 4.3) → h264 High 1080×1920 24 fps + AAC 320 kb/s
  48 kHz, **The_Photograph_1080x1920_v5.mp4**. 0 freeze events; black events
  only the intentional dawn open (0–0.58 s) and the fade tail (29.58–29.96 s).
  YMIN floor raised (blooms add leg; never < 31).

## v6 "A + B pilot" — autonomous studio seedling (2026-12-08)
Branch: `arena/e75f8efa-monarch-stickman`.

### Ladder A — 2D transcendent
- **`qa_gate.py`** — one-command auto-QA. ffprobe-less container probe (imageio
  ffmpeg has no ffprobe), duration/fps/resolution/streams, `freezedetect` (0),
  `blackdetect` vs `--black-allow` windows, ebur128 integrated loudness + true
  peak (`--lufs-min/--lufs-max`, `--tp-max`), window-aware `signalstats YMIN`
  (sub-floor frames outside allowed black windows = fail). JSON verdict; exit 0/1.
  v5 PASSES: dur 30.00 s · 1080×1920 · 24 fps · 1 v + 1 a · 0 freezes · −13.9 LUFS
  · −1.1 dBTP · 0 YMIN violations outside windows.
  v5 prints YMIN 11–15 in ~19/720 frames inside the intentional dawn-open /
  fade-tail beats — noted; revisit in v6 grade.
- **`out/The_Photograph_loop_12s.mp4`** — seamless ping-pong loop for TikTok/Reels
  loop physics: film 0–6 s forward + reversed, room-tone/motifs reversed too.
  Gate PASS (dur 12.0, black allowed 0–0.6/11.4–12.0), −14.1 LUFS / −1.1 dBTP.

### Ladder B — "fully 3D" pilot (5 s hero ECU, headless Blender)
- **`pilot_blender.py`** — the photograph ECU rebuilt from primitives: procedural
  beach print (numpy pixels → PNG roundtrip → Cycles), walnut table, teacup at
  frame-left (out of focus), fake god-ray + **real dawn SPOT raking the print**
  (the winning light), 75 drifting dust motes (deterministic sine keys), wall,
  framed landscape, 10 s-class push-in @ 85 mm (pilot5 = 5 s, 24 fps,
  640×1136, 36 samples + OIDN, motion blur). Track-to camera (Euler drift fixed),
  version-proof baked keys (Blender 5.0 FCurve API changed).
- **Headless-on-bare-Linux hack (untracked, `/tmp/stublibs`)**: `bpy 5.0.1` via
  PyPI (Blender 5.0) needed `libGL/libXrender/libXi/libxkbcommon/libSM/libICE/
  libXfixes` — all missing and no apt. Built stub `.so`s exporting the loader's
  required symbols (48 rounds) — bpy imports and Cycles CPU renders headless.
  Eevee is a non-starter here (no GL context); Cycles it is.
- **`pilot_audio.py`** — 5 s bed: HP-brown room tone + inharmonic G4 bell @ 2.6 s
  + A4 motif swell @ 3.1 s → −14.3 LUFS / −1.1 dBTP.
- Texture upload bug found & fixed: generated `bpy.data.images` pixels render
  black in Cycles; the PNG save→load roundtrip works every time (kept).
