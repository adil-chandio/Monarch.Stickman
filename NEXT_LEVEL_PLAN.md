# THE PHOTOGRAPH — VERSION 4 ("Ultra Monarch") — Research → Forensic → Plan

Date: 2026-12-07 · Branch: `arena/e75f8efa-monarch-stickman` · Status: **RESEARCH + PLAN ONLY — no video will be rendered until this is approved.**
Grounded in: the 6 uploaded bug-frames (screen recordings, 720×1600) + prior v3 QA + the research digest in §2. **No frames have been re-rendered since the bug report.**

---

## 1. FORENSIC AUTOPSY — every flaw the camera caught, with root cause and fix

### 1.1 "Horned sleeves" (bug frames 195156 / 195201 / 195205 / 195211)
**Symptom:** the deltoid cap sits like a vertical white cylinder disconnected from the chest; a hard dark arc crosses the upper arm; the skin column below the sleeve has a visibly different radius; in one pose a thin sliver of background runs between sleeve and torso.
**Root cause:** the sleeve is two capsules from an arm-root placed 14 units **outboard** of the shoulder, and the deltoid is not drawn as an anatomical cap — so nothing bridges yoke → deltoid → humerus. The "ring" is our own region-boundary ink crossing the arm.
**Fix (anatomy-grounded):** the deltoid is a **cap** that originates on the clavicle/acromion and inserts **halfway down the humerus**, overlapping the upper arm. Construction changes to the rig:
- Sleeve = ONE closed tapered shape: yoke slope at ~52% of the neck→shoulder line → acromion cap → **U-shaped hem** ending 46–54% down the humerus (never a straight chord) → overlaps the bicep skin capsule by ≥ 8 units.
- Sleeve root extended **into** the chest by ~26 units (drawn under the shirt field) — no void, no sliver.
- Arm-root outboard offset 14 → **7 units**; root radius 22 → **23.5**.
- Deltoid–chest boundary gets **no ink** (same fill family, shared silhouette). Only the outer U-hem is inked, alpha 0.55, width 0.8×, and **only the front 60%** of the hem, not a full ring.
- Far arm: sleeve base = shirtShade, near arm = shirt. Both share the U-hem rule.

### 1.2 The "broken ring" across the mid upper-arm
**Symptom:** the dark arc visible on the bicep = full-chord stroke + the region() ring ink on the sleeve region crossing the skin region.
**Fix:** region() gains a per-arc option: ink only the silhouette arc segments where the surface visibly turns toward camera (angle test vs. light vector), skipping the arc hidden inside the chest. Hem ink is a quadratic U, not a chord. The arc crossing is gone because sleeve/skin now overlap, not abut.

### 1.3 The "diaper pouch" + pointed dark flap (bug frames 156 / 205 / 211 / 218 / 226)
**Symptom:** a sagging convex bulge between the thighs with a pointed, darker flap on the inner right thigh — the worst recurring artifact.
**Root cause:** my "crotch closure" capsule (`[waist, pelvisC+14], r=26→30`) hangs below the leg gap and points at the viewer; the far-leg dim pass then darkens that point into a flap; the fly-stitch stroke and a mis-signed thigh crease add to it.
**Fix:** delete the crotch column entirely. Close the gap geometrically: hip bar capsule r=26→**30** at `pelvisC+2`, plus two thigh-root capsules r=29 entered from each hip (they union in the field and create a natural crotch saddle). Far-leg dim alpha 0.22 → **0.13**. **Delete the fly-stitch line.** Thigh creases only on the near leg, along the femur midline, 55% length, alpha 0.22. The pouch disappears because nothing convex hangs below the hip saddle.

