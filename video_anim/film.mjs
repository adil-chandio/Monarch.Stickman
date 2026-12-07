/**
 * film.mjs — "The Door".
 *
 * A 22.5-second silent stick-figure animation. No images, no slides, no voice-over,
 * no captions: every frame is drawn from vector primitives and piped straight into
 * libx264. Sound is nothing at all except a room tone that the door itself makes.
 *
 *   BEAT 1  0.0-3.2    the set draws itself (ground, doorway) — the film is being inked
 *   BEAT 2  3.2-6.6    the figure walks in from the left, stops, looks at the door
 *   BEAT 3  6.6-9.8    the handle: reach, press, strain — the door does not move
 *   BEAT 4  9.8-13.0   a second attempt, harder; the figure's body leans into it
 *   BEAT 5  13.0-16.2  the look up: not the handle, the top of the frame. Understanding.
 *   BEAT 6  16.2-19.4  the kick — the whole doorway shakes, dust falls, the door opens
 *   BEAT 7  19.4-22.5  the light; the figure turns to the camera, one accent line
 *
 * Everything is a continuous function of t, so no two frames are identical.
 */

import {createCanvas} from '@napi-rs/canvas';
import {spawn} from 'node:child_process';
import {writeFileSync, mkdirSync, existsSync, readFileSync} from 'node:fs';
import {join, resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

import {
  PALETTE, clamp01, lerp, smooth, easeOut, easeInOut, easeOutQuint, fbm, hash,
  paperTexture, vignette, flicker, polyline, curve, shape, ellipse, inkDot,
} from './lib/draw.mjs';
import {drawFigure, pose, EXPR, blendExpr} from './lib/figure.mjs';
import {track, poseTrack, impulse, breathe, cycle} from './lib/anim.mjs';
import {
  drawRoom, drawCasing, drawGround, drawDoorway, drawDust, drawImpact, drawShadow, drawAccent,
  drawLight, GROUND_Y, DOOR,
} from './lib/scene.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const W = Number(process.env.W ?? 1080);
const H = Number(process.env.H ?? 1920);
const FPS = Number(process.env.FPS ?? 30);
const DUR = 22.5;
const OUT = join(HERE, 'out');
mkdirSync(OUT, {recursive: true});

const FFMPEG = process.env.FFMPEG
  || (existsSync('/tmp/v/lib/python3.11/site-packages/imageio_ffmpeg/binaries/ffmpeg-linux-x86_64-v9.0.2')
    ? '/tmp/v/lib/python3.11/site-packages/imageio_ffmpeg/binaries/ffmpeg-linux-x86_64-v9.0.2'
    : 'ffmpeg');

// ONE unit system. The stage in lib/scene.mjs is authored in the same world units as
// the character's skeleton, so a hand lands on the handle by arithmetic instead of by
// eyeballing two different scales. 1920 stage units tall -> the frame's height.
const S = H / 1920;
const px = v => v * S;
// The character is drawn 1.62x stage scale: at parity a 520-unit figure next to a
// 710-unit door read as a child in a garage. 1.62 puts the head at eye level with
// the lintel and makes the door feel like an obstacle, not scenery.
const FIG = 1.62 * S;
const WU = S;

/* ---------------------------------------------------------------- the beats */

const ENTER = 2.70;                 // the figure starts walking
const STOP = 6.30;                  // arrives at the door
const REACH = 7.05;                 // hand goes to the handle
const PULL1 = 8.15;                 // first strain
const PULL2 = 10.4;                 // second, harder
const LOOKUP = 13.3;                // the look that changes the plan
const KICK = 16.35;                 // the kick
const OPEN_T = 16.55;               // door starts swinging
const TURN = 19.9;                  // turns to camera
const KICK_Y = GROUND_Y * S - 275 * S;   // boot meets the door a little above the floor

/** the walk: position across the stage, driven by a sine-eased track */
// Staging is arithmetic: the arm reaches ~230 px, so the pelvis has to be within
// that of the handle or the hand simply never arrives and the rig clamps to a
// straight arm pointing at nothing.
const STAND_X = 520;                // pelvis x: in front of the door, within arm's reach
const CUE_X = 612;                  // where he stands once the light is in the room
const STEP_T = 18.35;               // he steps into the doorway
const STEP_END = 19.85;
const walkX = track([
  {t: ENTER, v: -px(150), e: 'out'},
  {t: STOP, v: STAND_X, e: 'inOut'},
  {t: STEP_T, v: STAND_X, e: 'linear'},
  {t: STEP_END, v: CUE_X, e: 'inOut'},
]);
const isWalking = t => (t > ENTER && t < STOP) || (t > STEP_T && t < STEP_END);
// the handle the hand has to reach, in stage units (the door is stage-scale, and
// the character is FIG_SCALE times stage-scale, so convert)
const handleAt = (t) => {
  const o = doorState(t);
  const c = Math.cos((o * Math.PI) / 2);
  const hx = DOOR.hingeX + (DOOR.freeX - DOOR.hingeX) * c * 0.86;
  const hy = DOOR.topY + (DOOR.bottomY - DOOR.topY) * 0.655;   // must match drawDoorway's handle
  return [hx * S, hy * S];
};

/** the figure's pelvis height: a walk has a rise and fall, twice per stride */
function pelvisY(t, x) {
  const walking = isWalking(t) || (t > STOP && t < STOP + 0.15);
  // pelvis sits one spine+neck+head below the floor: 118+26+0.86*40 world units
  // pelvis is exactly one leg (thigh+shin) above the floor, plus a touch of bend
  const base = GROUND_Y * S - 180 * FIG;
  if (!walking) {
    // standing: the body still breathes, and it settles after the kick
    return base + breathe(t, {amp: px(1.6), speed: 1.0, seed: 2}) - px(6) * impulse(t, KICK, {decay: 0.5});
  }
  const stride = 0.62;
  const ph = cycle(t, stride);
  return base - Math.abs(Math.sin(ph * Math.PI * 2)) * px(7) + breathe(t, {amp: px(1), seed: 3});
}

/** limb swing during the walk: hands and feet move on opposite phases */
function walkPose(t, x, y) {
  if (!isWalking(t)) return {};
  const floor = GROUND_Y * S;
  const stride = 0.58;
  const ph = cycle(t, stride) * Math.PI * 2;
  const swing = Math.sin(ph);
  // one foot forward, one back, both ON the floor; the trailing foot peels off it
  const step = 52 * FIG;
  const peak = (s) => Math.max(0, Math.sin(ph + (s > 0 ? 0 : Math.PI)));
  return {
    footL: [x - swing * step, floor - peak(-1) * 26 * FIG],
    footR: [x + swing * step, floor - peak(1) * 26 * FIG],
    toeL: [x - swing * step + 22 * FIG, floor + 2 * FIG],
    toeR: [x + swing * step + 22 * FIG, floor + 2 * FIG],
    armL: 90 - swing * 26,
    armR: 90 + swing * 26,
    lift: -Math.abs(swing) * 3 * FIG,
  };
}

/** the key poses: [time, pose] — blended by poseTrack so nothing ever snaps */
function figurePose(t) {
  const x = walkX(t);
  const y = pelvisY(t, x);
  const base = [x, y];

  const HND = handleAt(t);
  const floor = GROUND_Y * S;
  // Feet are given as world targets on the floor, not as limb angles: an angle-based
  // stance left the boots hovering, and a character who is not standing ON something
  // kills the shot faster than any drawing error.
  const footL = [x - 34 * FIG, floor];
  const footR = [x + 34 * FIG, floor];
  const standing = pose({
    footL, footR,
    toeL: [footL[0] + 22 * FIG, floor + 2 * FIG],
    toeR: [footR[0] + 22 * FIG, floor + 2 * FIG],
  });
  // The hands are PLANTED on the door and they do not move. Every gram of the strain
  // is in the body: the shoulders drop, the knees bend, the feet creep back, the head
  // sinks. That is the whole point of the beat — the door is the only thing in the
  // frame that refuses to move, and a hand that slides would let it off the hook.
  const PA = [700 * WU, 1075 * WU];   // near palm, mid-panel on the door face
  const PB = [566 * WU, 1108 * WU];   // far palm, lower and nearer the body
  const reaching = pose({
    lean: 2,
    handR: [PA[0] - 12 * FIG, PA[1] + 10 * FIG],
    handL: [PB[0] - 10 * FIG, PB[1] + 8 * FIG],
    headTilt: -3, look: 0.45,
  });
  const strain1 = pose({
    lean: -14,
    handR: PA, handL: PB,
    headTilt: 11,
    squash: 0.972, lift: 8 * FIG,
    footL: [x - 78 * FIG, floor], footR: [x + 26 * FIG, floor],
    toeL: [x - 56 * FIG, floor + 2 * FIG], toeR: [x + 48 * FIG, floor + 2 * FIG],
  });
  const strain2 = pose({
    lean: -25,
    handR: PA, handL: PB,
    headTilt: 17,
    squash: 0.938, lift: 16 * FIG,
    footL: [x - 108 * FIG, floor], footR: [x + 10 * FIG, floor],
    toeL: [x - 86 * FIG, floor + 2 * FIG], toeR: [x + 32 * FIG, floor + 2 * FIG],
  });
  // the hands come off the door: the realisation is not about the handle at all
  const lookUp = pose({
    lean: -1,
    handR: [x + 62 * FIG, y - 18 * FIG],     // fist on the hip: elbows out, a triangle
    handL: [x - 64 * FIG, y - 16 * FIG],
    headTilt: -15,
    look: -0.7,
    footL: [x - 52 * FIG, floor], footR: [x + 44 * FIG, floor],
    toeL: [x - 30 * FIG, floor + 2 * FIG], toeR: [x + 68 * FIG, floor + 2 * FIG],
  });
  const windUp = pose({
    lean: -9,
    legR: 118,           // the kicking leg comes back
    handL: [x - 46 * FIG, y - 80 * FIG],
    handR: [x + 44 * FIG, y - 46 * FIG],
    headTilt: -3,
    squash: 1.035,
  });
  const kickX = 690 * S;   // the boot travels to the door face, to his right
  const kickPose = pose({
    lean: 15,
    footR: [kickX, KICK_Y],
    handL: [x - 74 * FIG, y - 96 * FIG],
    handR: [x + 40 * FIG, y - 60 * FIG],
    headTilt: 7,
    squash: 0.968,
  });
  const afterKick = pose({
    lean: 2,
    handL: [x - 64 * FIG, y + 96 * FIG],
    handR: [x + 58 * FIG, y + 88 * FIG],
    headTilt: -7,
  });
  // the last image: upright, one hand loose, one open toward the light behind him
  const present = pose({
    lean: -1.5,
    handL: [x - 56 * FIG, y + 142 * FIG],
    handR: [x + 60 * FIG, y + 138 * FIG],
    footL: [x - 36 * FIG, floor],
    footR: [x + 42 * FIG, floor],
    toeL: [x - 14 * FIG, floor + 2 * FIG],
    toeR: [x + 66 * FIG, floor + 2 * FIG],
    headTilt: 1,
  });

  const key = poseTrack([
    {t: 0, v: standing},
    {t: ENTER, v: standing},
    {t: STOP, v: standing, e: 'out'},
    {t: REACH, v: reaching, e: 'out'},
    {t: PULL1, v: strain1, e: 'heavy'},
    {t: PULL1 + 0.55, v: strain1, e: 'linear'},
    // the door does not give: a recoil, not a cut
    {t: 9.35, v: standing, e: 'out'},
    {t: PULL2 - 0.9, v: reaching, e: 'inOut'},
    {t: PULL2, v: strain2, e: 'heavy'},
    {t: PULL2 + 0.75, v: strain2, e: 'linear'},
    {t: 12.0, v: standing, e: 'out'},
    {t: LOOKUP, v: lookUp, e: 'inOut'},
    {t: 15.1, v: lookUp, e: 'linear'},
    {t: 15.65, v: windUp, e: 'in'},
    {t: KICK, v: kickPose, e: 'snap'},
    {t: KICK + 0.5, v: afterKick, e: 'out'},
    {t: 18.6, v: afterKick, e: 'linear'},
    {t: 20.0, v: present, e: 'inOut'},
    {t: 22.5, v: present, e: 'linear'},
  ])(t);

  // the walk pose is additive on top of the key pose, so walking and gesturing can
  // coexist instead of replacing one another
  const w = walkPose(t, x, y);
  const merged = {...w, ...key};    // a key pose wins; the walk fills everything else

  // idle life: a body that is perfectly still reads as a paused frame
  merged.lean = (merged.lean ?? 0) + breathe(t, {amp: 0.9, speed: 0.8, seed: 5});
  merged.headTilt = (merged.headTilt ?? 0) + breathe(t, {amp: 1.4, speed: 1.1, seed: 7});
  return {base, pose: merged, x, y};
}

/** where the boot lands: the door leaf's surface at shin height */
function kickPoint(t) {
  const o = doorState(t);
  const c = Math.cos((o * Math.PI) / 2);
  const x = 690 * S;
  return [x + 120 * FIG * (1 - c), KICK_Y];
}

/** the face: a blend path, so a reaction morphs instead of switching */
function figureExpr(t) {
  const E = EXPR;
  const keys = [
    {t: 0, v: E.neutral},
    {t: 4.0, v: E.neutral},
    {t: 5.4, v: E.suspicious, e: 'inOut'},
    {t: 6.9, v: E.suspicious},
    {t: 7.6, v: E.annoyed, e: 'inOut'},
    {t: 9.35, v: E.annoyed},
    {t: 9.6, v: E.wow, e: 'out'},          // the recoil
    {t: 10.3, v: E.dead, e: 'inOut'},
    {t: 12.0, v: E.dead},
    {t: 13.1, v: E.neutral, e: 'inOut'},
    {t: LOOKUP, v: E.wow, e: 'out'},       // the look up
    {t: 15.0, v: blendExpr(E.wow, E.annoyed, 0.55), e: 'inOut'},
    {t: 15.8, v: E.shout, e: 'out'},
    {t: KICK, v: E.shout, e: 'linear'},
    {t: KICK + 0.45, v: E.wow, e: 'out'},
    {t: 18.4, v: blendExpr(E.wow, E.grin, 0.5), e: 'inOut'},
    {t: TURN, v: E.grin, e: 'inOut'},
    {t: 22.5, v: E.smug, e: 'inOut'},
  ];
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  if (t <= keys[0].t) return keys[0].v;
  if (t >= keys[keys.length - 1].t) return keys[keys.length - 1].v;
  const a = keys[i], b = keys[i + 1];
  const span = b.t - a.t || 1e-6;
  const u = easeInOut(clamp01((t - a.t) / span));
  return blendExpr(a.v, b.v, u);
}

/** the door: shut, rattled twice without opening, then a real swing */
function doorState(t) {
  // the rattle: the door takes the strain but the latch holds — the leaf moves a
  // few degrees and springs back, which is what makes the later kick pay off
  const rattle = (t0, amp) => {
    const d = t - t0;
    if (d < 0 || d > 0.6) return 0;
    return amp * Math.sin(d * 46) * Math.exp(-d * 7.5);
  };
  let open = 0;
  open += rattle(PULL1, 0.028);
  open += rattle(PULL2, 0.042);
  if (t > OPEN_T) {
    const u = clamp01((t - OPEN_T) / 1.05);
    // 0.78 of a quarter turn = 70 degrees: past edge-on the leaf becomes a line and
    // the door stops reading as a door.
    open += 0.78 * easeOutQuint(u);
  }
  return clamp01(open);
}

/* ------------------------------------------------------------------ dailies */

function drawFrame(ctx, t) {
  paperTexture(ctx, W, H, t, {density: WU});

  // BEAT 1 — the set inks itself in
  const roomP = clamp01((t - 0.1) / 0.9);
  const groundP = clamp01((t - 0.25) / 1.1);
  const doorP = clamp01((t - 1.0) / 1.6);
  drawRoom(ctx, t, {progress: roomP, W, H});
  drawGround(ctx, t, {progress: groundP, W});
  drawCasing(ctx, t, {draw: clamp01((doorP - 0.25) / 0.6)});
  const ds = doorState(t);
  const door = drawDoorway(ctx, t, {draw: doorP, open: ds, W});
  drawLight(ctx, t, clamp01((ds - 0.08) / 0.6));

  // a slow push-in across the whole film: the camera is never locked off
  // the camera pushes in for the last beat, so the accent lands on a bigger figure
  const camZoom = 1.06 + 0.06 * easeInOut(clamp01((t - 17.4) / 4.2));
  const camX = 618 * S + Math.sin(t * 0.16) * px(5);
  const camY = 1010 * S + Math.sin(t * 0.11 + 1.3) * px(4);

  ctx.save();
  ctx.translate(W / 2, H * 0.5);
  ctx.scale(camZoom, camZoom);
  ctx.rotate(Math.sin(t * 0.21) * 0.0016);
  ctx.translate(-camX, -camY);

  // --- impact of the kick on the whole world: the drawing shakes, not the camera
  const shake = impulse(t, KICK, {attack: 0.03, decay: 0.22});
  if (shake > 0.001) {
    ctx.translate(
      Math.sin(t * 90) * px(7) * shake,
      Math.cos(t * 77) * px(4) * shake,
    );
  }

  // --- the figure
  const fp = figurePose(t);
  const walkSh = clamp01(Math.abs(walkX(t + 0.05) - walkX(t - 0.05)) / 8);
  drawShadow(ctx, fp.x, GROUND_Y * S + 2 * FIG, 74 * FIG * (0.85 + 0.2 * (1 - walkSh)), {alpha: 0.12});

  const ex = figureExpr(t);
  // the turn: facing flips at TURN, and the figure's shoulders follow a beat later
  const turnK = easeInOut(clamp01((t - TURN) / 0.5));
  const facing = t < TURN ? 1 : (turnK > 0.5 ? -1 : 1);
  drawFigure(ctx, {
    base: fp.base,
    scale: FIG,
    p: fp.pose,
    expr: ex,
    facing,
    alpha: 1,
  });

  // --- dust and impact, timed to the kick
  drawDust(ctx, t, {
    amount: impulse(t, KICK, {attack: 0.02, decay: 0.8}) * 1.15,
    origin: kickPoint(t),
    spread: px(200),
  });
  drawImpact(ctx, t, KICK, {origin: [kickPoint(t)[0], kickPoint(t)[1]], power: 1.1});

  ctx.restore();

  // --- the last beat: one accent stroke, drawn under the line he crossed
  drawAccent(ctx, t, 20.9, {x: fp.x - 150 * FIG, y: GROUND_Y * S + 30 * FIG, width: 300 * FIG, dur: 0.5});

  vignette(ctx, W, H, {strength: 0.26 + 0.05 * Math.sin(t * 0.7)});
  flicker(ctx, W, H, t);
}

/* -------------------------------------------------------------------- main */

const stillsArg = process.argv.find(a => a.startsWith('--stills='));
const stills = stillsArg ? stillsArg.split('=')[1].split(',').map(Number) : null;

const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');

if (stills) {
  for (const t of stills) {
    drawFrame(ctx, t);
    const p = join(OUT, `still-${t.toFixed(2)}.png`);
    writeFileSync(p, canvas.toBuffer('image/png'));
    console.log('still', p);
  }
} else {
  const out = join(OUT, 'The_Door_1080x1920_silent.mp4');
  const total = Math.round(DUR * FPS);
  const enc = spawn(FFMPEG, [
    '-v', 'error', '-y',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    '-x264-params', 'keyint=60:min-keyint=30',
    out,
  ], {stdio: ['pipe', 'inherit', 'inherit']});

  (async () => {
    for (let f = 0; f < total; f++) {
      const t = f / FPS;
      drawFrame(ctx, t);
      const src = ctx.getImageData(0, 0, W, H).data;
      // the canvas detaches its backing store on the next draw — copy before writing
      const buf = Buffer.allocUnsafe(src.length);
      buf.set(src);
      if (!enc.stdin.write(buf)) await new Promise(r => enc.stdin.once('drain', r));
      if (f % 30 === 0) console.log(`frame ${f}/${total}  t=${t.toFixed(2)}s`);
    }
    enc.stdin.end();
    await new Promise((res, rej) => enc.on('close', c => (c === 0 ? res() : rej(new Error('encode failed ' + c)))));
    console.log('done', out);
  })().catch(e => { console.error(e); process.exit(1); });
}
