# HANDOFF — Law 1 B4 film (Fouquet's fall, 16:9 painted)

**Read this first.** The sandbox resets to the branch tip between turns. Everything the
film needs is now committed, so a reset costs only the two things listed under "restore".

## 0. Restore after a reset (5 minutes)

```bash
cd /home/user/Monarch.Stickman
# 1. skill runtime
[ -d .agents/skills/directing-stickman-videos ] || {
  git clone --depth 1 https://github.com/kaomei/stickman-video-director.git /tmp/svd
  mkdir -p .agents/skills && cp -r /tmp/svd/skills/directing-stickman-videos .agents/skills/
}
npm config set strict-ssl false
cd .agents/skills/directing-stickman-videos && npm install --no-audit --no-fund   # canvas + sharp

# 2. static ffmpeg/ffprobe  (the renderer needs ffmpeg >= 4.2 for adelay=...:all=1)
mkdir -p /tmp/bin /tmp/ff && cd /tmp/ff
curl -sL https://registry.npmjs.org/@ffprobe-installer/linux-x64/-/linux-x64-5.2.0.tgz | tar xz
cp package/ffprobe /tmp/bin/ffprobe
rm -rf /tmp/whl && mkdir -p /tmp/whl && pip download imageio-ffmpeg -d /tmp/whl --no-deps -q
cd /tmp/whl && unzip -oq imageio_ffmpeg-*.whl -d x
cp "$(find x -name 'ffmpeg-linux*' -type f | head -1)" /tmp/bin/ffmpeg
chmod +x /tmp/bin/ffmpeg /tmp/bin/ffprobe

# 3. project wiring
cd /home/user/Monarch.Stickman/video_law1_b4
ln -sfn ../.agents/skills/directing-stickman-videos/node_modules node_modules
export PATH=/tmp/bin:$PATH
node ../.agents/skills/directing-stickman-videos/scripts/autopilot.mjs doctor --style B4
```

`narration.wav` and `audio/bed-hall.wav` are **not** committed (regenerate):

```bash
i=0; rm -f /tmp/list.txt
for f in ../video_law1/audio/beat*.mp3; do
  ffmpeg -v error -y -i "$f" -ar 48000 -ac 1 /tmp/b$(printf %02d $((i+1))).wav
  echo "file '/tmp/b$(printf %02d $((i+1))).wav'" >> /tmp/list.txt; i=$((i+1)); done
ffmpeg -v error -y -f concat -safe 0 -i /tmp/list.txt -c:a pcm_s16le narration.wav
# 61.040 s, sha256 starts 1a951a21

ffmpeg -v error -y -stream_loop 6 \
  -i ../.agents/skills/directing-stickman-videos/assets/b-audio-library/audio/rubberduck-general-100-2/sfx100v2_loop_ambient_01.ogg \
  -af "lowpass=f=900,highpass=f=60,volume=0.5" -t 62 -c:a pcm_s16le audio/bed-hall.wav
```

## 1. Where the film stands

| Piece | State |
|---|---|
| narration 61.040 s | done (rebuild with the snippet above) |
| captions, 41 cues, real pause-snapped timings | done — `ledger/captions.json`, `.srt` |
| cast: 5 sheets → 14 keyed poses | done — `art/poses/` |
| props: 8 keyed props | done — `art/props/` |
| plates | **5 of 20** — `open-plate-a`, `open-plate-b`, `p-warning-wall`, `p-law-book`, `p-law-page` |
| 27-shot spec + validate | done — stops at the first missing plate, by design |
| preview / reviews / render / accept | not started |

## 2. The remaining 15 plates (image generation is capped at 10/turn)

Generate in this order (each unblocks a run of shots):

1. `p-chateau-build` (shots 6)
2. `p-salon` (7, 8, 21)
3. `p-throne-side` (4, 5, 11, 13, 22)
4. `p-palace-dusk` (9)
5. `p-garden-party` (10, 23)
6. `p-court-medallion` (12)
7. `p-night-corridor` (14, 26)
8. `p-cell` (15, 16)
9. `p-business-chart` (17)
10. `p-gallery-records` (18)
11. `p-study` (19)
12. `p-throne-hall-day` (20, 25)
13. `p-cell-door` (24)
14. `p-stair-hall`, `p-carriage`, `p-workshop` (spares — currently unused by the spec)

Each one: brief in `ledger/asset-briefs.json`, full style-lock prompt in `prompts/<id>.txt`,
reference image from `.agents/skills/directing-stickman-videos/assets/b4/`.

After generating into `art/raw/<id>.png`:

```bash
ffmpeg -v error -y -i art/raw/<id>.png \
  -vf "crop=1364:767:6:0,scale=1920:1080:flags=lanczos" -frames:v 1 art/<id>.png
```

Then **look at it** — the plates carry the film's look, and the opening pair additionally
obeys the hard "left half quiet" rule.

## 3. Build + validate

```bash
export PATH=/tmp/bin:$PATH
cd video_law1_b4
node tools/build-project.mjs tools/spec-film.mjs ledger/film-project.json
node ../.agents/skills/directing-stickman-videos/scripts/autopilot.mjs validate ledger/film-project.json
```

Expected now: `B4 picture: shot 6 image hero is absent, outside its region or obscured`
(the missing château plate). When all plates exist it should report
`"valid": true` with `picture_motion` / `typography` / `opening_visual` all
`paint_diagnostic_pass`.

## 4. Deliver

```bash
node ../.agents/skills/.../autopilot.mjs preview ledger/film-project.json --seconds 20
node tools/film-shots.mjs templates ledger/film-project.json
# user views the 20 s preview, then:
node ../.agents/skills/.../autopilot.mjs approve ledger/film-project.json \
  --text-review ledger/reviews/text-review.json \
  --picture-review ledger/reviews/picture-review.json \
  --note "B4 Law 1 preview approved"
node ../.agents/skills/.../autopilot.mjs render ledger/film-project.json
node ../.agents/skills/.../autopilot.mjs accept-text  ledger/film-project.json --review <json>
node ../.agents/skills/.../autopilot.mjs accept-picture ledger/film-project.json --review <json>
```

## 5. Hard-won rules (full detail in `ledger/PILOT-NOTES.md`)

- Render plane is **1280x720**; feet lines and heights in `tools/ground.mjs` are plane units.
  Authoring them in 1080 units pushes figures off-frame.
- `keyframe.t` is **shot-local** and must satisfy `0 <= t <= end-start`.
- Every shot <= 3.00 s, and `times.hold` must land before the shot's last frame.
- The MID picture sample must differ from BOTH before and after — a plain fade does not.
  The builder re-keys every entering layer to `0 -> 0.4 -> 1` straddling the mid sample.
- Motion regions are measured from the layers, never hand-written.
- Missing plates throw at build time; do not let the builder substitute art.
- `sfx` / `audio_cuts` must stay empty for this film (B4 rejects unmotivated cues).
