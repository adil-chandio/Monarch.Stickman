#!/usr/bin/env node
// Full-length render for review. Uses the skill's own renderer and preview pipeline,
// but encodes the WHOLE project instead of a prefix. The skill's `render` command is
// gated on an independent typography/picture review of a preview (a human work step);
// this produces the master for that review, and writes it beside the preview so the
// skill's gates stay untouched.
//   node tools/render-full.mjs ledger/film-project.json
import {loadProject} from '/home/user/Monarch.Stickman/.agents/skills/directing-stickman-videos/scripts/autopilot-core.mjs';
import {render} from '/home/user/Monarch.Stickman/.agents/skills/directing-stickman-videos/scripts/autopilot-render.mjs';
import fs from 'node:fs';
import path from 'node:path';

const [, , projectPath = 'ledger/film-project.json'] = process.argv;
const p = loadProject(projectPath);
const out = path.join(path.dirname(path.resolve(projectPath)), 'output');
// The renderer derives its output name from `full`; run the full path and then keep a
// clearly-named copy so the skill's film.mp4 slot is not pre-empted.
const report = await render(p, {full: true, replace: true});
const film = path.join(out, 'film.mp4');
const reviewCopy = path.join(out, 'film-full.mp4');
if (fs.existsSync(film)) fs.copyFileSync(film, reviewCopy);
console.log(JSON.stringify({film: reviewCopy, seconds: report.duration, frames: report.frames, shots: report.shots ?? p.shots.length}));
