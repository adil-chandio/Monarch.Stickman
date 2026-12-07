# MONARCH — ULTRA RESEARCH & UPGRADE MAP
**2026-12-07 · Branch `arena/e75f8efa-monarch-stickman` · Status: research only — NO video render until M1 is approved and its gate clears.**

Every claim below was verified this session against live GitHub (REST API star counts / licenses) and live web sources. Sources are linked inline. Where something is opinion or estimate it is labelled as such.

---

## 0. Honest framing first

"Ultra god-mode invincible level" is not a tool you download. It is a **closed loop**: a story worth telling → characters that read as alive → a pipeline that can't silently ship a broken frame → distribution that puts it in front of humans. Tools only multiply what is already there. For Monarch specifically, the multiplier stack, in priority order:

1. **Motion quality of the code character** (the 12 principles as code) — biggest headroom, zero licensing cost.
2. **Movement reference from reality** (phone-camera motion capture, retargeted onto our rig) — the single biggest "how did they do that?" upgrade.
3. **An autonomous QA + delivery gate** (ffmpeg filters + LUFS + human sign-off) — makes the studio self-checking.
4. **A differentiated identity** (code-drawn, code-scored, no stock assets) — exactly what YouTube's 2025 "inauthentic content" policy does *not* punish.
5. **Automation of everything except taste** (Linear/Notion/Supabase/Gmail/Drive/WordPress) — the "autonomous studio" the connected apps enable.

What this document deliberately does **not** recommend: scraping Instagram/TikTok (login walls, ToS), template-AI-slop pipelines, or replacing the working SDF-canvas renderer with a rewrite. Details and risks in §6.

---

## 1. VERIFIED TOOLING LANDSCAPE (stars & licenses checked 2026-12-07)

### 1.1 Programmatic-video frameworks (render automation, not art)

