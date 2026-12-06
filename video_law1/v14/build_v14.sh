#!/usr/bin/env bash
# Law 1 — v14 full rebuild, in order, with a gate at the end.
# Fails fast: any step that breaks, or any audit metric that regresses, exits non-zero.
set -euo pipefail
cd "$(dirname "$0")/.."          # -> video_law1/

PY=${PY:-python3}

echo "== 1/4 build voice + timeline  (audio/ -> audio_v4/, timeline_v4.py)"
$PY tighten.py

echo "== 2/4 build SFX library        (audio_v4/sfx_py/, 76 one-shots)"
$PY sfx_synth2.py

echo "== 3/4 render picture + mix + mux"
$PY v14/render_v14.py

echo "== 4/4 QA gate"
$PY v14/qa_v14.py
echo "OK -> v14out/Law1_v14_NEXT_LEVEL_9x16.mp4"