### 1.4 The floating cup (bug frames 195218 / 195226)
**Symptom:** during the sip and the photo pick-up, the cup hovers at the ear / the nose / the elbow, never in the palm; the cup (32 px) is wider than the hand (19 px) so it hides the hand entirely; the tilt is a fixed angle unrelated to forearm attitude.
**Root cause:** the cup is drawn at a *filtered IK target* (`palm target` blended 0..1), not at the actual palm position after two-bone solving; its scale and tilt are hard-coded.
**Fix:** `drawHuman()` will **return the solved skeleton** (or a `palm(sk)` helper is exported). Cup anchor = `wrist + forearmDir × (P.hand × 0.62) × S`, every frame, no interpolation guessing. Cup scale 1.45 → **1.15**; tilt = forearm angle × 0.5. Same for the photograph: anchor to the palm in all held frames (`photoPos = palm + small offset`), table-lying state untouched. Grip tells (3 finger arcs over the cup's far rim) drawn only when `raise > 0.6`.

### 1.5 The "backwards thumb mitten" (bug frame 195226)
**Symptom:** thumb capsule ejects sideways/backward off the wrist axis; the hand reads as a paddle with a blob.
**Root cause:** thumb direction was a fixed `perp(d2)` offset with fixed length — no palm anatomy at all.
**Fix (anatomy-grounded, see §2.3):** hand v2 — palm = tapered box (knuckle arc: index low, middle highest, arc falling to pinky); **four segmented finger capsules** on the standard fan (middle longest; index ≈ ring; pinky shortest; gaps narrower at tips); **thumb from below the palm midpoint at ~45°**, two segments, shallow concave web between thumb and index; explicit knuckle-arc stroke; one crease per finger joint; per-finger **curl parameter** (holding cup = loose half-curl; photo = relaxed open; flat hand = ~0.15 curl). Fingers drawn as separate capsules over the palm SDF patch (no full-hand field rebuild needed) → 9 segments max, cheap and animatable.

### 1.6 The neck seam ring (195156 / 195226)
**Symptom:** a dark ring between the neck and the collar; the neck reads as a tube glued on.
**Fix:** collar path overlaps the neck base by 22 units; collar inner-edge ink removed; strengthen the under-jaw shadow (alpha 0.28, soft triple ellipse) — the collar then reads as cloth, not a cut.

### 1.7 The face "mask" (all frames) + hairline spikes
**Symptom:** eyes sit too wide apart; cheek shading patch reads as noise; the temple locks end in thin spikes that stab the cheek plane.
**Fix:** eye spacing = exactly **one eye-width** between inner corners (update `farX/nearX` to ±0.315 relative spacing); cheek patch alpha 0.2 → **0.12** and shifted down-jaw; hairline lowered at the temples; side locks end at the zygomatic arch and are **blunt**, no strand spikes crossing the face; brows = single 3-segment tapered stroke in hair tone; lids: upper lid sweep already quadratic → keep, reduce lid weight on `soft`.

### 1.8 Trouser flap / mis-signed crease (195226)
**Fix:** near-leg crease strokes re-signed against `V.norm(knee−hip)`; alpha 0.3 → **0.2**, taper to zero at the knee. (Same stroke family as the shirt folds so the figure has one consistent crease language.)

### 1.9 Phone-screen legibility (meta-bug from the recording itself)
The bug frames are phone screen recordings — hard black bars are client-side chrome, but they proved our top-left warm key and corner vignette print too dark on small OLEDs. Grade changes accordingly: warm key alpha 0.55 → **0.45**, vignette strength 0.26 → **0.22**, blacks kept above #141010.

> **Not touched in this plan:** story premise (approved), 9:16 vertical, code-only constraint, no captions/no narration, full synthesized sound design, Drive public delivery. The recurring light-arc (dawn→sunrise) stays.

---

## 2. RESEARCH DIGEST — what we're taking from the field and why

### 2.1 From 2D skeletal engines (Spine, DragonBones, Rigby2D, nsgo-dev/game #1410)
Industry standard for "no puppet seams" = bone-weighted mesh (linear blend skinning) with optional FFD keys. Ports exist for Canvas/Pixi (pixi.js runtimes) and SDL. **We do not adopt their file formats** — we already have the equivalent of weighted skinning for silhouettes: the SDF union (two overlapping capsules fuse into one C¹ surface). What we *do* steal:
- **FFD thinking**: one or two lattice rows on the chest field so the yoke can "breathe" (curve control points on the shirt closed path, interpolated by pose.squash), instead of a rigid capsule ladder.
- **Skins/slots concept**: keep our `EXPR` table + `blendE()` (that *is* a skinned-face system already); extend with `browY/lidT/smileW` driven keys per beat instead of whole-expression states.
- **IK target discipline**: targets are wrist/ankle (anatomical), never the palm — our current rig already does this; the cup/photo will now respect it by reading the solved palm.

### 2.2 From the human figure drawing literature (Proko, Pro Drawing Club, Artists Network, Paint Zola)
- **Deltoid = cap** from clavicle/acromion to mid-humerus (asymmetric, slightly front-loaded insertion) → sleeve spec in §1.1. Shoulder reads connected, not pasted on.
- **Elbow at the navel line** at rest; **arms hang with a slight bend** (rest angle 80° → **86°** + 4° flex) → calmer, more human stance.
- **Wrist at crotch line** at rest — current rig already lands here.
- Draw torso first, arms second — our drawHuman order is already torso→arm; keep.
- **Upper arm ≈ forearm** is respected (152/134), elbow slightly above midpoint rule — fine.

### 2.3 From hand-drawing literature (draw.how 8-step, Clip Studio Tips, drawcartoonstyle)
- Palm = box taller than wide; **knuckle arc** (middle highest, index/ring equal, pinky low); **fingertip arc** offset and deeper.
- Fingers: segments ~1/2, 1/3, 1/4 of finger length (knuckles wider than between) — directly encodes into hand v2 segment lengths.
- **Thumb from below palm midpoint at ~45°**, never beside index; shallow web curve.
- Gaps fan outward (index/pinky spread more than middle/ring).
→ This is why the thumb today looks "prosthetic": pure mirror-perp placement. Replaced by construction, not cosmetics.

### 2.4 From vertical-platform cinematography (DFI Rentals; SuperDirector Learn; WaveSpeed)
- 9:16 is not rotated 16:9 — it is **depth**, not width. Use vertical reveals and pushes, never horizontal pans.
- **Resting state = MCU**; CU = emotion; ECU = hook; one action per shot; 4–8 s shots.
- Eyes on the **upper-third line inside the safe zone** (≈ y 660/1920); subject at center or slight offset; background allowed to breathe.
- First frame = movement or face; **last frame holds the hook ≥ 3–4 s**.
→ The shot list in §3 is written to these rules, not to taste.

### 2.5 From sound-design practice (vinc.ai short-film layers; albertiniarts; soundcy; airaphon)
- Layer order: **room tone → ambience (bed+wind+city) → foley (feet, cloth, props) → score last**, one element established at a time.
- **Derive the musical motif from a diegetic source** — here, the apartment hum pitched up = "the memory surfacing" — instead of generic strings.
- **Contrast silence** before the bell: duck ambience 2–3 dB as the photo moment peaks, restore after.
- Duck score under foley (-3 dB), duck ambience under any "event".
- Master: **-14 LUFS integrated, -1.0 dBTP** for social; **phone-speaker check** mandatory (already caught one audibility issue in v3: motif reads weak on tiny speakers → raise 164 Hz partial +2 dB there, or +1.5 dB 220 Hz).
- Silence is a tool, not a gap.

### 2.6 From the 12 principles (secondary motion, overlap, on-twos)
Already in the build (hair sway, breathe, flicker). Extend in v4: **photo-tremble** (hand micro-noise 4–5 Hz, ±0.6 px, only when held to face), **steam sync** to his exhale (steamer amplitude follows breath envelope), **on-twos ink jitter** for the hand-inked cadence at 24 fps.

---

## 3. THE STORY — shot-by-shot, 30 s, written for retention (not for "nice frames")

**Logline:** *A man keeps his wife's photograph on the tea table. This morning, for the first time, he finally lets himself look.*
Trick: the audience is shown **evidence** (the photo) before **meaning** (who they are) — the open loop pulls them the whole 30 s (Zeigarnik).

| t (s) | Shot | Frame & move | Action | Sound | Psychological lever |
|---|---|---|---|---|---|
| 0.0–0.6 | ECU | black → fade-in on the **photograph itself** (2.6×), no man | steam curls across the frame, silent room | Room tone + steam hiss | **Pattern interrupt**: no establishing wide, no face; the question is planted — *whose photo?* |
| 0.6–2.4 | ECU hold | locked; dust drifts | two small figures on a beach; a date? (no text, just the geometry) | birds very far, one distant truck | **Open loop deepens**; the longer the hold, the more urgent the answer |
| 2.4–4.7 | vertical **pull-out** | 2.6× → 1.17×, up the long axis | photo recedes; the cup appears; the table; the room inhales around it | birds fade in; fridge hum right | **Reveal = dopamine**; scale of loneliness is now visible (big room, one man, coming soon) |
| 4.7–7.2 | MWS | static, slight drift | **he enters from the right**, stops mid-room — 6 floorboard steps, each panned | 6 steps + creaks; cloth; stop | **Attention gate**: the body's arrival is the announcement; silence after step 6 is a full stop |
| 7.2–9.4 | MLS | settle 1.17 → 1.32 | the ritual: pick up cup → sip (he drinks *facing the photo*) | ceramic, sip, breath | **Normalcy as contrast** — the comfort before the disruption; the photo starts to matter here |
| 9.4–12.0 | MCU | gradual 1.32 → 1.48 | first uninterrupted look at the photo; his weight shifts, cup stays half-raised | ambience ducks; **memory motif** (apartment hum, pitched up) fades in | **The world narrows** to the rectangle; the ear forgets the street, remembers the apartment |
| 12.1–13.9 | MLS | 1.48 → 1.85 | reach → **paper slide** → photo in hands | paper, fingers, small clasp sound | **Threshold crossing** — hands commit before the mind consents |
| 14.0–18.6 | CU → ECU (2.12×) | slow push in on his eyes + photo's two figures | wondering → soft; lids drop; the rim-light catches the photo's glass | motif swells; tremolo; breath in, breath out | **Emotional contagion**: the face is the mirror; the audience's body answers theirs |
| 18.7–21.2 | MCU | ease back 2.12 → 1.85 → 1.52 | he lowers the photo; sets it **facing him** on the table, exactly where the cup was | paper tap; gentle tok; ambience restored | **Agency** — from ritual to deliberate act; the decision is the character arc |
| 21.3–24.3 | MLS pull-back | 1.52 → 1.26 | he straightens, one long exhale into the steam | exhale; steam intensifies on the exhale | **Resolution breathes** — release valve after the peak |
| 24.4–27.0 | MWS wide | slow 1.26 → 1.33 | dawn light visibly stronger on the rug; his hand on the table edge; stillness | pad swells (C–E–G); city rumble rises | **Awe without words** — a man changed by thirty seconds of looking |
| 27.1–27.4 | Wide hold | locked | **a single distant bell** (dawn prayer/church) — he doesn't move | G4 dawn bell + partials, long decay | **The world answers** — catharsis, externalized; the door is never opened and never needs to be |
| 27.5–30.0 | Fade to black | from the window side | light holds to the last frame, then black | bell reverb tail into room tone, then silence | **The viewer exhales with the film**; final hold ≥ 3.5 s before black per §2.4 |

**Retention rules baked in:** no shot > 8 s; ECU hook at t = 0 (first frame = face-adjacent object + movement, never black-on-black); the emotional peak sits at 62–65% of runtime (classic short-film curve); last 3 s are a held image the audience cannot look away from; zero captions — the photo says it; zero narration — the foley says it.

---

## 4. PRODUCTION ARCHITECTURE — 5 milestones, gated

### M1 — Character v3 (the reason the bugs exist) — *no film until this passes its gate*
Scope: sleeve closed-path (§1.1), crotch removal (§1.3), sleeve/skin overlap (§1.2), hand v2 (§1.5), collar overlap (§1.6), face spacing + hairline (§1.7), rest arm 86° + 4° flex, FFD lattice row on chest (§2.1), skeleton export for prop anchoring.
Deliverable: still sheets — 3 body poses × 2 expressions + 4 hand articulations (open / cup-hold / photo-hold / flat) + sip + far-lean.
**Gate:** 12 forced "sliver" poses (arm raised 90°/45°, reach across, photo at chest, sip, crouch, max lean) — **zero background pixels visible at any joint in every sheet**, verified by a 2× zoom pixel check per pose. Plus phone-screen legibility check.
**Estimate:** ~1.5–2 h.

### M2 — Set v2 (dawn arc + parallax + cloth)
Scope: 3-layer parallax at 1.0/0.88/0.75; window curtain with vertex-grid cloth sim driven by gust noise (period ≈ 6.3 s, amplitude 4–9 px at the hem); light arc `shaft(t)` = 0.85 → 1.35 across 0→30 s (dust brightness follows); floorboard sheen streak under the window; wainscot paint-peel seeded strokes; door-knob highlight resynced to sun angle.
Deliverable: 3 lighting states (t=2 / t=15 / t=27) stills.
**Gate:** luminance histogram strictly warms; no pure black (< #101010) anywhere; phone-OLED check; no cloth vertex ever crosses the window frame.
**Estimate:** ~45 min.

### M3 — Animation & camera (the hypnotic layer)
Scope decode: 24 fps locked; **on-twos ink jitter** (every 2nd frame re-seeded ink, amplitude 0.35 px); gate weave ±1.5 px @ 0.8 Hz; handheld micro-drift (keep, tuned down 30%); **rack focus** on the ECU→CU move (precompute a blurred far-layer sprite once per scene, cross-dissolve alpha 0→0.55 across the push, never per-frame convolution); camera per §3 table exactly; steam synced to his exhales; photo-tremble 4.5 Hz, ±0.6 px, amplitude only when palms carry the photo; walk cycle footfalls exactly on foley steps.
Deliverable: full render + contact sheets @ 2 s intervals + auto QA log.
**Gate:** automated checks on all 720 frames — blank-frame detection, edge-sliver detection at the 6 known problem joints, loudness vs. picture sync spots; human pass on 3 contact sheets.
**Estimate:** ~1 h + ~2 min GPU-less render.

### M4 — Sound & grade (the hypnosis amplifier)
Mix: duck motif −3 dB under footsteps/clinks; ambience −2 dB under the photo peak; phone-check passes for motif audibility; **-14 LUFS integrated / -1.0 dBTP** verified with `loudnorm=print_format=summary`; export 320 kbps AAC in-mp4 **and** a 48 kHz WAV master in `video_anim/out/` (not committed). Grade: warm key 0.45, vignette 0.22, blacks floored at #141010. Film grain + flicker kept, flicker alpha 0.035→0.028.
**Gate:** −14 ± 0.5 LUFS; TP ≤ −1 dB; phone-speaker A/B against reference; no clipping on bell partials.
**Estimate:** ~30–45 min.

### M5 — Delivery
H.264 High, yuv420p, crf 17, +faststart; filename `The_Photograph_1080x1920_v4.mp4`; public Drive link; description with story synopsis + credits line ("written, drawn, animated, sounded, mixed — all code"); git tag `v4.0.0-the-photograph`; commit everything (source only, no artifacts).
**Estimate:** ~10 min.

---

## 5. RISK REGISTER (with mitigations)

| Risk | Probability | Impact | Mitigation |
|---|---|---|---|
| Hands become the new bottleneck | Medium | High | Mitten base + 4 finger capsules ON the palm patch; no SDF rebuild; curl param; stop at "expressive", never "anatomical" |
| Slivers reappear at other joints in M3 | Medium | Medium | M1 gate catches on stills; M3 sliver detector re-checks all 720 frames; any hit → fix lib + re-render (90 s), not patch frames |
| Rack-focus smear kills render speed | Low | Medium | Pre-render blurred far-layer sprite once; alpha blend only |
| Motif inaudible on phones | High (already seen) | High | +2 dB at 164 Hz, +1.5 dB 220 Hz for the social master; phone check in the gate |
| Cloth sim looks toy-like | Medium | Low | Limit to 4×6 vertex grid, 6.3 s gust, hemi-shade only; if it reads fake in M2, freeze the curtain closed and cut the feature |
| Scope creep ("one more layer") | High | Medium | This document is the scope. Any new feature requires a written ammendment in this file before a line is written |
| Sandbox reset mid-render | Low | Medium | All source committed before render; render is reproducible from `film2.mjs` + `sfx.py` in ≤ 5 min |

---

## 6. WHAT WE KEEP (deliberately)
The silent performance (no narration — the foley speaks); 9:16 1080×1920; the warm/cool gouache palette; the "apartment hum → memory motif" sonic thesis; the public Drive-link delivery; The Door link remains untouched.

## 7. HONEST CEILING
This will be a **top-tier code-drawn 2D short** — cinema in craft, intent and sound; not photoreal and never pretending to be. The remaining uncanny floor after v4: real cloth dynamics, fingertip micro-detail, and frame-by-frame hand-drawn boil. If the bar moves again after v4, the next lever is frame-by-frame ink on 2s for ~120 hero frames — that is a different pipeline, and we document that decision then.

## 8. IMMEDIATE NEXT STEP (on your go)
Start **M1** — sleeve closed-path + crotch removal + hand v2 — and deliver the stress-pose sheets first for sign-off. **No 30 s render until the M1 gate clears.**
