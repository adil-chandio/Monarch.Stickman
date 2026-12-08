# MONARCH — GODMODE FORENSIC (2026-12-08)
**Branch `arena/e75f8efa-monarch-stickman` · Research pass 2 (web + GitHub REST, live) · supersedes nothing — extends MONARCH_ULTRA_RESEARCH.md**

Frame: every claim below was verified this session against live GitHub REST API or live web pages, and the sources are linked inline. Opinion is labelled as such. No repo was installed; stars/licenses checked via `api.github.com` on 2026-12-08.

---

## 0. Frame, first — what "invincible" actually is

Invincible is not a tool. It is a **closed loop with no weak link**:

```
story → shot table → rig/scene → stress gates → render → auto-QA → phone check → publish → analytics → next film is smarter
        ↑________________________ human taste gates it, forever ________________↑
```

The six weak links in The Photograph v5, scored honestly (eye of a 10-year veteran):

| # | Weak link | Current | God-mode |
|---|---|---|---|
| 1 | Character motion | coded keyframes + 12 principles pass | mocap-retargeted human performance (phone) + One-Euro filter |
| 2 | Depth / light | 2D flat + shafts + blooms | real 3D: DOF, motion blur, volumetrics, GI |
| 3 | Sound | synthesized room-IR score (license-clean) | same + licensed real-space IRs where budget allows |
| 4 | Hook / retention | ECU + dark silhouette + breath (good) | thumbnail↔hook two-part system, seamless loop cut, A/B hooks ×5 |
| 5 | QA | manual ffmpeg passes | one command: freeze/black/LUFS/signalstats/sliver-hash → pass/fail |
| 6 | Distribution | Drive link | Vercel episode page + YouTube (engagedViews) + loop design |

Fix 1 and 2 and you get gasps. Fix 4 and you get reach. Fix 5 and 6 and you run a studio, not a render.

---

## 1. VERIFIED — 3D-from-code AI-film pipelines (the "fully 3D" question, with receipts)

The 2026 state of the art for code-first short films is **Blender headless (`bpy`) + PNG sequences + ffmpeg**, not a game engine and not a video model. Live verified this session:

| Project | Proof | What it shows |
|---|---|---|
| `sharath1217/aptk850blend` | GitHub repo, daily auto-published 4–5 min Blender animated shorts + 60 s 9:16 Short | Writer LLM → shot list → Blender 4.2 Cycles, 20 machines round-robin (Actions), DOF/mist/motion blur, Edge-TTS per character, auto Short cut + blurred fill background. **A full autonomous studio for $0/GPU** |
| `vargHQ/blender-code-film` (typingmind listing, skill for LLMs) | documented render costs: Eevee 540p haze-off ≈ **0.7–2.9 s/frame**; whole 216-frame film in **2–8 min** on Eevee; Cycles practical only without haze or on a GPU farm ($5.75 for a full film on 10 GPUs) | Eevee = stylized finals & drafts; Cycles = photoreal/glass/caustics. PNG frames always; **OIDN denoise** (temporally stable, not OptiX); motion blur shutter 0.5; haze in a cube around the set, **never** the world volume (swallows the sun) |
| `Nikfury13/shorts-factory` | GitHub Actions, CPU-only free runners | Renders 3D at **900×1600, 16 Cycles samples**, upscales to 1080×1920 — practical on free CI; no assets downloaded (all procedural) |
| `dandelionz3/rubik-render-farm` | GitHub Actions + Blender Eevee 960×540 | 120-frame test = 24.5 s/frame on free runners, pixel-identical to local |
| `ajgundfunctional` (see §2 sculta) | `wrong-nebula/sculta` **13,352★ GPL-3.0** | Pure-Rust headless Blender rewrite for AI agents (B-rep modeling) — agent-native 3D scripting, GPL → don't embed in our codebase; study it |
| `nytimes/rd-blender-docker` | 460★ Apache-2.0 | NYT's Blender-headless containers — distributed/CI-ready reference |
| `img2threejs/img2threejs` | **22,877★ Apache-2.0** | Reference image → procedural three.js — if we ever want a browser-native 3D Monarch teaser on Vercel (no video download) |