| Project | ⭐ / License | What it is | Verdict for Monarch |
|---|---|---|---|
| [remotion-dev/remotion](https://github.com/remotion-dev/remotion) | 78,187 · custom (free ≤3 people / non-profit; Automators $0.01/render, $100/mo min; Creators $25/seat) | React/TS programmatic video; Remotion Lambda distributes renders across 200 AWS functions; first-class "agent skills" for coding agents; `renderMediaOnLambda` confirmed in docs | **Do not adopt yet.** Our canvas film works. Candidate for the *episode/master/packaging* layer at M5–M6, or if we ever need data-driven series templates. If the user's org ever has ≥4 people, budget $100/mo or stay on our free stack. License checked: free for individuals & ≤3-person orgs, incl. commercial |
| [motion-canvas/motion-canvas](https://github.com/motion-canvas/motion-canvas) | 20,086 · MIT | TS generator-based animation + editor | Core is **dormant** (last release 3.17.2, Dec 2024). Skip core; see forks |
| [midrender/revideo](https://github.com/midrender/revideo) | 4,267 · MIT | Motion-Canvas fork: **headless CLI rendering + Cloud Run + parallel render + React player**; 0.11.0 Jul 2026; telemetry on by default (can disable) | Best MIT "Remotion-like" engine. Only relevant if we outgrow our renderer. Keep as benchmark |
| [cth9191/animate](https://github.com/cth9191/animate) | 2,839 · MIT | Claude-Code skill for **single-file canvas procedural animation in any style**: story grammar (hook→payoff window), style plug-ins (ink/sketchbook/riso/crosshatch…), **review CLI that judges the story arc on the audio score alone**, beat-mapped music, word-timed voice-overs, **−14 LUFS export**, deterministic framehash QA | **The closest existing analogue to our pipeline.** We will not copy it, but we WILL copy three ideas: (a) a `review` gate CLI (see §3.3), (b) story-arc scoring on the audio, (c) a style kit contract. Worth one `gh repo clone` to study for M3/M4 |
| [nexu-io/html-video](https://github.com/nexu-io/html-video) | 4,994 · Apache-2.0 | "Programmatic video for coding agents": HTML/CSS/data → real MP4 via Playwright/Chromium + ffmpeg; 21 templates; AI soundtrack; no per-render fees | Not needed (we have no HTML layer), but its **"agents render → verify → publish" contract** is a good architectural reference for §5 |
| [dmtrKovalenko/fframes](https://github.com/dmtrKovalenko/fframes) | 6,248 · MIT | Fast programmatic video rendering framework | Overlap with Remotion; no reason to prefer |
| [ybouane/VideoFlow](https://github.com/ybouane/VideoFlow) | 174 · Apache-2.0 | Fluent TS video definition → JSON → MP4 | Too young; watch, don't adopt |
| [pixi.js/pixijs](https://github.com/pixijs/pixijs) | 49,051 · MIT | WebGL 2D renderer — fastest path if we ever want 60 fps live preview / browser playback of the rig | Not required for file output; keep off the critical path |
| [greensock/GSAP](https://github.com/greensock/GSAP) | 31,969 · "Standard License" — **100% free incl. commercial since v3.13 (30 Apr 2025)**, AI-generated code explicitly allowed | Timeline/easing engine, SplitText/MorphSVG etc. now free | Useful for a future **web player** of Monarch shorts on the Vercel episode page (timeline scrubbing). Not for the MP4 itself |
| [airbnb/lottie-web](https://github.com/airbnb/lottie-web) | 32,844 · MIT | Plays AE-exported vector animations | Wrong workflow (we have no After Effects). Skip |
| Rive | runtimes MIT, editor subscription (free tier has splash screen) | Interactive state-machine animation | Wrong workflow (interactivity, not film). Skip |
| Spine (Esoteric) | paid editor; runtimes restricted, not OSI | Industry-standard 2D skeletal tool | **Hard skip**: legal complexity + our SDF-union renderer already gives seam-free unions. Settled in `NEXT_LEVEL_PLAN.md` §2 |

**Bottom line §1.1:** keep our SDF canvas renderer (it is ours, deterministic, and free). Steal ideas from `animate`, not its codebase. Remotion = optional packaging layer later, not now.

### 1.2 Motion capture from a phone (the human-motion upgrade)

| Project / tool | ⭐ / License | What it does | Verdict |
|---|---|---|---|
| [google-ai-edge/mediapipe](https://github.com/google-ai-edge/mediapipe) | 38,058 · Apache-2.0 | Pose (33 landmarks), Hands (21), Face Mesh (468 + blendshapes). On-device, WASM/Python/iOS/Android | **The engine.** Apache-2.0 = free for anything we ship |
| [salim4dev/AI-Motion-Capture](https://github.com/salim4dev/AI-Motion-Capture) (repo README) | — | Video → MediaPipe Pose (world landmarks) → JSON → retarget by **bone direction** (limb length preserved, rotations only) | Retarget algorithm to copy — for 2D we simplify further: project to screen plane, solve 2-bone IK angles |
| [AmyangXYZ/MiKaPo](https://github.com/AmyangXYZ/reze-mipo) | — (research-grade) | Quaternion solver: rest-pose reference from bind pose, **One-Euro temporal filter** (jerk-bounded), hand-trust gating (1 s continuous track before engagement), anatomical clamps, foot-plant solve | Steal the **One-Euro filter + trust gating**; ignore the MMD/3D parts |
| [Yann0416/Media2Motion](https://github.com/Yann0416/Media2Motion) | — | Fully local browser: world landmarks → three.js rig; warns normalized z is garbage, use world landmarks | Confirms the world-landmarks rule for 3D; for 2D side view, relative elbow/knee angles suffice |
| [JosephMorris7/CHARM](https://github.com/JosephMorris7/CHARM) | — | MediaPipe→Mixamo direction retarget, live mirror mode | Same family; validates feasibility |

**Monarch-specific plan (after M1 gate, as an experiment, not a rewrite):** user films a 20–30 s reference take of himself acting "Monarch" (seated by the table, photo, sip). We extract Pose JSON per frame (`mediapipe` Python on the sandbox, video file in, JSON out), solve per-segment **screen-plane joint angles**, and drive our existing two-bone IK rig with retargeted angles + One-Euro smoothing. 2D/side-profile needs no depth model — monocular depth errors simply don't apply. Honest limits: no weight shift onto unseen limbs, hands need 21-landmark pass (MediaPipe Hands), feet-slide needs foot-lock heuristic. Expected payoff: the *sip* and *photo-hold* beats go from "coded keyframes" to "a real human performance" — the uncanny-valley-killer.

### 1.3 Face & lip sync for the dialogue era (future episodes)

| Tool | ⭐ / License | Verdict |
|---|---|---|
| [DanielSWolf/rhubarb-lip-sync](https://github.com/DanielSWolf/rhubarb-lip-sync) | 2,852 · MIT (output cues belong to you) | **Adopt when a Monarch episode has VO.** PocketSphinx = English only; `phonetic` recognizer handles any language (incl. Urdu) at lower precision; `--dialogFile` boosts accuracy. Emits timed mouth shapes (A–F, G/H/X) — maps 1:1 onto code-drawn mouth shapes. v1.14.0 (2025-04) |
| [bytedance/LatentSync](https://github.com/bytedance/LatentSync) | 6,379 · Apache-2.0 | Diffusion lip sync for **video faces**. Not our pipeline (no raster faces). Note only |
| Rudrabha/Wav2Lip | 13,306 · **no license field** | Research-only. **Do not use in delivered work** |

### 1.4 Sound & score

- Our synthesized numpy score is **license-clean by construction** (no samples, no models). Keep it.
- [facebookresearch/audiocraft MusicGen](https://github.com/facebookresearch/audiocraft): code MIT but **weights CC-BY-NC 4.0 → monetized YouTube use is not allowed** ([TopUseAI](https://www.topuseai.com/blog/free-ai-music-commercial-rights), [Sonilo](https://sonilo.com/blog/guides/audiocraft-musicgen-commercial-rights)). Avoid for anything that earns money. ACE-Step (MIT weights, ≤6–16 GB VRAM) exists but is a distraction — our motif *is* the brand.
- Standards from the earlier sound research stand: layer order **room tone → ambience → foley → motif → score**, motif = diegetic fridge-hum pitched up (our 110/164.81/220 Hz triad + 4.5 Hz tremolo), **−14 LUFS integrated / −1.0 dBTP** delivery target, ambience/score **duck −2/−3 dB under** bells/VO (this was in the v3 render: motif ducks before the bell).
- Speech intelligibility on phone speakers: mid-band boost plan already in plan §1.9 (add ≈+2 dB @164 Hz, +1.5 dB @220 Hz for the social master) — **M4 task, not yet applied**.
- Two-pass verification: `ffmpeg -af loudnorm=I=-14:TP=-1.0:print_format=summary` (measure) → `loudnorm=…:linear=true` (apply). We have not run this yet — v3 is peak-normalized only.

### 1.5 The 12 principles, as engineering requirements (not philosophy)

Sources: [Wikipedia — Twelve basic principles](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation), [Vectree — Follow through & overlap](https://vectree.io/c/follow-through-and-overlapping-action) (successive breaking of joints; Milt Kahl: *limbs are chains — impulse travels shoulder→elbow→wrist→finger with each joint starting a few frames later*), [Pluralsight](https://www.pluralsight.com/resources/blog/software-development/understanding-12-principles-animation) (moving holds, avoid twinning), [Short Films Central](https://www.shortfilmcentral.com/what-are-the-12-principles-of-animation/).

Concrete code changes they mandate, beyond what we already have (`pose.squash`, EXPR blends, IK arcs, on-twos):

| Principle | Code-level requirement for our rig | Where |
|---|---|---|
| Squash & stretch | **Volume conservation**: on any axis scale, counter-scale the other; apply to torso squash, chest, and the cup's liquid line | M1 |
| Anticipation | Every primary action gets a 3–6 frame counter-motion *before* it (inhale before sip; photo pull-back before look-up) | M3 |
| Staging / read silhouettes | Pose tests: 90 % of the story readable in silhouette alone; keep table/photo/hand triangle composition | M2/sign-off |
| Follow-through & overlap | **Stagger every appendage by 2–4 frames behind the torso** (cup hand lags shoulder by ~0.1 s; hair/scarf lag by 0.15–0.25 s). This is the #1 thing separating "coded" from "animated" | M1/M3 |
| Arcs | IK end-effectors constrained to arcs; verify elbow path is never linear between keys | M1 (done in v4_sip) / M3 |
| Slow in/out | smoothstep already used for dolly; extend to *all* channels — no linear interpolation anywhere in timeline | M3 audit |
| Timing on twos | Already rendering 30 fps with on-twos holds planned (M3); verify no accidental 24/30 mixing | M3 |
| Secondary action | **Add one secondary system**: hair strand + coat hem via verlet springs, driven by shoulder acceleration. Code-only, ~150 lines | M2/M3 |
| Moving hold | Breathing (12–16/min) + blink every 3–7 s ± jitter | M3 |
| Appeal / solid drawing | Eyes spacing = 1 eye-width (already planned §1.6); no twinning (we never mirror hands) | M1 |

### 1.6 Vertical-cinema craft (9:16)

From the earlier vertical-production research (DFI Rentals; SuperDirector; WaveSpeed), which still holds:

- **9:16 is depth, not a rotated 16:9.** Layer at 1.0 / 0.88 / 0.75 parallax (planned M2) sells it.
- MCU is the resting state; CU for emotion; **ECU for the hook** (our photo macro) — we have this.
- **Eyes on the upper-third line** (≈y 660/1920 in our grade, inside the TikTok/Shorts UI safe zone); caption/UI exclusion zones respected.
- First frame must be motion or a face (ours: macro photo + hand entering — acceptable, verify on M5 phone check); final shot holds ≥3 s on the emotional product (photo/face) — we hold 29→30 s + fade; plan says hold longer with a silent beat; candidate M3 tweak.
- Cut pace 4–8 s per shot; one action per shot; vertical *reveals* beat vertical pans.
- Reference shorts that win with this exact grammar (silent, wordless, emotion-first): *Kitbull* (100M+ views, Pixar SparkShorts, hand-drawn 2D), *Hair Love* (Oscar 2021), *Paperman* (Oscar 2013, 2D/3D hybrid), *Father and Daughter* (Oscar 2001), *The Man Who Planted Trees* (Oscar 1988), Don Hertzfeldt's *World of Tomorrow*; at festival scale, *NUNO* (sketchy solo-made 2D, sound-design-led, IndieLisboa selection) shows the sound-first path. Sources: [Wikipedia — Kitbull](https://en.wikipedia.org/wiki/Kitbull), [Shortfilmtoday 20 Best Animated Short Films](https://www.shortfilmtoday.com/20-best-animated-short-films/1460/), [r/Filmmakers — NUNO](https://www.reddit.com/r/Filmmakers/comments/1lrhubm/a_tense_moment_from_nuno_a_handdrawn_2d_animated/).
- **Animated faces read stronger than live faces for sadness/fear** (no competing micro-signals; FACS-exaggeration): [NeuroLaunch — Animated Affect](https://neurolaunch.com/animated-affect/). Implication: invest in the brow/lid/mouth FACS set (inner-brow raise for grief = our "sadness AU1+AU4"), not in realism.

### 1.7 The "autonomous studio" — connected apps, concretely

The user enabled: **Dropbox, Figma, Gmail, Google Drive, Linear, Notion, Supabase, Vercel, WordPress.** Here is the *honest* wiring that makes Monarch an autonomous production, mapped 1:1 to what those apps do well (I have not touched any of them — proposal only):

| App | Role in Monarch Studio | Concrete artifact |
|---|---|---|
| **Linear** | Production board: epics M1–M5, one issue per shot; labels `gate:m1-blocker` etc. | "The Photograph v4 — M1 Character v3" project; status from commits |
| **Notion** | Series bible: character sheets, colour script, shot table, LUFS log, bug log | "Monarch — Show Bible" DB; mirrors `NEXT_LEVEL_PLAN.md` |
| **Supabase** | Render/QA registry (SQL): `renders(id, commit, sha, lufs, true_peak, black_frames, freeze_events, phone_check_ok)` — the studio's black box | One table; queried by the review gate |
| **Google Drive** | Masters + public link (already used); organize into `/Monarch/masters/`, `/Monarch/qa/` | v3 already there; v4 on delivery |
| **Dropbox** | Cold backup of `out/` + source tarball per release | Redundancy |
| **Gmail** | Delivery receipts: send-to links to user/testers after each gate | Needs explicit user go before any email leaves |
| **Vercel** | Episode landing page for each film (player, stills, credits, "made 100% from code" manifesto) | Static page per release |
| **WordPress** | Blog/press kit ("How a stickman was drawn from math") — distribution shot in the arm | Posts are user's voice; we draft only on request |
| **Figma** | Storyboard frames + phone-legibility mocks before renders (we already QA at 720×1600 in `_audit/`) | Optional; canvas mock is cheaper |
| GitHub (this repo) | CI: render on tag, run auto-QA, attach LUFS report to release | `.github/workflows/render.yml` — gated behind M5 approval |

**Automation the user should NOT expect from me without a go-ahead:** auto-posting to YouTube/TikTok/IG. There is no safe default for public posting; the two reference pipelines that "auto-publish" always keep a **human approve button** ([Shorts Factory case](https://anirudhvasudevan.com/blog/youtube-shorts-factory-automated-pipeline/), [Instavar 136-render postmortem](https://instavar.com/research/production-systems/build-ai-youtube-shorts-pipeline-2026)). YouTube's July 2025 **"inauthentic content" policy** explicitly punishes template-mass-produced AI video; a hand-coded, code-scored, single-authored film is the opposite of that — and that identity must be *visible* (description line, press kit) on every upload.

### 1.8 Sound-design craft, restated as a checklist

Already validated by the v3 build; keep: room tone bed (apartment) + 48 Hz fridge hum; distant city + wind; floorboard steps on the *near* side; cloth; two ceramic clinks; paper slide at the photo beats; motif from the hum; dawn bell (inharmonic G4 partials) at 27.1 s; pad C–E–G. **M4 adds:** two-pass loudnorm to −14 LUFS / −1 dBTP; true-peak limiter check; phone-speaker listening pass; motif mid boost for the social master; ambience/score duck audit under bell; −2/−3 dB duck audit under any future VO.

---

## 2. THE ULTRA-MONARCH OPERATING SYSTEM (proposed, not yet built)

```
story (shot table) ──► rig/scene code ──► stress-pose gates ──► render 30 fps
        ▲                                                            │
        │                                                            ▼
   human taste ◄── human phone check ◄── auto-QA gate ◄── ffmpeg analysis
        │       (YouTube/TikTok)        (ffprobe, blackdetect/       │
        │                                freezedetect, LUFS two-pass, │
        │                                12-pose sliver hash)         ▼
        └──────────────────────────── Drive masters → Notion/Linear/Supabase sync → Gmail receipt (opt-in)
```

- **The human taste gate never gets automated.** Everything before and after it can be.
- **Auto-QA gate** (new, cheap, high-value — build at M4/M5):
  - `ffprobe`: duration, fps, resolution, audio stream presence, `-14 ± 0.5 LUFS`.
  - FFmpeg filters: `blackdetect` (unintended black frames), `freezedetect` (stuck frames), `signalstats` (luminance/sat sanity).
  - Sliver hash: 12 stress-pose stills re-rendered at release; pixel-diff vs approved baseline; fail on delta > threshold.
  - Phone pass: 720×1600 letterboxed render auto-checked for face-in-safe-zone.
- **Render budget:** current 1080×1920@30fps software render ≈ 2 min. CI on GitHub-hosted runners is feasible but paid minutes; keep local renders as the norm, CI for gates only (or self-hosted runner later).

---

## 3. WHAT CHANGES IN THE PLAN (deltas to NEXT_LEVEL_PLAN.md)

1. **M1 (Character v3)** — unchanged scope; plus squash/stretch volume-conservation law (§1.5) and explicit 2–4 frame appendage stagger in sip/photo beats.
2. **M2 (Set v2)** — unchanged; add *one* verlet spring system (hair + coat hem) as the code-only secondary-action showcase.
3. **M3 (Animation/Camera)** — add One-Euro filter for any mocap-derived take (§1.2); extend smoothstep audit to every channel (no linear); hold final frame ≥3 s with silent beat (already have 29–30 s fade; extend to 28.5–30.5 with bell tail).
4. **M4 (Sound/Grade)** — add two-pass loudnorm summary into the release notes; phone-speaker mid boost on the social master; duck audit documented.
5. **M5 (Delivery v4)** — unchanged; add public description that self-declares "100% code — no stock assets, no AI images" (anti-inauthentic-content signal); Vercel episode page optional behind user go-ahead.
6. **NEW M6 — Monarch Mocap Experiment (optional, post-v4):** 2D screen-plane retarget of a user-filmed reference take onto the stickman rig; 1–2 sessions; success criterion = the photo-hold beat reads as a performance to 3 blind viewers.
7. **NEW M7 — Autonomous Studio Wiring (optional):** Linear project + Notion bible + Supabase registry + Gmail receipt; each step opt-in; no public posting ever without explicit user approval.
8. **NEW M8 — Episode 2 pipeline (The Door v2 / dialogue):** Rhubarb lip-sync for VO; the same gates run unattended; still zero AI-raster faces — mouth shapes drawn from code, driven by audio cues.

## 4. WHAT NOT TO DO (bookmark this list)

- ❌ Rewrite the renderer in Remotion/Revideo "because it's standard" — rewrite risk >> benefit today.
- ❌ Spine/Rive/Lottie adoption — wrong cost/license/workflow profile (see §1.1).
- ❌ MusicGen or any CC-BY-NC weights for anything monetized.
- ❌ Wav2Lip (no license) for any delivered content.
- ❌ Scraping TikTok/IG for "viral formats" — use the published case-study/research sources instead (we did).
- ❌ Auto-posting to socials on any schedule without a human button.
- ❌ Adopting AI "talking head" APIs — breaks the code-only identity and the authenticity signal.
- ❌ 4-person company: Remotion company license becomes mandatory ($100/mo min) — flag if Studio ever grows.
- ❌ Pushing `main` or any branch other than `arena/e75f8efa-monarch-stickman`.

## 5. DECISION POINTS FOR THE USER

1. **Start M1 now?** (sleeve closed-path → crotch pouch removal → hand v2 → stress-pose sheet sign-off) — needs your word.
2. **M6 mocap experiment** — are you willing to film a ~30 s reference take of yourself acting Monarch? If yes, next session starts with that.
3. **M7 studio wiring** — Linear/Notion/Supabase/Gmail/Drive/WordPress/Dropbox/Vercel: wire which ones, or just keep the doc? (Gmail/WordPress posting will always ask first.)
4. **License decision:** if Monarch becomes a 4+ person or revenue-generating operation, Remotion company license starts at $100/mo — not needed for the free stack we have.

---

## Sources (all fetched/verified 2026-12-07)

GitHub REST (stars/licenses): `remotion-dev/remotion` 78,187 · `pixijs/pixijs` 49,051 · `google-ai-edge/mediapipe` 38,058 Apache-2.0 · `greensock/GSAP` 31,969 · `motion-canvas/motion-canvas` 20,086 MIT · `airbnb/lottie-web` 32,844 MIT · `midrender/revideo` 4,267 MIT · `dmtrKovalenko/fframes` 6,248 MIT · `nexu-io/html-video` 4,994 Apache-2.0 · `cth9191/animate` 2,839 MIT · `DanielSWolf/rhubarb-lip-sync` 2,852 MIT · `bytedance/LatentSync` 6,379 Apache-2.0 · `Rudrabha/Wav2Lip` 13,306 (no license) · `ybouane/VideoFlow` 174 Apache-2.0.

Web: [Remotion license FAQ](https://www.remotion.dev/docs/license/faq) · [Remotion Lambda docs](https://cloudrun.remotion.dev/docs/lambda/setup) · [GSAP 100% free (CSS-Tricks)](https://css-tricks.com/gsap-is-now-completely-free-even-for-commercial-use/) · [Rive runtimes MIT](https://rive.app/docs/runtimes/getting-started) · [Motion Canvas status & Revideo (metavert.io)](https://metavert.io/motion-canvas) · [animate README](https://github.com/cth9191/animate) (review CLI, −14 LUFS, voice word-timing) · [Rebarband Lip Sync compare 2026](https://talking-avatar.dev/compare/rhubarb-lip-sync) · [MediaPipe retarget (salim4dev)](https://github.com/salim4dev/AI-Motion-Capture) · [MiKaPo solver](https://github.com/AmyangXYZ/reze-mipo) · [Media2Motion](https://github.com/Yann0416/Media2Motion) · [12 principles (Wikipedia)](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation) · [Vectree follow-through](https://vectree.io/c/follow-through-and-overlapping-action) · [Pluralsight 12 principles](https://www.pluralsight.com/resources/blog/software-development/understanding-12-principles-animation) · [Wikipedia — Kitbull](https://en.wikipedia.org/wiki/Kitbull) · [Animated affect (NeuroLaunch)](https://neurolaunch.com/animated-affect/) · [NUNO on r/Filmmakers](https://www.reddit.com/r/Filmmakers/comments/1lrhubm/a_tense_moment_from_nuno_a_handdrawn_2d_animated/) · [Shorts Factory case](https://anirudhvasudevan.com/blog/youtube-shorts-factory-automated-pipeline/) · [Instavar pipeline postmortem](https://instavar.com/research/production-systems/build-ai-youtube-shorts-pipeline-2026) · [MusicGen licensing (TopUseAI)](https://www.topuseai.com/blog/free-ai-music-commercial-rights) · [AudioCraft licensing (Sonilo)](https://sonilo.com/blog/guides/audiocraft-musicgen-commercial-rights) · vertical 9:16 shot grammar — prior session research pass (DFI Rentals / SuperDirector / WaveSpeed; URLs in session memory, not re-verified this session) · Disney — Frank Thomas & Ollie Johnston, *The Illusion of Life* (1981).

**Bottom line:** Nothing here contradicts `NEXT_LEVEL_PLAN.md`; this research *extends* it. M1 stays the gate. Everything else is fuel for after the character is right.
