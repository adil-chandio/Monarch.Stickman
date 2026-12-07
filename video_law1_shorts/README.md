# video_law1_shorts — the 9:16 short

`ledger/script.json` is the script; everything else is derived from it.

## Build

```bash
npm install --no-save @napi-rs/canvas          # canvas + libx264 pipe

python tools/build-cues.py                     # ledger/cues.json (measured, see below)
python tools/cut-faces.py                      # boss-heads/ + meta.json
node  tools/render-short-g3.mjs                # full pass (video + voice + mix)
```

Useful switches:

| env | meaning |
| --- | --- |
| `W` `H` `FPS` | frame size (default 720x1280 @ 60) |
| `TAIL` | seconds the closing wide holds after the last word (1.70 = the published mix, 2.05 = room for the end card) |
| `PLAYBACK=1` | reuse the published mix instead of rebuilding the voice, and write `short-g4.mp4` |
| `FFMPEG` | ffmpeg binary; `../video_law1/ffbin.py` prints the one this repo uses |
| `STICKMAN_FONTS` | font dir (falls back to `../video_law1/fonts`) |

`--stills=1.9,5.8` renders single frames instead of the video — the cheap way to
check a seat or a caption before committing to a 60 s render.

## The three inputs the repo did not have

* `ledger/cues.json` — decoded from the per-line TTS files, which are not
  versioned. `tools/build-cues.py` measures the grid from
  `ledger/output/short-g3.mp4` instead: band-pass 300-3200 Hz, floor-tracked
  envelope, 11 phrase regions, words distributed by syllable weight. Energy
  alignment, not phoneme alignment — word onsets can drift ~100 ms, phrases do
  not.
* the voice — `PLAYBACK=1` reuses the published mix so picture can be reviewed
  and A/B'd; the full `buildVoice` path is untouched.
* `ArchivoBlack.ttf` — falls back to `../video_law1/fonts`.

## The boss composite

`art/plates/v2/p2-boss-body.png` is headless; `v3/boss-expressions.png` holds six
heads. `tools/cut-faces.py` turns the sheet into `v3/boss-heads/` (head only:
suit removed, halo killed, stub of the cell's own neck cut at its pinch, skin
tone-matched to the plate) and writes `meta.json` with each expression's chin row
and head width.

The renderer then anchors the **chin** and fits the **head width** — measured off
`v2/p2-boss.png`, the same close-up with the boss's head drawn on: head+hair
0.398 W, centre 0.4987, chin 0.5785 H.

## Measure it

```bash
python tools/qa-short.py ledger/output/short-g4.mp4
```

freeze / motionless / churn / loop-difference / ink at 360x640.
