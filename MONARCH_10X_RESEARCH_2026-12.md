# MONARCH — 10X UPGRADE RESEARCH: "Tabahi Level" Map (2026-12-09)

**Branch `arena/e75f8efa-monarch-stickman` · Status: RESEARCH ONLY — no video render, no new installs, no distribution wiring until you approve specific items.**

This document extends (not replaces) `MONARCH_ULTRA_RESEARCH.md` (2026-12-07), `NEXT_LEVEL_PLAN.md`, `MONARCH_GODMODE_FORENSIC_2026-12.md`, `STICKMAN_SKILL.md`. It is grounded in **live verification on 2026-12-09** (GitHub REST API star/license reads; web sources linked in §9). Where a number is an estimate or an opinion it is labelled as such. Nothing here is auto-executed.

**Workspace note (honesty):** this session's sandbox had been re-cloned from the base commit; the working tree held an older `.gitignore` + identical copies of everything already pushed. I verified every differing file was byte-identical to (or a subset of) `origin/arena/e75f8efa-monarch-stickman` @ `2c5a94b`, stashed it as a backup (`stash@{0}`, never dropped without your OK), and fast-forwarded. All committed work (video_anim, shorts, v14, docs) is intact locally and on the remote. The stash contains nothing that is not already in `2c5a94b`.

---

## 0. The honest framing (read this first)

"Ultra god-mode invincible" is **not a tool you download** — it is three things, in order of leverage:

1. **A hook that survives the 400 ms swipe decision** — measurable, A/B-testable, and 80% of "tabahi" distribution math.
2. **A pipeline that cannot silently ship broken frames or silent-unlink mistakes** — we already have most of this (qa_gate.py PASS on v5; qa-short.py for the shorts).
3. **Distribution discipline** — knowing exactly which retention numbers decide reach, and instrumenting for them.

Tools amplify these; they don't substitute for them. The second uncomfortable truth: **MoneyPrinterTurbo (148.5k★) and template-AI pipelines are how channels get demonetized under YouTube's July 15, 2025 "inauthentic content" policy.** Our moat is the opposite: hand-built, code-drawn, distinct per-law stories. We should become *more* differentiated as we scale, not more templated.

**What "tabahi next level" means in one line:** same pipeline, rigged with benchmarked hooks + one cheap generative tool for the 4–6 shots code can't sell + captions and voice that hold attention — shipped against explicit retention KPIs, per law, without human babysitting every frame.

---

## 1. Where we actually stand (verified 2026-12-09)