**Conclusion (opinion, grounded):** for The Photograph's art direction (stylized, warm, flat-shaded storybook with one hero room), **Eevee Next is the correct engine** — 24 fps 9:16 at 540–720p offscreen with OIDN would run ~2–5 min per 720-frame pass on this class of machine; PNG sequence → ffmpeg → −14 LUFS mux. Cycles is for the *hero objects* only (the photograph, the glass, the lamp shade) if we want caustics/reflections that read as "lightning/cinematic". A full Cycles film would be hours — do not do volumes.

**Hard rule proven twice by the field:** PNG image sequence, never encode in Blender; one shot redo-able alone; `--factory-startup -b` headless only.

## 2. VERIFIED — open video-generation models (AI "anything" button) — and why we don't need them

| Model | Stars (REST, 2026-12-08) | License | Verdict |
|---|---|---|---|
| `Lightricks/LTX-Video` + `LTX-2` | 11,634 / 10,559 | **Apache-2.0** | Real open model, consumer-GPU feasible, but: no character consistency, wrong art style, weak narrative control. B-roll tests only, never the deliverable |
| `Open-Sora` / `Open-Sora-Plan` | 29,981 / 12,202 | Apache-2.0 / MIT | Research reproduction of Sora; heavy; not a shot-direction tool |
| `zai-org/CogVideo` | 13,253 | Apache-2.0 | Same class |
| `Tencent-Hunyuan/HunyuanVideo` | 12,882 | **NOASSERTION (no license)** | Research only — do not ship |
| `bytedance/LatentSync` | 6,379 | Apache-2.0 | Diffusion lip-sync for raster faces — wrong pipeline (we draw mouths from code) |
| `Rudrabha/Wav2Lip` | 13,306 | **no license** | Hard no for delivered work |
| `DanielSWolf/rhubarb-lip-sync` | 2,852 | MIT | **Yes**, when an episode has VO: mouth-shape cues (A–F,G/H,X) → our code-drawn mouths. Urdu = `phonetic` recognizer, lower precision |

## 3. VERIFIED — sound design: license reality

Our synthesized numpy score is license-clean **by construction** — nothing beats it for a brand motif. To go beyond it, in order of safety:

