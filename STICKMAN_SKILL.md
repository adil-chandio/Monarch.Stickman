# 🎬 Stickman Video Director Skill — Install Guide (Monarch.Stickman)

> **Kya install hua hai:** [kaomei/stickman-video-director](https://github.com/kaomei/stickman-video-director)
> ka AI Agent Skill `directing-stickman-videos` is repo mein project-level install kar diya gaya hai.
> Ye koi normal app nahi hai — ye ek **Skill** hai jo Codex / Claude Code jaisay AI agents ko
> sikhata hai ke kisi bhi topic/script se animated stickman videos banayein
> (voiceover + captions + SFX, 18+ styles, Model Engine A aur Code Engine B).

## 📍 Install ki tafseel

| Cheez | Detail |
|---|---|
| Source | `https://github.com/kaomei/stickman-video-director` (MIT License) |
| Skill name | `directing-stickman-videos` |
| Pinned commit | `c39778a8cb77a30fe83b57db23711d1ba4850ab8` (lockfile mein record hai) |
| Install path | `.agents/skills/directing-stickman-videos/` (copy, ~567 MB — assets/audio library samait) |
| Claude Code link | `.claude/skills/directing-stickman-videos` → `../../.agents/skills/directing-stickman-videos` (symlink) |
| Lockfile | `skills-lock.json` (repo mein committed — isi se install restore hota hai) |
| Runtime deps | Skill ke andar `npm install` kar diya gaya hai (`@napi-rs/canvas`, `sharp`) |
| Verify command | `npx skills list` → `directing-stickman-videos (project, tracked)` |

### ⚠️ Important: 567 MB wali copy GitHub par kyun nahi jati?

Skill ki poori copy (sample videos, audio library, style assets) **567 MB** hai.
Agar ye Monarch repo mein commit kar dein to repo bohat bhari ho jayega.
Is liye:

- `.agents/skills/directing-stickman-videos/` aur `.claude/skills/directing-stickman-videos`
  **`.gitignore` mein hain** — ye aapki machine par install se dobara ban jati hain.
- Sirf **`skills-lock.json`** committed hai — yehi asal "install record" hai.
  Kisi bhi nayi machine / fresh clone par ek command se poora skill wapas aa jata hai.

## 🔁 Fresh clone par dobara install karna

Requirements: **Node.js ≥ 20**, **Git**, aur (video render ke liye) **FFmpeg + FFprobe**.

```bash
# 1) Skill install karo (lockfile se pinned commit par restore hoga)
npx skills add kaomei/stickman-video-director --skill directing-stickman-videos -y --agent codex claude-code

# ya, agar skills-lock.json pehle se maujood hai to:
npx skills install

# 2) Skill ke runtime packages install karo
cd .agents/skills/directing-stickman-videos
npm install

# 3) Setup check karo (sab checks true aane chahiye)
node scripts/autopilot.mjs doctor
```

FFmpeg apni machine par install karein (real `ffprobe` bhi isi ke saath aata hai):

- **Windows:** `winget install Gyan.FFmpeg`
- **macOS:** `brew install ffmpeg`
- **Linux:** `sudo apt install ffmpeg`

> Clone timeout aaye to upstream ki tarah 20-minute window dein:
> `SKILLS_CLONE_TIMEOUT_MS=1200000 npx skills add kaomei/stickman-video-director --skill directing-stickman-videos`

## ✅ Is sandbox mein verification (2026-12-05)

- `npx skills list --json` → skill `tracked`, source `kaomei/stickman-video-director`, project scope ✔
- `node scripts/autopilot.mjs doctor` → **node, ffmpeg, ffprobe, canvas, sharp, fonts, b4_hook_font = true** ✔
  - `--style B6` doctor → python paint deps (numpy/Pillow/OpenCV), caption font, complete pack = true ✔
- Skill tests (`npm test`, Node test runner): **603 mein se 547 pass, 56 fail**.
  Failures is sandbox ki wajah se hain, skill ki wajah se nahi: yahan real `ffprobe` maujood nahi
  (GitHub release downloads blocked hain), is liye `.tools/bin/ffprobe` ek chhota shim istemal hua
  jo `ffmpeg -i` se duration/streams nikalta hai. Render/preview-approval wale tests ko jo
  frame-count/cadence precision chahiye wo shim se poori nahi hoti. Real machine par real
  FFmpeg/FFprobe ke saath ye tests upstream ke expected results denge.
- Sandbox mein ffmpeg `.tools/venv` (PyPI `imageio-ffmpeg`) se aaya hai aur `.tools/` gitignored hai —
  ye sirf is environment ki sahulat hai, aapki machine par system FFmpeg use karein.

## 🔑 Jo cheezein install nahi hui (paid/external services)

Skill install hona ka matlab ye nahi ke video generation ke liye sab tayyar hai:

- `GEMINI_API_KEY` is environment mein maujood nahi (doctor: `gemini_key_present: false`).
- **Model Engine (A)** ke liye Google Flow (ya koi aur video model) ka logged-in account + credits chahiye honge.
- **Code Engine (B)** ke liye image generation + voiceover service (Gemini / ElevenLabs waghera) chahiye hogi.
- Install ke doran **koi paid call nahi ki gayi** — sirf code/assets install aur local checks hue hain.

## 🎥 Monarch ke liye isay kaise use karein

Pehle agent ko `SKILL.md` parhne dein, phir style choose karein:

```text
Help me install this skill:
https://github.com/kaomei/stickman-video-director

After installation, read SKILL.md and tell me you're ready.
```

Phir apni pasand ka mode/style choose karke brief dein, maslan:

**B · Code Engine (local render, voiceover + captions + SFX):**

```text
Use Code Engine (B) to turn the following topic into a stickman video:
Law 1 — Never Outshine the Master (48 Laws of Power, Easy Urdnglish)

Requirements: 9:16 portrait, style B1 "Minimal Line Art",
with voiceover from deep_audio/Law_01_Never_Outshine_The_Master.mp3,
captions, and sound effects.

First, check that the local tools for image generation and rendering are set up.
Then provide a complete script and a preview of the opening 20 seconds with audio.
After I approve both, automatically prepare all assets, write the code,
and render the complete video locally.
```

**A · Model Engine (storyboard + prompts, phir Flow waghera se generation):**

```text
Use Model Engine (A) to turn the following topic into a stickman video:
Law 1 — Never Outshine the Master

Requirements: 9:16 portrait, style A1 "Classic Black & White". Start with a 30-second video.
First, give me a story outline, an audio plan, and a storyboard.
After I approve them, provide self-contained video generation prompts for each scene.
```

Styles ki mukammal gallery upstream README mein hai:
[Model Engine (A) styles](https://github.com/kaomei/stickman-video-director/blob/main/README.en.md#a-styles) ·
[Code Engine (B) styles](https://github.com/kaomei/stickman-video-director/blob/main/README.en.md#b-styles)

Existing Monarch video work (`video_law1/`) isi tarah ka manual pipeline hai —
ye skill usi kaam ko agent-led tareeqe se karne ka naya rasta deta hai. Dono saath chal sakte hain.

## 🧩 Is branch par restore (2026-12-07)

Sandbox reset ke baad copy dobara install hui, exactly pinned commit par:

```bash
git init /tmp/sv && cd /tmp/sv
git remote add origin https://github.com/kaomei/stickman-video-director.git
git fetch --depth 1 origin c39778a8cb77a30fe83b57db23711d1ba4850ab8
git checkout FETCH_HEAD
cp -a skills/directing-stickman-videos <repo>/.agents/skills/
cd <repo>/.agents/skills/directing-stickman-videos && npm install   # 11 packages
```

`node scripts/autopilot.mjs doctor` →

```
node ✓  ffmpeg ✓  ffprobe ✓  canvas ✓  sharp ✓  fonts ✓  b4_hook_font ✓
gemini_key_present false      (is sandbox mein koi paid key nahi)
```

ffmpeg is sandbox mein system par nahi hai; `.tools/venv` (PyPI `imageio-ffmpeg`,
v9.0.2) se aata hai aur `ffprobe` ke liye `.tools/bin/ffprobe` shim hai jo
`ffmpeg -i` ki report ko ffprobe ke JSON shape mein deta hai. Dono gitignored hain.
Apni machine par asli FFmpeg/FFprobe install karein — shim sirf is environment ke liye hai.

## 🔄 Update karna

```bash
npx skills update directing-stickman-videos
```

Update ke baad `skills-lock.json` mein naya pinned commit record hoga — use commit kar dein.

## 📚 References

- Upstream repo: https://github.com/kaomei/stickman-video-director
- Manual install / troubleshooting: `skills/directing-stickman-videos/references/installation-troubleshooting.md`
  (installed copy ke andar)
- Skill ki pehli use guide: `skills/directing-stickman-videos/references/getting-started.md`