| Asset | State | Honest gap |
|---|---|---|
| "The Photograph" 2D film v5 | Rendered, QA PASS, on Drive | No distribution; no captions track (silent by design); motion subtle |
| 12 s seamless loop | Delivered, QA PASS | TikTok loop physics help, but reposts need the hook variants (pending from Ladder A) |
| 3D Blender pilot (ECU) | Rendered 480×854, presented | NOT full-res; audio bed 5 s padded; look-approval pending; full 3D film unquoted cost (~5× pixels vs 480p ≈ many CPU-hours; CI render farm §4/P2) |
| Law1 v14 (Law of Power #1) | Committed (`v14out/Law1_v14_NEXT_LEVEL_9x16.mp4`, 40 MB) | In-git MP4 weight; QA via qa_v14.py |
| `video_law1_shorts` 9:16 short (g3/g4) | Committed; boss face-plate + expression puppet rig; karaoke captions; synthesized SFX; `qa-short.py` | 60 fps canvas render is slow; plates are one-off; not parameterized for 48 laws |
| `qa_gate.py` | Committed; v5 PASS | Doesn't yet check: loop-continuity diff, first-3s motion/hook energy, caption safe zones, VMAF |
| stickman-video-director skill (kaomei) | Installed, pinned `c39778a`, 10.8k★ MIT, active (pushed 2026-12-09) | Not yet used to produce a shipped Law short; newer forks exist (Chinese) — skip |
| Audio | Synthesized numpy beds; −14 LUFS two-pass planned, never run on a master | No human voice; no speech intelligibility pass (+2 dB @164 Hz social-master plan pending) |
| Distribution | Zero (Drive only) | No YouTube/TikTok instrumentation; no KPI sheet; nothing posted (correct — no OK given) |

**Scorecard verdict:** craft is strong, distribution is zero, consistency across 48 laws is unbuilt, and voice/narration is the weakest link for the shorts format. That is where the money is.

---

## 2. What "tabahi" measurably means — the 2026 algorithm data (cited)

### 2.1 YouTube Shorts

Sources: [katto](https://katto.tech/blog/youtube-shorts-algorithm-2026-how-to-get-your-clips-seen), [Gyre](https://gyre.pro/blog/youtube-shorts-view-count-update-impact-strategy-what-to-do-next), [Fastlane](https://www.fastlane.ai/blog/youtube-shorts-algorithm-2026), [Fliki](https://fliki.ai/blog/youtube-shorts-algorithm-explained), [Humble&Brag](https://humbleandbrag.com/blog/youtube-shorts-benchmarks) (all 2026).

- Distribution is two-phase ("explore" seed → "exploit" widening); a clip re-tests sequentially and can re-fire weeks later.
- **Viewed vs Swiped Away** (Studio → Shorts analytics) is the hook diagnostic: **70%+ viewed = viral territory; <30% viewed = feed-death.** Target: **<25% swipe-away in first 3 s.**
- **Average percentage viewed (APV)**: **>70% = excellent; 50–70% = pushed; <30% = distribution stops.** Replay counts as views; loops compound.
- 2026 nuance: loop-engineering is now partly detected ("systemic loop") — loops must earn the second watch legitimately (detail worth catching), not mechanically hide a cut.
- Shorts run ≤3 min but **22–45 s is the dense-information sweet band**; Shorts now surface as a first-class search result (Jan 2026), so searchable keywords in title/description matter at upload time.
- Watermarks from other platforms flag the video as reused content (reach penalty).

### 2.2 TikTok

Sources: [SocialScale Hub](https://www.socialscalehub.com/academy/tiktok-follower-first-algorithm-2026), [Likes.io](https://likes.io/blog/tiktok-algorithm-2026), [Digital Marketing Agency SG](https://www.digitalmarketingagency.sg/blog/tiktok-algorithm), [SocialPilot](https://www.socialpilot.co/blog/tiktok-algorithm), [audience.my](https://audience.my/tiktok/tiktok-algorithm-changed/) (2026, creator-analytics-based; treat exact weights as **estimates, not platform-confirmed**).

- **2025–2026 structural shift: follower-first seed.** New uploads are shown to a slice of your *followers* first (not a stranger pool); expansion to FYP unlocks only if that cohort clears the bar.
- Completion bar rose from ~50% (2024) to **~70%** (2026). Watch-time + completion ≈ **40–50% of the ranking signal**; saves/shares ≈ **25–35%**; likes/comments the rest.
- **Shares to DMs ≈ 3× likes**; saves and shares outrank likes; rewatch/second-watch rate added as a signal.
- **7–15 s is the cold-start sweet spot** (≈41% FYP graduation in one cited dataset); 31–60 s needs structure and information density; **>70% of videos 31–60 s graduated at only ~22%.**
- Post when followers are online; 3–5 strong posts/week > daily weak ones.

### 2.3 Instagram Reels — treat as same family

No fetched 2026 source this session; assume Shorts-like weighting (completion + sends/shares) until verified. Do not design differently for Reels this quarter — re-verify at the next research pass.

### 2.4 YouTube "inauthentic content" (monetization risk)

Sources: [YouTube Help 1311392](https://support.google.com/youtube/answer/1311392?hl=en), [14328491](https://support.google.com/youtube/answer/14328491?hl=en), [DEV Community analysis](https://dev.to/medevsmaker/what-youtubes-inauthentic-content-policy-means-for-faceless-ai), [havincy](https://havincy.com/blog/youtube-inauthentic-content-policy-faceless-ai) (2026).

- Renamed **"repetitious" → "inauthentic content"** (2025-07-15). Banned from YPP: mass-produced/generic/repetitive templates **across the channel**; "characters in the same situation with same outcome"; slideshow/caption-crawl; AI clips stitched without a through-line; AI personas as human experts on health/legal/financial/political topics.
- **Allowed explicitly:** "using AI to visualize a unique character and narrative you invented"; AI for script edits or background visuals — **if the finished video demonstrates your creative vision.**
- Disclosure tracks realism, not AI use: animated/non-realistic or AI-as-assistant needs no label; realistic synthetic scenes/events do ("AI use = Yes" in Studio). Sharing publicly with disclosure does not itself limit reach.
- **Our posture:** every Law video is a distinct script, distinct visuals, one consistent but always-evolving recurring cast — textbook "passing." Never ship a same-format/same-plot variant. Keep the description line about craft ("hand-built with code & original drawings") honest.

### 2.5 Turning benchmarks into gates (what we build)

| Benchmark | Gate we add (automated) | Where |
|---|---|---|
| Swipe-away <25% / APV >70% (YT) | `hook_motion` check: motion energy (frame-diff) in first 3 s ≥ k× the 3 s body median; first frame must contain face/text/hand subject (salience via center-of-mass of high-frequency detail) | `qa_gate.py` |
| Loop / rewatch bonus | `loop_diff`: mean |pixel(first) − pixel(last)| ≤ ε on the 12 s loop master (already implemented in `video_law1_shorts/tools/qa-short.py` — port to `qa_gate.py`) | `qa_gate.py` |
| 22–45 s band (YT) / 7–15 s (TT) | duration budgets per target surface, enforced in the ledger → build fails outside band | shorts ledger |
| Retention (any) | pattern-interrupt audit: ≥1 visual or sonic change per 2.5 s of run time; automated by scene-cut/motion-derivative timeline scan | `qa_gate.py` |
| −14 LUFS / −1 dBTP | already planned in Ultra doc §1.4 (two-pass loudnorm print_format=summary) — **still not executed on any master** | M4 task |
| Silence is a tool | max continuous −45 dB floor already allowed in gate; keep | `qa_gate.py` |

**KPI sheet to track per upload** (from Studio/TikTok analytics, one row per video): Viewed-vs-Swiped %, APV %, Engaged views, Shares/1k, Saves/1k, Rewatch %, Loop rate, Sub conversion. Stored in Supabase `uploads` table once M7 is approved.

---

## 3. The verified 2026 tool landscape (stars & licenses pulled live 2026-12-09)

### 3.1 Generative video — the one genuinely new capability since the last research pass

| Model / repo (verified) | ★ / License | What it does | Monarch verdict |
|---|---|---|---|
| [Wan-Video/Wan2.2](https://github.com/Wan-Video/Wan2.2) | 19,455 · Apache-2.0 | T2V/I2V/TI2V; TI2V-5B (~8–24 GB, 720p, ~24 GB card, 5 s clip ≈9 min on a 4090 class card); A14B (80 GB, 720p). Wan 2.5→3.0 are **not open weights** (paid API only) | **The pick.** Clean license for commercial, Apache-2.0 everywhere incl. PK→global; ComfyUI workflows exist. Use for 4–6 hero shots only |
| VBench confirms: Wan 2.2 ≈ **84.7% aggregate** (open leader); SOTA2 I2V β: HunyuanVideo-I2V 98.86 subj.-consistency, **Wan2.2-TI2V ≈ 98.58 / 99.41** subj. consistency | — | — | Wan 2.2 is the best quality/cost/license point we can touch |
| [Lightricks/LTX-Video](https://github.com/Lightricks/LTX-Video) + [LTX-2](https://github.com/Lightricks/LTX-2) (LTX-2.5, 2026-08) | 11,646 / 10,579 · code Apache-2.0 | **First open single-pass audio+video model**; 2B→13B→22B ladder; native 4K/50 fps; ~20 s clips | Code clean; **weights under LTX-2.x Community License** (free < $10M ARR, paid above; Gemma 3 encoder terms on top). Strong alt for hero shots if Wan disappoints; keep the license file with the episode source |
| [Tencent-Hunyuan/HunyuanVideo](https://github.com/Tencent-Hunyuan/HunyuanVideo) + [HunyuanVideo-1.5](https://github.com/Tencent-Hunyuan/HunyuanVideo-1.5) | 12,885 / 4,632 · NOASSERTION (Tencent Community) | 13B → 8.3B (Nov 2025), ~14–24 GB with FP8+offload; very strong motion | **Skip.** License excludes EU/UK/KR; 100M-MAU cap; global EU audience makes it a legal mine. Not worth it |
| [hpcaitech/Open-Sora](https://github.com/hpcaitech/Open-Sora) | 29,983 · Apache-2.0 | Training + inference framework; community scores near HunyuanVideo | Overkill for us; quality below Wan 2.2; skip unless research-grade experiments |
| [Comfy-Org/ComfyUI](https://github.com/Comfy-Org/ComfyUI) | 150,644 · GPL-3.0 | Node-graph engine for all of the above; per-shot workflow JSON is source (commit it) | **The engine** for any gen experiment; GPL doesn't infect outputs |
| [ATH-MaaS/Pixelle-Video](https://github.com/ATH-MaaS/Pixelle-Video) | 30,820 · Apache-2.0 | Chinese "fully automated short video engine" | Architecture reference only (Chinese docs); not to ship |
| [harry0703/MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo) | 148,529 · MIT | Topic → finished short, zero creativity required | **Do not adopt** (inauthentic-content slop magnet; see §2.4). Steal only the "one command → gated MP4" contract, which we already have |

**Image-to-video routing (the $-efficient way):** [VidRouteBench](https://github.com/dayuwang401/VidRouteBench) (arXiv:2611.28099, Nov 2026): **sampling a weak model k times can beat a strong model 1× at equal budget** (121× cost span across 16 model×config arms; OPMU routing). Practical rule: generate **k=3–4 Wan 2.2 seeds per hero shot**, gate on VBench-lite (§3.5) + human eyeball, keep the winner. Expect ~$0.5–2 per kept clip on rented 4090 (Vast/RunPod), or ~free-but-slow on Kaggle/Colab T4-class (8–12 GB tight but 5B-distilled/GGUF builds fit).

**Phase change to understand:** this converts "AI video" from a content farm into **one keyframe-perfect light/steam/shadow pass**. Type of shot that benefits: the photograph's steam curling, dawn shaft drifting, dust motes, coat fabric — **never faces, never bodies** (style clash + policy risk). Our stickman identity stays code-drawn everywhere.

### 3.2 Frame rate & upscaling (cheap, license-clean)

| Repo | ★ / License | Use |
|---|---|---|
| [xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) | 38,065 · BSD-3 | 720p→1080p plates & plates from AI gens (bicubic ghosting killer) |
| [hzwer/ECCV2022-RIFE](https://github.com/hzwer/ECCV2022-RIFE) | 5,769 · MIT | 24→48/60 fps *feel* shots (cheap smoothness for Shorts feed); 2024-era but stable & maintained enough to rely on |
| [DepthAnything/Depth-Anything-V2](https://github.com/DepthAnything/Depth-Anything-V2) | 9,295 · Apache-2.0 | Depth-map parallax for photographic plates (i.e. "The Photograph" photo itself can breathe with true depth instead of hand-tuned layers) |

### 3.3 Voice & speech

| Tool | ★ / License | Languages | Verdict |
|---|---|---|---|
| [SYSTRAN/faster-whisper](https://github.com/SYSTRAN/faster-whisper) | 27,374 · MIT | 99 (incl. Ur/Hi) | **Adopt now.** Word-level timestamps on CPU int8 for karaoke re-timing; supersedes envelope-weighted word placement in `build-cues.py` (keep envelope as fallback) |
| [resemble-ai/chatterbox](https://github.com/resemble-ai/chatterbox) | 28,610 · MIT | **23 — no Urdu** (Hindi yes) · **retired Aug 2026** (archived, no support) | English/Hindi only; fine as free English narrator; **not for Urdu**; treat as frozen research, code still MIT |
| [hexgrad/kokoro](https://github.com/hexgrad/kokoro) | 10,703 · Apache-2.0 | 8 (en/fr/ja/… no ur/hi) · 82M, CPU-fast | Best free *fast* English voice; great for prototypes; not Urdu/Hindi |
| [ElevenLabs](https://elevenlabs.io/pricing) | closed · paid | **Urdu = Eleven v3/v4 only** (70+/90+ langs) · Starter **$6/mo** (30k chars"~30 min, commercial license, instant cloning) · Creator $22/mo | **Only route to a genuinely human Urdu/Urdnglish narrator.** One $6 month = ~30 min of VO = an entire Law series. This is the highest-emotional-ROI spend available; decision pending (§7) |

Faceless-AI policy note: cloning **your own** voice is explicitly allowed; cloning strangers requires consent.

### 3.4 Captions / karaoke

- Existing: `karaoke-captions.mjs`, `caption-timing.mjs` (word-timed), `build-cues.py` (energy-aligned) — keep.
- Upgrade path: faster-whisper word timestamps → ASS `\k` karaoke tags burned with `libass` (ffmpeg `subtitles` filter). `SmartSub` (6,302★ MIT) is a packaged reference if we want a GUI pass, not required.
- Style law (from the shorts ledger): two lines max, word-highlight sweep, positioned above TikTok/Reels UI chrome (lower third safe), color from brand bible, never the stock-yellow-CapCut default (inauthenticity signal).

### 3.5 QA / QC — extend `qa_gate.py` (free, code-only)

1. **`loop_diff`** — first/last frame pixel delta (port from `qa-short.py`).
2. **`hook_motion`** — §2.5; fail films with flat first 3 s.
3. **`interrupts`** — motion-derivative timeline must show ≥1 change per 2.5 s.
4. **`safezone`** — render 360×640 downscale, assert captions/faces inside platform-safe rect (already half-done in `_audit/`).
5. **VMAF** against the master whenever an upscaler touches the chain (`ffmpeg -lavfi libvmaf`).
6. **Two-pass loudnorm** summary (`loudnorm=…:print_format=summary`) archived per release into the ledger JSON.
7. **EBU R128** `ebur128` true-peak cross-check.
8. For generated clips: **VBench-lite** ([Vchitect/VBench](https://github.com/Vchitect/VBench), 1,869★ Apache-2.0, CVPR 2024 Highlight) — score subject consistency / motion smoothness / temporal flickering / aesthetic / background consistency on the candidate clip; keep only above thresholds we commit in the ledger (suggested: subj-consistency ≥95, motion smoothness ≥96.5, temporal flicker ≥98.5 on the I2V β tab).
9. **AgenticVBench** ([PhiloLabs/agentic-vbench](https://github.com/PhiloLabs/agentic-vbench), ~116★, updated 2026-12-09, 53 Pro tasks: "Can AI agents deliver real post-production jobs in professional apps?") — **watch, don't adopt**; it's how we should later measure whether *our* agent pipeline ships post-production jobs end-to-end. Not a production gate today.

### 3.6 Agent skills — the ecosystem you asked about (verified 2026-12-09)

Open standard: **agentskills.io** (Anthropic, late-2025); supported by Claude Code, Codex CLI, Cursor, Copilot, Gemini CLI, ~75 tools. The distribution pattern this repo already uses (`skills-lock.json` pin + commit+hash) is the *correct* one. Live star counts today:

| Repo | ★ (2026-12-09) | Note |
|---|---|---|
| [mattpocock/skills](https://github.com/mattpocock/skills) | 343,466 · MIT | "Skills for Real Engineers" — mostly TypeScript/general craft; opinionated |
| [obra/superpowers](https://github.com/obra/superpowers) | 335,333 · MIT | Agentic skills **framework + software-dev methodology**; process discipline for agents |
| [affaan-m/ECC](https://github.com/affaan-m/ECC) | ~320,000 · MIT | Agent-harness performance/instincts/memory — heavy, dev-process oriented |
| [anthropics/skills](https://github.com/anthropics/skills) | 206,230 · no repo license field (examples Apache-2.0) | Official examples + document skills (docx/xlsx/pptx/pdf) — not video, not needed |
| [ComposioHQ/awesome-claude-skills](https://github.com/ComposioHQ/awesome-claude-skills) | 81,315 · directory | Curated list; browse Don't install blind |
| [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | 35,720 | Vercel official: react/next/RN + Vercel deploy — useful only for the episode landing page |
| **[skills.sh](https://skills.sh)** (Vercel registry) | CLI MIT; ~1.37M installs tracked | Per-skill audits by Gen Agent Trust Hub / Socket / Snyk — **"cannot guarantee"** any skill; read SKILL.md before installing; prefer pinned commits |
| agentskill.sh / skillsmp.com / skillhub.club | 25k+ / graded lists | Directories; useful for discovery, not for trust |
| [latestaiagents/agent-skills](https://github.com/latestaiagents/agent-skills) | 109 skills / 17 suites | Contains a **video suite** — inspect before trusting; install only named skills |
| [kaomei/stickman-video-director](https://github.com/kaomei/stickman-video-director) | 10,827 · **MIT · active (pushed 2026-12-09)** | Already installed for this repo; ⚠️ 567 MB local copy, gitignored, restored via lockfile — **do not delete** or 48-law shorts workflow breaks |

**Honest skill policy for Monarch (recommendation):**
1. Keep **exactly one** production skill (stickman-video-director) until a gap is proven.
2. If you want process discipline for long build chains, evaluate `obra/superpowers` (read its SKILL.md first — it's opinionated and long).
3. For the Vercel episode page only: `vercel-labs/agent-skills`.
4. **Do not** install "video editor"/"viral shorts"/"faceless monetization" skills — they are template-farm blueprints and trip the inauthentic-content line (§2.4).
5. Every install: read the SKILL.md, pin the commit, one at a time, and keep the count ≤ 3.

### 3.7 Render farm / CI — only if you green-light full 3D

- [Brunotet/blender-render](https://github.com/Brunotet/blender-render): headless `bpy` + Cycles CPU on GitHub Actions, 20-way shard, ~25 s/frame @ 720p (2 cores), ~13 s @ 540p; **public repo = unlimited free minutes; private = 2,000 min/mo.**
- [lizardpeter/blender-render](https://github.com/lizardpeter/blender-render): 256-way sharding, Blender 5.3.0, OIDN denoise, 14-day artifacts, **workflow_dispatch only** (never on-push), Six-hour job limit.
- [blender-headless-mcp](https://glama.ai/mcp/servers/ysrg2003/blender-headless-mcp): Blender-as-MCP-tool pattern; has **photo→2.5D parallax with camera-envelope safety + probe-render self-checks** — conceptually the right pattern for "The Photograph comes alive" at still-cheap cost; EEVEE dead headless as we know; Cycles CPU only.
- Our 2D shorts pipeline (node-canvas) is *cheaper* to CI than Blender; a public-repo `workflow_dispatch` build could render the Law short in a matrix in ~10–20 min. Still gated on M7/CI approval; keep MP4s as artifacts, never committed.

### 3.8 Distribution plumbing (needs your OK, per standing rule)

- **YouTube Data API** (free): upload + captions + thumbnail. Trigger: manual dispatch.
- **TikTok Content Posting API**: requires app audit; skip until approved.
- **WordPress** (connected): press-kit/episode pages. **Gmail**: delivery receipts to you only, never to strangers without OK. **Drive/Dropbox**: masters (v5 already on Drive; loop delivered). **Supabase**: `renders`/`uploads` tables (QA registry + KPI ledger). **Notion/Linear**: series bible + per-law issues. **Vercel**: episode landing pages (static, free). **buffer/metrics**: optional later.
- **Never** auto-post publicly without your explicit word. Hooks can be A/B/C'd as separate unlisted uploads instead.

---

## 4. The tiered upgrade plan (nothing happens until you pick)

### P0 — free, code+docs only (recommended bundle; ~1–2 h)

1. `qa_gate.py` v2: `loop_diff` + `hook_motion` + `interrupts` + `safezone` + JSON report per render (feeds Supabase later).
2. Hook A/B/C variants for The Photograph (the Ladder-A item still pending).
3. faster-whisper word-timing for Law1 karaoke captions; re-time `cues.json`; keep envelope re-timing as fallback.
4. One-command Law-template ledger: parameterize `script.json` so Laws 2..48 are data, not code (boss/kid plate variants slot in).
5. Commit policy: **stop committing MP4s ≥ 25 MB** to git (v14out is already 40 MB; repo is getting heavy) — use Drive + git LFS decision at next gate.

### P1 — pennies (~$1–7 one-time)

6. **Hero-shot experiment ($2 cap, pre-committed):** Wan 2.2 TI2V-5B via ComfyUI on Vast/RunPod *or* Kaggle T4 free; 1 clip: The Photograph photograph ECU — steam curls, dawn shaft drifts, dust motes; VBench-lite + your eyeball decide. A/B against the code render.
7. **ElevenLabs Starter $6 one month:** clone *your* Urdu/Urdnglish voice (or pick a neutral Urdu narrator); re-voice **one** Law; A/B retention vs the synthesized bed. This is the single biggest "podcast-grade" lever for the shorts format.
8. GitHub Actions CI for the 2D shorts render (public workflow, dispatch-only), or hold private and stay local.

### P2 — only with explicit green light (each gets its own quote first)

9. M6 mocap experiment (existing Ultra doc §3.6).
10. M7 studio wiring (Linear/Notion/Supabase/Gmail receipts; n8n self-host only if you prefer it over scripts).
11. Full 3D film on the CPU render farm (quote on request — the 10 s pilot cost ≈ 82 CPU-min @ 480p; 30 s @1080p amortized over 20 runners ≈ hours wall-clock, free minutes permitting; quality beyond the pilot is **not guaranteed** — that's what the pilot is for).
12. Agent-skills installs from §3.6 shortlist (≤3, each reviewed first).

### Explicitly out of scope (bookmark)

- MoneyPrinterTurbo-style one-click mass generation; auto-upload of anything; Remotion rewrite; Spine; Tencent-license models; MusicGen in anything monetized; template-per-law films that fail YouTube's inauthentic-content test; burning out the stickman identity with photoreal AI humans.

---

## 5. Risk register (new entries this round)

| Risk | Prob. | Impact | Mitigation |
|---|---|---|---|
| Gen shots break the code-drawn identity ("didn't they just use AI slop?") | Medium | High | Gen **only** for light/steam/cloth/atmosphere; faces/bodies/props stay code; side-by-side A/B must still read as one film; disclose honestly in description |
| VBench gaming a bad seed into production | Low | Medium | VBench-lite is a *reject* filter, never an *approve* filter; human picks from k=3–4 seeds |
| Wan 2.2 license drift / future gate | Low | Medium | Pin weights + commit the model card + license file in-repo; Wan 2.2 stays Apache-2.0 as of today; re-check at each law batch |
| LTX weights ≠ code license confusion | Medium | Low | Wan 2.2 first; LTX only if Wan fails, license file committed |
| Skill supply-chain (malicious SKILL.md) | Low | High | Read before install; pin commit+hash; ≤3 skills; prefer Vercel/Gen-audited flags; never `--all` |
| GPU minutes creep beyond $2 experiment budget | Medium | Low | Hard pre-commit budget; stop at 3 hr wall-clock or $2, whichever first |
| Algorithm benchmark staleness | Medium | Medium | Re-verify §2 sources quarterly; treat thresholds as planning tools, not law |
| Repo bloat from committed MP4s | High | Medium | §4/P0 item 5; Drive is the master store; git is source |
| Workspace rollback recurs (as it did this session) | Certain | Medium | All source committed+pushed; this restore is documented; stash backup retained; nothing irreplaceable in `/tmp` or `out/` |

---

## 6. Benchmark dashboard — the "results" you asked for

**Per-video KPI row** (YouTube Studio → Shorts → "Viewed vs Swiped Away" / APV; TikTok analytics):

`video | law | duration | hook A/B | Viewed-vs-Swiped% | APV% | EngagedViews | Shares/1k | Saves/1k | Rewatches% | SubΔ | notes`

**Targets (2026):** Swipe-away <25% (YT) · APV >70% (YT) · Completion >70% (TikTok seed) · Shares > likes · 7–15 s for cold-start TT experiments · 22–45 s for the Law series.

**Pipeline gates (automated, every render):** duration within target band ±0.5 s · fps exact · resolution exact · 0 black frames outside windows · 0 freeze events (motion floor, not absolute stills) · hook_motion ≥ body-median × k · ≤1 hold >2.5 s without interrupt · −14 ± 0.5 LUFS · TP ≤ −1 dBTP · captions inside safe zone · loop_diff ≤ ε (when looping) · 0 NaN/black SDF frames.

**Gen-content gates (only when P1/P2 runs):** VBench-lite subj ≥95 / motion-smooth ≥96.5 / flicker ≥98.5; k≥3 seeds per shot; human pick; license file committed.

---

## 7. Decisions I need from you (nothing proceeds without these)

1. **P0 bundle — yes/no?** (free; ~1–2 h; `qa_gate.py` v2 + hook variants + faster-whisper karaoke + Law-template ledger + commit-MP4 policy)
2. **Hero-shot experiment — $0 (Kaggle/Colab free, slower, manual) or ≤$2 rented 4090?** Which shot first: The Photograph ECU push, or a Law-1 boss close-up?
3. **ElevenLabs Starter $6 for one month** (Urdu narration test on Law 1) — yes/no? (This also finally settles the "$5/clip vs CC0" question with data.)
4. **Agent skills:** install anything from §3.6, or hold at the current single skill?
5. **CI render (GitHub Actions)** — build it public (free minutes, artifacts public) or keep renders local?
6. **Full 3D film** — only after (a) pilot look-approval and (b) a written cost quote; still not "now".
7. **Repo diet:** agree to stop committing ≥25 MB MP4s to git (Drive as master), effective next milestone?

---

## 8. Anti-goals (say no to these)

No one-click "AI shorts factory." No mass-produced law clones. No unreviewed skills. No auto-posting. No Tencent-community models. No MusicGen in monetized cuts. No photoreal AI humans near the stickman frame. No Remotion rewrite. No shipping a film on vibes — every render carries its gate log; every upload carries its KPI row.

---

## 9. Sources (all fetched/verified 2026-12-09)

**GitHub REST (stars @2026-12-09, license as reported by the API):**
mattpocock/skills 343,466 MIT · obra/superpowers 335,333 MIT · affaan-m/ECC ~320,000 MIT · anthropics/skills 206,230 (no license field) · ComposioHQ/awesome-claude-skills 81,315 · vercel-labs/agent-skills 35,720 · kaomei/stickman-video-director 10,827 MIT (active) · harry0703/MoneyPrinterTurbo 148,529 MIT · Comfy-Org/ComfyUI 150,644 GPL-3.0 · Wan-Video/Wan2.2 19,455 Apache-2.0 · Lightricks/LTX-Video 11,646 Apache-2.0 · Lightricks/LTX-2 10,579 Apache-2.0 (code; weights = LTX Community) · Tencent-Hunyuan/HunyuanVideo 12,885 Tencent-Community · Tencent-Hunyuan/HunyuanVideo-1.5 4,632 · hpcaitech/Open-Sora 29,983 Apache-2.0 · SYSTRAN/faster-whisper 27,374 MIT · resemble-ai/chatterbox 28,610 MIT (retired Aug-2026) · hexgrad/kokoro 10,703 Apache-2.0 · xinntao/Real-ESRGAN 38,065 BSD-3 · hzwer/ECCV2022-RIFE 5,769 MIT · DepthAnything/Depth-Anything-V2 9,295 Apache-2.0 · Vchitect/VBench 1,869 Apache-2.0 · dayuwang401/VidRouteBench 297 Apache-2.0 (arXiv:2611.28099) · PhiloLabs/agentic-vbench ~116 (53 Pro tasks, 2026-12-09) · ATH-MaaS/Pixelle-Video 30,820 Apache-2.0 · Stability-AI/stable-audio-tools 3,926 MIT · buxuku/SmartSub 6,302 MIT · abuse-aikorea/voice-pro 13,521 GPL-3.0 (rejected) · Brunotet/blender-render · lizardpeter/blender-render · ysrg2003 blender-headless-mcp · latestaiagents/agent-skills (109 skills incl. video suite).

**Web (2026):** [YouTube Shorts 2026 — katto](https://katto.tech/blog/youtube-shorts-algorithm-2026-how-to-get-your-clips-seen) · [Shorts view update/APV — Gyre](https://gyre.pro/blog/youtube-shorts-view-count-update-impact-strategy-what-to-do-next) · [Shorts algorithm mechanics — Fastlane](https://www.fastlane.ai/blog/youtube-shorts-algorithm-2026) · [Shorts benchmarks — Fliki](https://fliki.ai/blog/youtube-shorts-algorithm-explained) · [Retention/swipe benchmarks — Humble&Brag](https://humbleandbrag.com/blog/youtube-shorts-benchmarks) · [TikTok follower-first 2026 — SocialScale Hub](https://www.socialscalehub.com/academy/tiktok-follower-first-algorithm-2026) · [TikTok FYP/completion ~70% — Likes.io](https://likes.io/blog/tiktok-algorithm-2026) · [TikTok weights — DMA](https://www.digitalmarketingagency.sg/blog/tiktok-algorithm) · [TikTok explainer — SocialPilot](https://www.socialpilot.co/blog/tiktok-algorithm) · [TikTok changed 2026 — audience.my](https://audience.my/tiktok/tiktok-algorithm-changed/) · [YouTube inauthentic content — Help 1311392](https://support.google.com/youtube/answer/1311392?hl=en) · [AI disclosure — Help 14328491](https://support.google.com/youtube/answer/14328491?hl=en) · [Policy analysis — DEV](https://dev.to/medevsmaker/what-youtubes-inauthentic-content-policy-means-for-faceless-ai) · [faceless AI & YPP — havincy](https://havincy.com/blog/youtube-inauthentic-content-policy-faceless-ai) · [Wan/Hunyuan/LTX licenses & VRAM — Cascade Hub](https://thecascadehub.com/open-source-ai-video-models-wan-hunyuan-ltx-compared/) · [Open-source video models 2026 — Thunder Compute](https://www.thundercompute.com/blog/best-open-source-ai-video-generation-models) · [Local video models by VRAM — Intelligibberish](https://intelligibberish.com/articles/best-local-video-generation-models-by-vram/) · [Open video models & licenses — Quanta Cloud](https://quantacloud.net/guides/open-source-video-generation-models) · [HunyuanVideo license — Metavert](https://metavert.io/hunyuanvideo) · [VBench leaderboard — Awesome Agents](https://awesomeagents.ai/leaderboards/video-generation-benchmarks-leaderboard/) · [VBench I2V β SOTA2](https://www.sota2.com/research/sota/image-to-video-generation-on-vbench-i2v-beta-test) · [VBench consistency SOTA2](https://www.sota2.com/research/sota/video-generation-on-vbench-consistency-quality-and-aggregated-scores) · [Agent skills guide — codeagentsalpha](https://codeagentsalpha.substack.com/p/claude-agent-skills-complete-getting) · [Agent skills overview — inference.sh](https://inference.sh/blog/skills/agent-skills-overview) · [Agent skills marketplaces compared — agentskillsmarketplace.dev](https://agentskillsmarketplace.dev/) · [skills.sh](https://skills.sh) · [Vercel — Introducing skills](https://vercel.com/changelog/introducing-skills-the-open-agent-skills-ecosystem) · [Blender render farm (Actions) — Brunotet](https://github.com/Brunotet/blender-render) · [lizardpeter/blender-render](https://github.com/lizardpeter/blender-render) · [Blender headless MCP — Glama](https://glama.ai/mcp/servers/ysrg2003/blender-headless-mcp) · [VidRouteBench — dayuwang401](https://github.com/dayuwang401/VidRouteBench) · [AgenticVBench Pro — PhiloLabs](https://github.com/PhiloLabs/agentic-vbench) · [VidRouteBench arXiv:2611.28099](https://arxiv.org/abs/2611.28099)

**Prior docs (unchanged, still governing):** `MONARCH_ULTRA_RESEARCH.md` · `NEXT_LEVEL_PLAN.md` · `MONARCH_GODMODE_FORENSIC_2026-12.md` · `STICKMAN_SKILL.md` · `AUDIT_2026-12-06.md`

---

**Bottom line:** We don't need a new engine, a new agent, or a new platform. We need (1) hook-first scripting measured against 2026 retention benchmarks, (2) qa_gate v2 enforcing it, (3) one cheap Wan 2.2 hero-shot pass where code can't sell light, (4) a human Urdu voice, (5) distribution plumbing only after your yes. Everything else waits.