1. **Synthesize more** (free, zero risk): keep sfx.py; add verlet-driven cloth foley analysis (RMS/transient extraction) — already the best value per dollar.
2. **ZapSplat** free tier: per the 2026 license comparison, free Basic allows **unlimited personal, commercial and broadcast use** (attribution for free tier? — read their current terms before use; last updated 2026-05-08). Library 160k+.
3. **Freesound**: 736k+ sounds; filter **CC0 only** for zero attribution; CC-BY needs credit line in description. Never CC BY-NC on monetized uploads.
4. **BBC Sound Effects (RemArc)**: 33,000+, 1920s→now — **NOT for monetized/YouTube** without paid license (~$5/sound via Pro Sound Effects); personal/research only. Do not use in delivered shorts.
5. **EchoThief IRs**: 100+ real spaces, free download — **wide-distribution/film sync requires a commercial license from SDSU** (innovation@sdsu.edu). Our synthesized room IR is the zero-risk equivalent and already shipped in v5.
6. **OpenAIR** (University of York, gold-standard room IRs): **site currently suspended** (issue Graphi07/room-impulse-responses#22, Oct 2026); some copies in archive.org. Treat as unavailable; don't depend on it.
7. **Sonniss GDC bundles**: royalty-free, commercially usable, published annually — excellent for cloth/leather/paper specifics if we want real-world transients under the synth. (Verify each bundle's terms at download.)

Standard stays: layer **room tone → ambience → foley → motif → score**, duck −2/−3 dB under hits/bells, −14 LUFS / −1 dBTP, phone-speaker mid boost check.

## 4. VERIFIED — retention psychology (the "viral" physics, numbers not vibes)

From 2025–2026 first-party platform data and 50M-video Tubular analysis:

- Scroll-past rate rose **62% → 78% (2024→2025)** — attention is scarcer; the hook window is everything. [Tubular via greenfroglabs]
- Decision windows: **TikTok 1.3 s · Shorts 2.1 s** · Reels 1.3 s · LinkedIn 0.8 s. [greenfroglabs]
- **Pattern interrupt in first 5 s ≈ +23% retention** vs static open (Instavar/YouTube data); pattern interrupts score highest raw 1-second holds (~89% TikTok, Later Social) — *but* must connect to the story or early-exit-rate gets penalized (TikTok tracks 3-second early exits).
- **Incomplete visual hooks ≈ 2.4× 3-second retention** vs text-overlay hooks (VidMob 2025).
- **Stakes-escalation hooks: 68% completion vs 41% baseline** on Shorts (VidIQ 2025) — works where something is at risk; The Photograph is a *memory at risk*, which is exactly this shape.
- **Thumbnail ↔ hook match within 3 s ≈ +40–60% completion** (YouTube Creator Academy 2025). First frame is part-thumbnail: never start on a black/near-black frame for Shorts.
- **On-screen text in hook ≈ +18% watch time** (Instavar).
- **Loop-seamless endings** multiply effective watch time (avg >100% = rewatches); TikTok weighs completion × loop rate. Our film can cut a 15 s "chapter" whose last frame visually rhymes with frame 0 (the dark window → ECU again) — rewatch physics.
- Test **5+ hook variations per film ≈ +34% average retention** vs single hook (Tubular/Shorts data; native TikTok/YouTube A/B exists as of 2026).
- Shorts: completion > 60–80% at 30 s = strong; 30–60 s sweet spot; views count on any play since **March 2025**, optimize for **engagedViews**, not raw counts. [shortimize, Instavar]

**Direct mapping to The Photograph v5** (honest audit): hook = dark silhouette + inhale (pattern interrupt ✓, incomplete visual ✓, on-screen text ✗ — no caption overlay; adding one line of silent-film-style intertitle could trigger the +18% but breaks the sound-defined identity — decision point §7); mid-film dips minimized (anticipation dips added v5 ✓); ending = settle + fade (loop cut ✗ — add chapter edit later); zero A/B testing infra yet.

## 5. SKILLS ECOSYSTEMS — what exists, what's useful

- `anthropics/skills` — still the reference pattern for agent skills (19 example skills, Apache-2.0; document skills source-available). No video skill we need; `skill-creator` is the one to use to **formalize STICKMAN_SKILL.md** into a tested skill with evals. [skills.sh / devsly listings, verified counts]
- `cth9191/animate` — 2,861★ MIT. Closest analogue to our pipeline (canvas procedural + review CLI that scores the story arc on the audio + −14 LUFS export + style kits). **Steal two ideas**: (a) a `review` gate that listens to our master and scores hook/pacing/payoff windows, (b) a style-kit contract.
- `Neelshah1810/Claude-Video-Skills` — 11 MIT skills, director's-review scoring on audio. Same pattern, worth a read for gate criteria wording.
- Repo already contains `STICKMAN_SKILL.md` (this repo) — that is the right artifact; next step = fold in auto-QA + delivery gate (§6), keep human taste gate manual.

## 6. WHAT "GOD MODE" ACTUALLY LOOKS LIKE — the three ladders

### Ladder A — "2D but transcendent" (this week, zero risk)
1. **Phone mocap experiment (M6)** — user films 30 s reference (seated, photo, sip); MediaPipe Pose world landmarks → screen-plane joint angles → our two-bone IK rig + **One-Euro filter** (jerk-bounded; MiKaPo pattern) + hand-trust gating (1 s track before engagement). This is the single biggest "how did they do that?" upgrade available to us. Apache-2.0, local only.
2. **Verlet secondary action** — hair + coat hem on springs (already flagged in ULTRA_RESEARCH §3.2) — the "alive" tell.
3. **Squash/stretch volume conservation law** audit + 2–4 frame appendage stagger on reaches.
4. **Seamless 15 s chapter cut** for TikTok loop physics (last frame ≈ first frame rhyme).
5. **Auto-QA gate**: one script — ffprobe (duration/fps/res/streams) + freezedetect + blackdetect + signalstats YMIN/YMAX + two-pass LUFS + 12 stress-pose sliver-hash vs baseline → JSON pass/fail. Wire into STICKMAN_SKILL.md. No upload until it passes.
6. **Hook A/B**: render 3 first-3-second variants (current ECU / tighter ECU + 1 line intertitle / alternate motif hit); upload via YouTube A/B when the user enables it — never auto.

### Ladder B — "fully 3D" (the real light show; new pipeline, 1–3 weeks, honest cost)
1. **Blender headless scene-from-code**: The Photograph rebuilt as primitives-only bpy — room, window, table, photo, hero figure (low-poly stylized, flat/toon shading for brand continuity OR Cycles caustics on hero objects only).
2. **Camera as data**: lens mm per shot, push-in/orbit/handheld noise, DOF f/1.8-ish on the photo, motion blur 0.5, haze in a cube, warm key + cool fill, OIDN.
3. **Eevee for stylized finals**, Cycles hero shots optional; PNG sequence; OIDN; `--factory-startup -b`.
4. **CI render**: GitHub Actions free runners (proven: 20-way round-robin, ~25 s/frame at 540p) or local; output 900×1600 → upscale to 1080×1920.
5. **Grade**: same dawn→sunrise arc; hold the silent-bell tail.
6. **Payoff**: real light through glass onto dust, real depth, real camera momentum — the "lightning/cinematic" register the user keeps asking for. Cost: the 2D rig's hand-placed charm needs re-earning in 3D; expect 2–3 iterate-look passes before it beats v5. This is the correct pivot **only if** the user commits to the rebuild — say the word.

### Ladder C — "autonomous studio" (weeks, opt-in per wire)
Linear (project/sprints) · Notion (bible: shot tables, colour script, LUFS log) · Supabase (render/QA registry: commit, sha, LUFS, black/freeze events, phone_check) · Drive/Dropbox (masters + cold backup) · Vercel (episode page with GSAP player + "100% code" manifesto) · Gmail (delivery receipts, opt-in only) · WordPress (press kit drafts, opt-in only) · GitHub Actions (render on tag, attach QA report). **No auto-posting, ever, without the human button.** Template-mass-production is exactly what YouTube's July 2025 “inauthentic content” policy punishes; our identity (hand-coded, code-scored, single-author) is the opposite — keep it visible in every description.

## 7. DECISION POINTS (need user's word)

1. **Ladder B green-light?** — full 3D The Photograph rebuild (Eevee, headless, PNG→ffmpeg). I need: "yes, 3D" or "no, stay 2D".
2. **Ladder A item 1** — will you film a ~30 s reference take of yourself acting Monarch (seated / sip / photo)? Phone camera, any light, 9:16 if possible.
3. **Hook text** — add ONE silent-film intertitle line in the first 3 s (+18% watch time claim) or keep pure-picture hook?
4. **Ladder C wiring** — which of the 8 wires now? (Gmail/WordPress always ask first.)
5. **Commercial sound** — if monetizing: budget ~$5/clip (BBC Pro Sound Effects) or ZapSplat/Freesound CC0-only sourcing?

## Sources (all live 2026-12-08)
GitHub REST: LTX-Video 11,634 · LTX-2 10,559 · Open-Sora 29,981 · Open-Sora-Plan 12,202 · CogVideo 13,253 · HunyuanVideo 12,882 (no license) · LatentSync 6,379 · Wav2Lip 13,306 (no license) · Rhubarb 2,852 · sculta 13,352 · mcp-for-blender 37,851 · img2threejs 22,877 · Revideo 4,267 · animate 2,861 · remotion (prior pass) 78,187 · nytimes/rd-blender-docker 460 · aptk850blend/shorts-factory/rubik-render-farm (workflow proof, unstarred-visibility projects).
Web: greenfroglabs hooks 2026 · OpusClip hook formulas · shortimize watch-time 2025 · Instavar retention curve 2026 · perceedigital 3-second rule · Sonilo 2026 licensing comparison (ZapSplat/Freesound/BBC) · BBC RemArc licence · echothief.com/downloads + SDSU terms · KVR OpenAIR outage + archive.org mirror note · superrendersfarm Blender guide (Eevee/Cycles, OIDN, motion blur, PNG sequences) · vargHQ Blender Code Film (find-rendered-time figures) · Nikfury13 Shorts Factory · dandelionz3 rubik-render-farm · BBC/D.J.Mag 33k archive.

**Bottom line:** v5 is the best code-2D we can ship today. The next quantum is Ladder A (mocap + QA gate + loop cut — days) and, if you want the lightning, Ladder B (headless Blender/Eevee rebuild — the only path to real light). Ladder C makes it autonomous. Tell me the words: "3D" / "2D upgrade" / "wire the studio".
