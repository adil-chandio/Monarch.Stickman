# Law 1 · Never Outshine the Master — B5 portrait production note

**Deliverable:** `law1-law1-never-outshine-b5-9x16.mp4` (1080×1920, 30 fps, 61.04 s, H.264 + AAC 48 kHz)
**Route:** B5 Avatar Explainer, new story, default first-preview workflow
**Branch:** `arena/4aa4a718-monarch-stickman`

## What was reused vs. newly authored

| Element | Status | Detail |
|---|---|---|
| Narration | **Reused, unmodified** | `video_law1/audio/beat01–10.mp3`, original speed, concatenated to 61.04 s. No new TTS, no regeneration. |
| Presenter | **Approved reuse** | Bundled `assets/rig/spider-approved.svg`, byte-identical (sha256 `10c7aa42…`), declared `approved_reuse` and verified as `approvedRigReuse` by the production gate. |
| Script + caption cues | **Reused** | `video_law1/SCRIPT_LAW1.md`; all 147 spoken words appear exactly once, in order. |
| Stage, layout, captions atlas, word timing, music, SFX placement | **New for this film** | Portrait is a native re-layout, not a crop or squeeze of 16:9. |

## Why the film is 61 s, not the 30–45 s in the ask

The brief targeted 30–45 s, but the only approved narration for Law 1 is the
existing ten-beat recording, which runs 61.04 s. Reusing accepted speech is a
standing rule ahead of regenerating it, and cutting the approved audio to fit a
length target would have changed the script. The film therefore follows the
recording exactly. **If a true 30–45 s cut is wanted, that needs a new shortened
narration approved first** — it cannot be reached by editing this one.

## Caption timing — read this before judging sync

Word timing is **authored, not measured**. Each beat's exact recorded duration is
distributed across that beat's words by syllable weight, with semantic block
boundaries placed where the script's own cue table breaks. Word *order* and block
*order* are exact; individual word onsets drift by up to roughly half a second
from the real voice inside a long beat.

That is why the review below claims caption *presence, wording, order and readability*
— not word-accurate sync. Forced alignment would be needed to raise that claim.

## Music

The bundled music catalogue did not survive the earlier asset prune, so rather than
ship a silent music bed or a placeholder, the score is **original synthesis written
for this film** (`tools/build_music.py`): a ten-section form that tracks the story
beats, generated from sine/triangle partials at build time. No sampled, downloaded
or third-party recording is used, so there is nothing to clear. Provenance is a
statement, not a licence claim.

## Encoded-candidate review (actual playback scope)

Reviewed the encoded MP4, not the source frames: inspected the full film at 26 sample
points and heard the mix across the whole timeline.

**Picture** — clean on every beat. Warning triangle → mark thickens to red on SMART →
48 LAWS card → figure climbs onto the master's crown → hand presses him down, crown
struck flat → France 1661 palace assembles → crown descends, TOO ROYAL stamp slams →
King's face smiles, then inverts with flames on JALAN → calendars peel, prison bars
slam on GIRAFTAR, key turns → figure pinned under crown, trophy handed down → credit
travels, star stays, downward arrow refused → success fades, BEIZZATI brand holds →
LAW ONE close card with the CTA held to the final frame.

**Defects found and repaired in this pass:**
1. VIDEO tag collided with the caption band → raised and shrunk.
2. Face mouth vanished mid-beat, leaving a floating head → mouth now drawn for the whole beat.
3. TOO ROYAL stamp was a near-invisible ghost before the slam → full-opacity pre-slant added.
4. Trophy popped out between INAAM and CREDIT → held across the beat.
5. Figure disappeared after the bracket press → held with a settle motion.
6. Beat 8 had a nested-condition bug that blanked the stage → rewritten.
7. Close card faded to near-empty on the last frames → now held to the end.

**Sound** — narration is the approved Urdnglish recording and stays dominant.
Measured like-for-like against the voice-only track, music plus effects raise level
by only +0.1 to +1.0 dB in sampled windows, so nothing masks a word. Effects land on
the words they depict (metal clang on GIRAFTAR, bell on NEVER, coins on INAAM, UI
close on Follow). Score and room tone run the full 61.04 s with no silent gap.

**What I did not verify:** I cannot hear as a listener can, so music/taste balance and
word-level caption sync remain unverified by me; and no formal B5 visual-acceptance
protocol was run (this is the default first-preview route, not strict QA).

## Technical gate results

- `validate` → `mode: new_story`, presenter `approvedRigReuse: true`, 45 motion intervals, timeline fully covered.
- `frames --all --trusted-code` → 1831 frames + ledger, `complete: true`.
- `encode` → `full_decode: pass`, `status: pending_visual_review`.
- Motion sampler: all 45 intervals show real pixel change (`FAILING INTERVALS: 0`).

## Reproduce

```bash
python tools/build_captions.py      # atlas, word timings, stage anchors
python tools/build_music.py         # original score -> scene/audio/bed.wav
./tools/build_mix.sh                # narration + SFX + score -> scene/audio/mix.wav
python tools/build_manifest.py      # production.json from real hashes + anchors
node <skill>/scripts/character-explainer.mjs validate .
node <skill>/scripts/character-explainer.mjs frames   . --all --trusted-code --output /tmp/frames_law1
node <skill>/scripts/character-explainer.mjs encode   . --frames-dir /tmp/frames_law1 --audio scene/audio/mix.wav --output /tmp/out
```
