# B4-inspired code-only production research / working plan

Date: 2026-12-05. Scope: improve the existing 70.27-second personality narration; no paid services and no generated-image slideshow. Opening is the only finished segment in this iteration. The complete B4-style film is **not** yet rendered or approved.

## What the actual B4 reference does, and where our test falls short

Studied the installed B4 survival-storytelling/style lock, the five style-reference illustrations, portrait opening and contact frames from our existing test. The B4 pack calls for white circular heads, connected compact white gloves and stick limbs; clear outlined full-color environments with usable foreground/midground/background depth; locally changing action or information; semantic subtitles; and sound with an event/intent rather than a whoosh on every cut. Cuts/unchanging story state are generally kept to at most three seconds. A successful render is not creative acceptance.

Our last 10.6-second test: simple vector outlines, one reused room, hard cuts, little actual character action, almost no foreground sound design, basic title styling. It is visibly less richly drawn than B4's painted art; adding grain/contrast will not repair storytelling or acting. The voice is the approved prior recording, not the B4 baseline narrator. Our new opening remains stylized vector art, **not a native B4 sample or fully 3D render**.

## Tools checked (not automatically installed or integrated)

- [Motion Canvas](https://github.com/motion-canvas/motion-canvas): free open-source TypeScript 2D animations and voice synchronization. Good timeline/editor candidate, but needs a working browser and a migration; doesn't generate good acting on its own.
- [Three.js](https://github.com/mrdoob/three.js): MIT-licensed WebGL/WebGPU 3D library; useful for a true 3D scene, camera and lighting if a usable browser/GPU renderer is provisioned. This environment exposed no Blender or Chromium executable when checked; a true 3D production pipeline has not been validated. Current SVG camera layers are 2D, not 3D.
- [Blender](https://github.com/blender/blender): GPL, full 3D pipeline; no executable found here. Do not claim Blender rendering was run.
- [Ossos](https://github.com/sketchpunklabs/ossos): MIT web character animation/IK, possible later 3D rig candidate; not installed, tested, or assumed production-ready.
- [Remotion license](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md): source available, but free commercial eligibility depends on user/entity; cannot describe it as unconditionally free for all. Not used here.
- [Kenney assets](https://kenney.nl/assets/impact-sounds) and bundled B-audio catalog: per-item rights matter. For this opening, selected catalog records are explicitly CC0: `ylmir-rain-1`, `artisticdude-swishes-swish-7`, `kenney-impact-impact-soft-medium-003`. See `audio/CREDITS.md` and `cues.json` for exact usage. Voice is the existing approved narration.

No social-platform scraping or claims of testing every tool. Sound meter results do not replace listening; mobile, headphone, mono and continuous creative playback remain user-review tasks.

## Full story plan keyed to existing narration (not yet produced)

1. 0–6.18: confrontation: raised voice versus controlled reaction; tighter face, then hold steady in a storm. Show the choice, not a floating label.
2. 6.18–14.89: emotion: hand pauses before reacting; the immediate consequence is a conflict de-escalated, avoiding an angry message. Separate close-up, hand, and reaction.
3. 14.89–23.04: listening: two characters across a table, active gesture from speaker, listener gives room and responds deliberately. Avoid generic ear icons.
4. 23.04–33.03: discipline: morning alarm, feet to floor, training motion with contact, then a finished task. Carry character and time-of-day through edits.
5. 33.03–42.42: skill: focused work, a mistake corrected, and a completed piece/first earned money; hand actually touches tools.
6. 42.42–50.88: boundaries: unwanted request, visible pause, measured refusal, the protagonist turns back to his own work; avoid making a minor disagreement into violence.
7. 50.88–60.22: presence: outfit/pose, walking with planted steps and natural eye contact. No promise that clothes make a person superior.
8. 60.22–70.27: payoff: return to the initial confrontation motif, now composed; a final concrete choice expresses self-mastery, not dominance.

For every shot log the starting state, meaningful action, consequence, frame-safe placement, voice/caption alignment, shot and sound cues, and whether a physical listen/creative review occurred. Complete 3-device review and QA before any claim of final quality. Viewer engagement cannot be guaranteed or ethically framed as literal brain control.
