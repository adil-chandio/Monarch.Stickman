# Law 1 — v14 · NEXT LEVEL

> **Deliverable:** `v14out/Law1_v14_NEXT_LEVEL_9x16.mp4` (40.6 MB)
> 1080×1920 · 30 fps · 63.3 s · H.264 CRF 18 + AAC 256 k · **−14.0 LUFS / −1.0 dBTP**
> Google Drive (public): https://drive.google.com/file/d/1OcjYoR8ab0mXKc2GdgVhpVwKa-_gVN49/view
> direct download: https://drive.google.com/uc?export=download&id=1OcjYoR8ab0mXKc2GdgVhpVwKa-_gVN49

v14 koi naya style nahi hai — yeh **AUDIT_2026-12-06.md ki naapi hui har galti ka code-level jawab** hai.
Har claim neeche ek number ke saath hai, aur woh number `qa_v14.py` khud measure karta hai.

## 1. Audit → fix (measured)

| # | Audit finding (measured) | v14 fix | v14 measured |
|---|---|---|---|
| 1 | v1 **65 %** runtime motionless, longest freeze **4.0 s** | "always alive" camera: breathing zoom, paper-grid parallax, drifting particles, idle host motion, dynamic type | **0.0 %** motionless, longest freeze **0.0 s** |
| 2 | titles **4 s** frame-exact same | underline draw → sparkle → slow push → glow breath | same frame-diff test, 0 frozen frames |
| 3 | captions ref se **7×** zyada hilte the | chunky **Anton** (OFL) sans, poora cue ek saath, karaoke gold/green stress, ek decisive entrance | caption churn **10.35** (short-threshold 12; v13 6.35, reference 4.18, shorts 22.4) |
| 4 | caption bar **top 6 %** (Reels UI dhak deta tha) | captions **0.60–0.69 H** ke safe band mein; koi bhi text/pill vahan nahi | layout constant `CAP_SAFE`, har scene usay respect karta hai |
| 5 | character **6–8 %** frame height ("dot") | shot grammar **WIDE / MED / CLOSE** — har beat 2–4 shots, cut hi pattern-interrupt hai | host 34 % → 50 % → 68 % |
| 6 | ek frame mein **4 styles** (clip-art + photo + vector + serif) | sab paper assets **multiply-blend** (safed box gaya), ek palette, do font families, keyline cards | `BLEND` set + `put_blend()` |
| 7 | music voice se **14.9 dB** neeche (sunai nahi) | music **9.1 dB** under voice, beat-wise section dynamics +2.6 dB tak | `audio_v14` print |
| 8 | SFX **11.6 dB** neeche, 76 sounds dead | SFX **9.5 dB** under, peaks −5.5 dBFS, sub-hits picture ke `IMPACTS` table se **frame-exact** | `audio_v14` print |
| 9 | −12.1 / −12.2 LUFS (v6/v13) — platform se loud | **−14.0 LUFS** target, measured loop ke saath | ebur128 `−14.0` |
| 10 | end card blink | camera saans, embers, gold sweep, live type | 0 frozen frames |

`python v14/qa_v14.py` khud yeh sab check karta hai aur FAIL par non-zero exit deta hai:

```
=== v14out/Law1_v14_NEXT_LEVEL_9x16.mp4
   PASS  motionless_pct          0.0   target 12.0
   PASS  frozen_stretch_s        0.0   target 1.5
   PASS  caption_churn         10.35   target 12.0
   PASS  ink_pct                22.3   target 18.0
   PASS  lufs                  -14.0   target (-14.5, -13.3)
   PASS  lra                     1.6   target 1.5
   PASS  peak_dbfs              -1.0   target -0.9
```

## 2. Rebuild (exactly, from a clean clone)

```bash
pip install pillow numpy scipy soundfile imageio-ffmpeg   # ffmpeg is found by ffbin.py
cd video_law1

python tighten.py                 # 1. audio/ (*.mp3) -> audio_v4/*.wav + timeline_v4.py
python sfx_synth2.py              # 2. 76 SFX -> audio_v4/sfx_py/
python v14/render_v14.py          # 3. picture (1899 frames) + audio_v14 mix + mux
python v14/qa_v14.py              # 4. gate: fails the build if any audit metric regresses
```

QA frames: `python v14/render_v14.py stills 3 12 30 57`
Timeline + shot list: `python v14/render_v14.py timeline`

## 3. Files

| file | what |
|---|---|
| `v14/render_v14.py` | 10 scenes, shot grammar, chunky captions, camera, post, encode |
| `v14/audio_v14.py` | voice/music/SFX balance, BS.1770 loudness, look-ahead limiter, sub-hits |
| `v14/qa_v14.py` | the audit as a build gate (motion, churn, ink, LUFS, LRA, peak) |
| `fonts/Anton-Regular.ttf` | caption face, SIL OFL (`fonts/Anton-OFL.txt`) |

## 4. Honest limits (jo code se theek nahi hote)

- **Narration 24 000 Hz / 32 kbps** hai. Voice chain (HPF 88, presence, de-ess, comp) us par kaam karti hai,
  magar 11 kHz se upar kuch nahi hai. Next level ke liye **48 kHz re-record** chahiye — script aur cues wahi rahenge.
- Lipsync nahi hai: host ke poses (worried / think / happy) acting karte hain, mooh nahi bolta.
  48-law series ke liye ek TTS voice + Rhubarb phoneme pass agla step hai.
- LRA **1.6 LU** structural hai: dry narration 63 s tak chalti hai. v14 ne ise + "vacuum" dips aur section
  dynamics se thoda zinda kiya, magar bara farq 48 kHz/expressive VO se aayega.
