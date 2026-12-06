# Opening v2 — code-only B4-inspired test

A 10.6-second work-in-progress (not the 70-second film). The program draws each frame as SVG and adds five eased 2D camera push/pans. It uses the existing approved narration, a quiet rain bed, one pressure accent and a swish placed at the rising-hand motion. No external images or generated visual plates are used. Perspective is 2D; no true 3D renderer was used.

Reproduce from repository root, after installing the pinned skill and providing ffmpeg:

```sh
node videos/personality-b4-code/v2/test.cjs
NODE_PATH="$PWD/.agents/skills/directing-stickman-videos/node_modules" \
FFMPEG="$PWD/.tools/bin/ffmpeg" node videos/personality-b4-code/v2/render.cjs
```

Renderer uses original `../scene.cjs` vector functions and `videos/powerful-personality-b5/scene/audio/voice.wav`. It writes an ignored 720x1280 30fps MP4, with 48kHz AAC and a single-pass loudnorm target of -16 LUFS / -1.5 dBTP. The first inspected render decoded fully and measured -16.3 LUFS / -1.5 dBTP. These are measurements, not creative/audibility approval. See `audio/CREDITS.md`, `cues.json` and `RESEARCH-AND-PLAN.md`. Listen on headphones/phone and review the complete film before acceptance.
