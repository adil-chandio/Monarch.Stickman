#!/usr/bin/env bash
# Build the Law 1 portrait mix: approved narration + causally-placed SFX + original music.
#
# Two stages on purpose. Stage 1 builds the sound-effects and music bus at full
# internal dynamics. Stage 2 sums that bus with the narration at a fixed offset,
# which keeps the voice exactly where it was recorded and avoids the channel-layout
# averaging that a many-input amix applies (mono upmix + normalize silently costs 3 dB).
#
# Every SFX time is the measured word onset from scene/stage-anchors.json, so the
# effect lands on the same frame as the picture change that motivates it.
set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
cd "$(dirname "$0")/.."

A=audio/sfx/audio
OUT=scene/audio/mix.wav        # must live inside scene/ for the production gate
NARR=narration.wav
BED=scene/audio/bed.wav
BUS=/tmp/law1_bus.wav

# ---- stage 1: effects + music bed (no narration) ----
ffmpeg -v error -y \
  -i "$BED" \
  -i "$A/artisticdude-swishes/swish-1.wav"           \
  -i "$A/kenney-impact/impactBell_heavy_000.ogg"     \
  -i "$A/kenney-rpg/bookFlip1.ogg"                   \
  -i "$A/kenney-rpg/creak1.ogg"                      \
  -i "$A/kenney-impact/impactMetal_heavy_000.ogg"    \
  -i "$A/kenney-rpg/handleCoins.ogg"                 \
  -i "$A/kenney-impact/impactBell_heavy_000.ogg"     \
  -i "$A/kenney-interface/close_003.ogg"             \
  -filter_complex "\
    [0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,atrim=0:61.04,volume=0.30[bed];\
    [1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.20,adelay=8460|8460[s1];\
    [2:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.26,adelay=8630|8630[s2];\
    [3:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.24,adelay=5730|5730[s3];\
    [4:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.22,adelay=19600|19600[s4];\
    [5:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.30,adelay=33140|33140[s5];\
    [6:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.20,adelay=44260|44260[s6];\
    [7:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.24,adelay=54700|54700[s7];\
    [8:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.20,adelay=59210|59210[s8];\
    [bed][s1][s2][s3][s4][s5][s6][s7][s8]amix=inputs=9:duration=first:dropout_transition=0:normalize=0,\
      atrim=0:61.04[bus]" \
  -map "[bus]" -c:a pcm_s16le -ar 48000 "$BUS"

# ---- stage 2: narration (gain-exact) over the bus ----
ffmpeg -v error -y \
  -i "$NARR" -i "$BUS" \
  -filter_complex "\
    [0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=1.0[voice];\
    [1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=1.0[fx];\
    [voice][fx]amix=inputs=2:duration=longest:dropout_transition=0:normalize=0,\
      alimiter=limit=0.95:level=0,atrim=0:61.04[a]" \
  -map "[a]" -c:a pcm_s16le -ar 48000 "$OUT"

ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT" | sed 's/^/mix duration: /'
