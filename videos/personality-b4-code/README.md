# B4-inspired code-only personality test

A 10.6-second portrait proof, inspired by B4's legible cool-toned 2D environments, round white heads, compact white gloves and thriller staging. The original artwork and acting are generated with SVG geometry; no image plates, reference footage or generated-image slides are used. The storm and confrontation are editorial metaphors for the existing personality narration, not factual events.

Five visual beats change within three seconds: pressure in a room (0–2.23), close-up calming (2.23–4.1), steady in the storm (4.1–5.801), confrontation (5.801–8.8), and pause gesture (8.8–10.6). The dry voice is reused from the B5 project; low noise and a low-frequency tone are synthesized by FFmpeg. It is an independent B4-inspired vector experiment, not an approved B4 production or a claim of equivalence to the painted showcase.

Requirements: Node.js, the installed skill's `sharp`, ffmpeg with libx264 and AAC, and the existing B5 `scene/audio/voice.wav`.

```sh
node videos/personality-b4-code/test.cjs
NODE_PATH="$PWD/.agents/skills/directing-stickman-videos/node_modules" \
FFMPEG="$PWD/.tools/bin/ffmpeg" node videos/personality-b4-code/render.cjs
```
