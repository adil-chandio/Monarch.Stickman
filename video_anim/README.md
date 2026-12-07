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

**Note.** This render still carries the known v3 rig defects (horned sleeves,
ring arc, pouch, floating cup/photo, thumb placement) dissected in
`NEXT_LEVEL_PLAN.md`; the v4 "Ultra Monarch" build plan there requires sign-off
before a v4 render, and none of the lost v4 artifacts were recoverable.
