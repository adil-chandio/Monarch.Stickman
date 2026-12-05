'use strict';
/* B5 new story: "How to Make a Powerful Personality as a Man" — native 9:16 (720x1280).
   Authored from the Mei event-relay grammar: every scene is a semantic relay
   (burst -> contact -> consequence -> payoff), never a static illustration.
   Layout mirrors the approved landscape sample scaled to portrait:
   headline top-left, kicker top-right, stage clip x35..615 y210..1120,
   chunk badge bottom-left. All timing anchors are the approved narration. */
const art = require('./runtime/b5-art-kit.cjs');
const {INK, RED, PAPER, WHITE, COFFEE, TAN, P, C, G, L, clamp, mix} = art;
const GRAY = '#858079', SUBINK = '#5A564F';
const E = art.E;

const q = (t, a, b, e = 'out') => E[e](clamp((t - a) / (b - a)));
const pulse = (t, c, w) => Math.exp(-Math.pow((t - c) / w, 2));
const n = v => Math.round(v * 100) / 100;

function burst(x, y, r, t, seed = 0, color = RED) {
  let s = '';
  for (let i = 0; i < 10; i++) {
    const a = (i * 36 + seed) * Math.PI / 180;
    const r1 = r * .71, r2 = r * (1 + .1 * Math.sin(i * 2));
    s += P(`M${n(x + Math.cos(a) * r1)} ${n(y + Math.sin(a) * r1)}L${n(x + Math.cos(a) * r2)} ${n(y + Math.sin(a) * r2)}`, 7, 'none', color);
  }
  return s;
}
function rays(t, a, b, x, y, r) {
  const u = q(t, a, a + .11), tail = 1 - q(t, b, b + .18);
  return G(x, y, 1, 0, burst(0, 0, r * u, t), tail);
}
function arrow(x1, y, x2, p = 1, color = RED) {
  const x = mix(x1, x2, p);
  return P(`M${x1} ${y}H${n(x)}`, 8, 'none', color) +
    (p > .9 ? P(`M${n(x - 18)} ${y - 15}L${n(x)} ${y}L${n(x - 18)} ${y + 15}`, 8, 'none', color) : '');
}
/* FK stick actor in the kit's whole-pose family (NORMAL rig proportions). */
function FK(p, A, B, a, b) {
  a *= Math.PI / 180; b *= Math.PI / 180;
  const m = {x: p.x + Math.cos(a) * A, y: p.y + Math.sin(a) * A};
  return [p, m, {x: m.x + Math.cos(b) * B, y: m.y + Math.sin(b) * B}];
}
function actorSVG(o = {}) {
  const {x = 0, y = 0, s = 1, r = 0, mood = 'calm', look = 0, arms = 'cross', legs = 'stand', headTilt = 0, phase = 0} = o;
  const hip = {x: 0, y: 0}, sh = {x: 0, y: -115 * s}, neck = {x: 0, y: -130 * s};
  let legL, legR;
  if (legs === 'walk') {
    const sw = Math.sin(phase) * 26;
    legL = FK(hip, 80 * s, 80 * s, 112 + sw, 88 - sw * .4);
    legR = FK(hip, 80 * s, 80 * s, 68 - sw, 92 + sw * .4);
  } else if (legs === 'sit') {
    legL = FK(hip, 80 * s, 80 * s, 0, 90); legR = FK({x: -8 * s, y: 0}, 80 * s, 80 * s, 13, 90);
  } else if (legs === 'pushup') {
    legL = FK(hip, 80 * s, 80 * s, 178, 168); legR = FK(hip, 80 * s, 80 * s, 186, 174);
  } else {
    legL = FK(hip, 80 * s, 80 * s, 112, 88); legR = FK(hip, 80 * s, 80 * s, 68, 92);
  }
  let armL, armR;
  if (arms === 'cross') {
    armL = FK(sh, 86 * s, 84 * s, 150, 96); armR = FK(sh, 86 * s, 84 * s, 30, 84);
  } else if (arms === 'stop') {
    armL = FK(sh, 86 * s, 84 * s, 135, 92); armR = FK(sh, 86 * s, 84 * s, -30, -50);
  } else if (arms === 'thumbs') {
    armL = FK(sh, 86 * s, 84 * s, 135, 92); armR = FK(sh, 86 * s, 84 * s, -60, -80);
  } else if (arms === 'pushup') {
    armL = FK(sh, 86 * s, 84 * s, 88, 96); armR = FK(sh, 86 * s, 84 * s, 92, 100);
  } else if (arms === 'carry') {
    armL = FK(sh, 86 * s, 84 * s, 140, 96); armR = FK(sh, 86 * s, 84 * s, 76, 88);
  } else { // down
    armL = FK(sh, 86 * s, 84 * s, 135, 92); armR = FK(sh, 86 * s, 84 * s, 45, 88);
  }
  let sSvg = L(legL, 18 * s) + L(legR, 18 * s) + L([hip, neck], 18 * s) + L(armL, 18 * s) + L(armR, 18 * s);
  const gaze = clamp(look, -1, 1) * 12 * s;
  const head = C(0, 0, 60 * s, WHITE, 11 * s) + C(-22 * s + gaze, -5 * s, 7 * s) + C(22 * s + gaze, -5 * s, 7 * s);
  let mouth;
  if (mood === 'shock') mouth = C(0, 27 * s, 10 * s, WHITE, 5 * s);
  else if (mood === 'firm') mouth = P(`M${-18 * s} ${25 * s}L${18 * s} ${25 * s}`, 7 * s);
  else if (mood === 'sad') mouth = P(`M${-21 * s} ${35 * s}Q0 ${19 * s} ${21 * s} ${35 * s}`, 7 * s);
  else mouth = P(`M${-21 * s} ${20 * s}Q0 ${39 * s} ${21 * s} ${20 * s}`, 7 * s);
  sSvg += G(0, -195 * s, 1, headTilt, head + mouth);
  return G(x, y, 1, r, sSvg);
}
function crown(x, y, s = 1, rot = 0, opacity = 1) {
  const body = P(`M-62 28L-58 -26L-28 8L0 -40L28 8L58 -26L62 28Z`, 8, '#E9A820') +
    C(-58, -30, 8, RED) + C(0, -44, 9, RED) + C(58, -30, 8, RED) +
    P('M-58 14H58', 5, 'none', RED);
  return G(x, y, s, rot, body, opacity);
}
function alarmClock(x, y, s, rot, ring) {
  let b = P('M-52 44Q-58 -44 0 -52Q58 -44 52 44Q44 62 0 62Q-44 62 -52 44Z', 9, WHITE) +
    P('M-34 -44L-52 -66M34 -44L52 -66', 10) +
    C(-20, -56, 10, TAN) + C(20, -56, 10, TAN) +
    P('M0 -6V-30M0 -6L18 8', 7) + C(0, -6, 5);
  if (ring > 0) {
    b += P('M-78 -34Q-92 -6 -78 22M78 -34Q92 -6 78 22', 6, 'none', RED);
    b += P('M-96 -52Q-118 -6 -96 46M96 -52Q118 -6 96 46', 5, 'none', RED);
  }
  return G(x, y, s, rot, b);
}
function calendar(x, y, s, rot, checks) {
  let b = P('M-70 -52H70V58H-70Z', 9, WHITE) + P('M-70 -52H70V-28H-70Z', 0, RED) +
    P('M-40 -64V-44M0 -64V-44M40 -64V-44', 7);
  for (let i = 0; i < 6; i++) {
    const cx = -48 + (i % 3) * 48, cy = -8 + Math.floor(i / 3) * 38;
    if (i < checks) b += P(`M${cx - 12} ${cy + 2}L${cx - 3} ${cy + 12}L${cx + 14} ${cy - 10}`, 7, 'none', RED);
    else b += C(cx, cy + 2, 4, GRAY);
  }
  return G(x, y, s, rot, b);
}
function briefcase(x, y, s, rot) {
  return G(x, y, s, rot,
    P('M-58 -30H58V38H-58Z', 9, TAN) + P('M-58 -30H58V-8H-58Z', 0, COFFEE) +
    P('M-24 -30V-48H24V-30', 8) + P('M-14 4H14V18H-14Z', 6, WHITE));
}
function coinJar(x, y, s, rot, coins) {
  let b = P('M-34 -52H34L28 52H-28Z', 8, WHITE) + P('M-34 -52H34', 8, 'none', TAN);
  for (let i = 0; i < coins; i++) {
    b += C(-14 + (i % 3) * 14, 34 - Math.floor(i / 3) * 22, 11, '#E9A820', 4);
  }
  return G(x, y, s, rot, b);
}
function lapTop(x, y, s, rot, open) {
  const screenH = 132 * open;
  let b = P('M-66 26H66L76 44H-76Z', 9, WHITE) + P('M-52 32H52', 5, 'none', GRAY);
  if (open > .02) {
    const lean = 14 * open;
    b += P(`M-55 24L${-55 - lean} ${24 - screenH}L${65 - lean} ${24 - screenH}L65 24Z`, 8, WHITE);
    b += P(`M-44 16L${-44 - lean} ${16 - screenH + 12}L${54 - lean} ${16 - screenH + 12}L54 16Z`, 5, 'none', RED);
  }
  return G(x, y, s, rot, b);
}
function door(x, y, s, close) {
  const w = mix(150, 330, close);
  let b = P('M-190 230V-230H190V230', 9, 'none', TAN) +
    P(`M-170 230V-210H${-170 + w}V230Z`, 8, TAN) +
    C(-170 + w - 26, 10, 11, INK) +
    P(`M${-170 + w} 10H${-170 + w + 30}`, 10, 'none', RED);
  return G(x, y, s, 0, b);
}
function earGraphic(x, y, s, rot, opacity) {
  const b = P('M-30 -52Q34 -58 40 -6Q44 34 8 50Q-26 62 -36 30Q-44 6 -24 -8Q-42 -26 -30 -52Z', 10, WHITE) +
    P('M-14 -28Q18 -30 18 2Q18 26 -4 30', 8, 'none', TAN);
  return G(x, y, s, rot, b, opacity);
}
function podium(x, y, s, rise) {
  const h = 120 * rise;
  return G(x, y, s, 0,
    P(`M-150 0H150`, 12, 'none', TAN) +
    P(`M-110 0V${-h}H110V0`, 9, WHITE) +
    P(`M-110 ${-h}H110`, 9, 'none', RED));
}
function flag(x, y, s, unfurl) {
  const w = 130 * unfurl;
  return G(x, y, s, 0,
    P('M0 120V-90', 10) +
    P(`M0 -90H${n(w)}L${n(w * .82)} -58H0Z`, 8, RED) +
    C(0, -94, 9, '#E9A820'));
}
function miniFigure(x, y, s, rot, opacity, sad = true) {
  return actorSVG({x, y, s, r: rot, mood: sad ? 'sad' : 'calm', arms: 'down', legs: 'stand'}) ;
}

/* ---------------- scene definitions ---------------- */
const SCENES = [
  {start: 0, end: 6.181, kicker: 'power', lines: [['A POWERFUL MAN', 44]], sub: 'NOT LOUD. NEVER DESPERATE.', badge: 'START TODAY'},
  {start: 6.181, end: 14.89, kicker: 'rule 1/6', lines: [['CONTROL YOUR', 52], ['EMOTIONS', 62]], sub: 'BEFORE YOU REACT', badge: 'PAUSE FIRST'},
  {start: 14.89, end: 23.042, kicker: 'rule 2/6', lines: [['SPEAK LESS.', 52], ['LISTEN MORE.', 52]], sub: 'IN EVERY ROOM', badge: 'FEW WORDS'},
  {start: 23.042, end: 33.028, kicker: 'rule 3/6', lines: [['DISCIPLINE EVERY', 52], ['DAY', 62]], sub: 'ESPECIALLY ON HARD DAYS', badge: 'WAKE UP'},
  {start: 33.028, end: 42.422, kicker: 'rule 4/6', lines: [['BECOME', 58], ['COMPETENT', 58]], sub: 'EARNED, NEVER FAKED', badge: 'REAL SKILL'},
  {start: 42.422, end: 50.876, kicker: 'rule 5/6', lines: [['SET STRONG', 52], ['BOUNDARIES', 58]], sub: 'NO APOLOGY. NO EXPLANATION.', badge: 'SAY NO'},
  {start: 50.876, end: 60.224, kicker: 'rule 6/6', lines: [['CARRY YOURSELF', 48], ['LIKE A KING', 52]], sub: 'HOW HE CARRIES HIMSELF', badge: 'POSTURE'},
  {start: 60.224, end: 70.267, kicker: 'start today', lines: [['MASTER', 58], ['YOURSELF', 58]], sub: 'EARN RESPECT. EVERY DAY.', badge: 'MASTER YOURSELF'}
];

function header(t, sc, helpers) {
  const lt = t - sc.start;
  const pop = q(lt, 0, .34, 'back');
  let s = '';
  // kicker (top-right, small gray) + handle drawn by renderer account tile
  s += helpers.tileCentered(sc.kicker, 'Instrument-Sans-1.ttf', 25, '#858079', 672, 84, 0, 'end');
  // headline lines pop in sequence
  let y = 150;
  sc.lines.forEach(([txt, size], i) => {
    const u = q(lt, i * .16, i * .16 + .3, 'back');
    if (u > 0) s += G(52, y, Math.max(.01, u), 0, helpers.tile(txt, 'Anton-0.ttf', size, '#1E1C1A', 0, 0, -0.5));
    y += size + 26;
  });
  // red underline draws under last line
  const uy = y - 8;
  s += helpers.drawStroke(`M56 ${uy}Q300 ${uy + 10} 560 ${uy - 4}`, 520, t, sc.start + .5, .6);
  // subline fades in after underline
  const su = q(lt, .7, 1.1);
  if (su > 0) s += G(52, uy + 46, 1, 0, helpers.tile(sc.sub, 'Instrument-Sans-1.ttf', 27, '#5A564F', 0, 0, 0), su);
  // chunk badge bottom-left (red pill + white text), pops at +.4
  const bu = q(lt, .4, .62, 'back');
  if (bu > 0) {
    const bw = Math.round(BADGE_W[sc.badge] || 180) + 44;
    s += G(48, 1178, bu, 0,
      `<rect x="0" y="0" width="${bw}" height="52" rx="26" fill="${RED}"/>` +
      helpers.tileCentered(sc.badge, 'Instrument-Sans-1.ttf', 30, '#FBFAF8', bw / 2, 38, -0.5, 'middle'));
  }
  return s;
}

const BADGE_W = {"START TODAY": 215.0, "PAUSE FIRST": 187.0, "FEW WORDS": 189.0, "WAKE UP": 138.0, "REAL SKILL": 160.5, "SAY NO": 111.5, "POSTURE": 141.0, "MASTER YOURSELF": 285.0};
const GROUND_Y = 930; // hip height; feet land ~1084 on the ground line
function ground() { return P(`M52 1085Q320 1093 600 1083`, 4, 'none', GRAY); }

function s1(t) {
  const lt = t;
  // alarm clock pops at .2, rings .4-1.6, actor bolts upright 1.2-2.0, stands 2.0-2.8, crown drops 3.4-4.2
  const clockU = q(lt, .2, .45, 'back');
  const ring = lt > .4 && lt < 1.7 ? 1 : 0;
  const shake = ring ? Math.sin(lt * 46) * 4 : 0;
  const sitU = q(lt, 1.2, 2.0, 'out');
  const standU = q(lt, 2.0, 2.8, 'out');
  const crownU = q(lt, 3.4, 4.1, 'back');
  const settle = 1 + .012 * Math.sin(lt * 2.1) * (lt > 4.2 ? 1 : 0);
  let s = '';
  // bed
  s += P('M90 880H470', 10, 'none', TAN) + P('M470 880V760M470 760Q560 720 560 800V880', 9, 'none', TAN) +
       P('M100 880V950M450 880V950', 9, 'none', TAN) + P('M120 856H300Q330 856 330 830V806H120Z', 8, WHITE);
  if (clockU > 0) s += alarmClock(150 + shake, 800, .9 * clockU, shake * .4, ring);
  const ay = lt < 1.2 ? 838 : mix(838, GROUND_Y, standU);
  const bob = Math.sin(lt * 2.1) * 2 * standU;
  s += actorSVG({x: 320, y: ay + bob, s: .95 * settle, mood: lt > 2.8 ? 'calm' : 'shock',
    arms: standU > .9 ? 'cross' : 'down', legs: standU > .5 ? 'stand' : 'sit', look: .4, headTilt: lt < 1.2 ? -8 : 0});
  if (crownU > 0) {
    s += crown(320, 660 - (1 - crownU) * 170, .95 * crownU, -6 * (1 - crownU));
    s += rays(t, 3.9, 4.6, 320, 660, 110);
  }
  return s;
}
function s2(t) {
  const lt = t - 6.181;
  const fuseU = q(lt, .6, 2.6);            // red fuse grows toward actor
  const stopU = q(lt, 2.5, 2.9, 'back');   // palm stop
  const fizzle = q(lt, 2.9, 3.7);          // fuse dies, smoke
  const calmU = q(lt, 4.2, 5.2);           // breath lines + settle
  let s = '';
  // fuse line from left edge toward actor legs
  const fx = mix(70, 318, fuseU);
  s += P(`M70 880H${n(fx)}`, 9, 'none', RED);
  if (fuseU > .05 && fizzle < 1) {
    s += burst(0, 0, 0, t, 0, 'none'); // noop keep
    const flick = 1 + Math.sin(lt * 30) * .12 * (1 - fizzle);
    s += G(fx, 880, .5 * flick * (1 - fizzle * .6), 0, burst(0, 0, 60, t, 3));
  }
  if (fizzle > 0) {
    // smoke curls rising from dead fuse tip
    const su = fizzle;
    s += G(fx, 880 - su * 60, .4 + su * .5, su * 40,
      P('M0 0Q26 -30 6 -52Q-14 -72 8 -96', 7, 'none', GRAY), 1 - su * .5);
    s += G(fx + 30, 890 - su * 40, .3 + su * .4, -su * 30,
      P('M0 0Q-22 -26 -4 -46Q12 -62 -6 -80', 6, 'none', GRAY), 1 - su * .5);
  }
  const breath = calmU > 0 ? Math.sin(lt * 1.8) * 4 * calmU : 0;
  if (calmU > 0) {
    s += G(0, 0, 1, 0, P(`M170 800Q250 ${790 + breath * 2} 330 800`, 5, 'none', GRAY), calmU);
    s += G(0, 0, 1, 0, P(`M170 830Q250 ${820 + breath * 2} 330 830`, 5, 'none', GRAY), calmU * .7);
  }
  s += actorSVG({x: 330, y: GROUND_Y + breath, s: 1.05, mood: calmU > .5 ? 'calm' : 'firm',
    arms: stopU > .5 ? 'stop' : 'down', legs: 'stand', look: -.3});
  if (stopU > 0) {
    // palm-stop emphasis burst at the raised hand
    s += rays(t, 8.68, 9.4, 468, 700, 72);
  }
  return s;
}
function s3(t) {
  const lt = t - 14.89;
  const talkU = q(lt, .5, 1.6);            // bubble grows
  const shrinkU = q(lt, 2.2, 3.2, 'in');   // bubble shrinks to dot
  const earU = q(lt, 3.1, 3.6, 'back');    // ear pops in
  const waveU = q(lt, 3.8, 5.2);           // sound waves toward ear
  const nod = lt > 5.2 ? Math.sin((lt - 5.2) * 3.2) * 4 * Math.exp(-(lt - 5.2) * .5) : 0;
  let s = '';
  const bubbleScale = Math.max(.02, talkU * (1 - shrinkU));
  if (bubbleScale > .02) {
    const bcx = mix(405, 338, shrinkU), bcy = mix(615, 712, shrinkU);
    s += G(bcx, bcy, .85 * bubbleScale, -6,
      P('M-70 -44Q-78 -96 0 -96Q84 -96 78 -20Q72 34 10 34L-96 118L-40 26Q-72 8 -70 -44Z', 9, WHITE) +
      P('M-34 -40Q0 -52 34 -40M-34 -12Q0 -24 34 -12', 6, 'none', GRAY));
  }
  s += actorSVG({x: 270, y: GROUND_Y + nod, s: 1.0, mood: 'calm', arms: shrinkU > .5 ? 'down' : 'cross',
    legs: 'stand', look: .6, headTilt: nod * .6});
  if (earU > 0) {
    s += earGraphic(478, 700, 1.05 * earU, -8, earU);
    if (waveU > 0) {
      for (let i = 0; i < 3; i++) {
        const wu = clamp(waveU * 1.4 - i * .22);
        const cx = 348 + i * 30;
        if (wu > 0) s += G(0, 0, 1, 0,
          P(`M${cx} 688Q${cx - 34} 730 ${cx} 772`, 6, 'none', RED),
          wu * (1 - i * .25));
      }
    }
    s += rays(t, 3.4, 4.2, 470, 700, 80);
  }
  return s;
}
function s4(t) {
  const lt = t - 23.042;
  const clockU = q(lt, .3, .6, 'back');
  const ring = lt > .6 && lt < 2.0 ? 1 : 0;
  const pumping = lt > 2.0 && lt < 7.6;
  const pump = pumping ? Math.sin(lt * 5.2) : 0;
  const calU = q(lt, 4.2, 4.7, 'back');
  const checks = lt < 5.4 ? 0 : lt < 6.2 ? 2 : lt < 7.0 ? 4 : 6;
  let s = '';
  // mat on the floor
  s += P('M90 1046H560', 14, 'none', TAN) + P('M90 1058H560', 6, 'none', TAN);
  if (clockU > 0) s += alarmClock(140 + (ring ? Math.sin(lt * 44) * 3 : 0), 980, .85 * clockU, ring ? Math.sin(lt * 44) * 3 : 0, ring);
  // push-up actor built horizontal: hands+toes planted on mat, torso/head bob as one
  const hip = {x: 320, y: 930};
  s += L([hip, {x: 255, y: 982}, {x: 198, y: 1042}], 17) +
       L([hip, {x: 262, y: 1000}, {x: 215, y: 1050}], 17) +
       L([{x: 432, y: 900}, {x: 418, y: 985}, {x: 422, y: 1044}], 17) +
       L([{x: 448, y: 904}, {x: 440, y: 990}, {x: 442, y: 1046}], 17);
  const bobY = pump * 13;
  s += G(0, bobY, 1, 0,
    L([hip, {x: 465, y: 905}], 18) +
    C(508, 890, 56, WHITE, 11) + C(520, 882, 7) + C(544, 886, 7) +
    P('M520 908L550 908', 7));
  if (pumping && pump > .45) {
    s += G(492, 818 - pump * 8, 1, 20, P('M0 -16Q-14 4 -6 12Q2 18 14 12Q22 4 0 -16Z', 5, '#9AAEB8'), .9);
  }
  if (calU > 0) {
    s += calendar(488, 748, 1.05 * calU, -6, checks);
    s += rays(t, 5.0, 5.8, 488, 748, 92);
  }
  return s;
}
function s5(t) {
  const lt = t - 33.028;
  const openU = q(lt, .5, 1.6, 'out');
  const chartU = q(lt, 2.0, 3.6);
  const coinU = q(lt, 4.2, 5.0, 'in');
  const jarU = q(lt, 5.0, 5.4, 'back');
  const thumbU = q(lt, 5.6, 6.0, 'back');
  let s = '';
  // desk
  s += P('M90 900H560', 10, 'none', TAN) + P('M120 900V1085M530 900V1085', 9, 'none', TAN);
  s += lapTop(215, 856, 1.0, 0, openU);
  if (chartU > 0) {
    const bx = 478, by = 880;
    s += P(`M${bx - 60} ${by}H${bx + 80}`, 6, 'none', GRAY);
    [38, 66, 98, 132].forEach((h, i) => {
      const hu = clamp(chartU * 1.6 - i * .3) * h;
      if (hu > 2) s += P(`M${bx - 40 + i * 34} ${by}V${by - hu}`, 20, i === 3 ? RED : TAN);
    });
    s += arrow(bx - 44, by - 120, bx + 66, clamp(chartU * 1.4 - .3), RED);
  }
  // coin drops into jar
  const coinY = mix(560, 800, coinU);
  if (lt > 4.0 && lt < 5.2) {
    s += G(180, coinY, 1, 0, C(0, 0, 20, '#E9A820', 5) + P('M-8 -2H8', 4, 'none', WHITE));
  }
  if (jarU > 0) {
    s += coinJar(180, 850, jarU, 0, 6);
    s += rays(t, 5.0, 5.7, 180, 850, 80);
  }
  s += actorSVG({x: 330, y: GROUND_Y, s: .95, mood: 'calm',
    arms: thumbU > .5 ? 'thumbs' : 'cross', legs: 'stand', look: -.4});
  if (thumbU > 0) {
    s += G(410, 622, .45 * thumbU, 10, art.drawings.hand(true).svg, thumbU);
  }
  return s;
}
function s6(t) {
  const lt = t - 42.422;
  const doorU = q(lt, .4, 1.2, 'out');
  const closeU = q(lt, 2.0, 2.8, 'in');
  const lockU = q(lt, 3.0, 3.5, 'back');
  const shrinkU = q(lt, 4.0, 5.6, 'in');
  let s = '';
  if (doorU > 0) s += door(320, 845, doorU, closeU);
  // pleading figure outside right, shrinks away after lock
  if (lt > 1.0) {
    const fs = Math.max(.01, .62 * (1 - shrinkU));
    s += G(0, 0, 1, 0, actorSVG({x: 518, y: 1085 - 154 * fs, s: fs, mood: 'sad', arms: 'down', legs: 'stand', look: -1}), 1 - shrinkU * .8);
    if (shrinkU < .8) s += G(518, 760, fs * 1.4, 0, P('M-40 -30Q0 -52 40 -30Q52 0 24 14Q0 24 -24 14Q-52 0 -40 -30Z', 7, WHITE), (1 - shrinkU) * .9);
  }
  s += actorSVG({x: 230, y: GROUND_Y, s: 1.0, mood: closeU > .5 ? 'firm' : 'calm',
    arms: closeU > .3 ? 'stop' : 'down', legs: 'stand', look: .8});
  if (closeU > .5) s += G(398, 722, .38 * closeU, -6, art.drawings.hand(false).svg, closeU);
  if (lockU > 0) {
    s += G(320, 845, lockU, 0, P('M-30 0H30', 14, 'none', RED) + C(-34, 0, 10, INK) + C(34, 0, 10, INK));
    s += rays(t, 3.2, 4.0, 320, 845, 90);
  }
  return s;
}
function s7(t) {
  const lt = t - 50.876;
  const walkU = q(lt, .4, 1.0, 'out');
  const wx = mix(140, 430, clamp(walkU * 1.15));
  const phase = lt * 6.4;
  const bob = Math.abs(Math.sin(phase)) * 7;
  const sunU = q(lt, 3.4, 4.0, 'back');
  let s = '';
  // sun top-right of stage, below the caption column
  if (sunU > 0) {
    s += G(545, 605, sunU, 0, C(0, 0, 40, '#E9A820', 8) + burst(0, 0, 72, t, 5, '#E9A820'));
  }
  // onlookers left, heads turn as he passes (look sweeps -1 -> 1)
  const lookAt = clamp((wx - 240) / 200, -1, 1);
  s += actorSVG({x: 110, y: 1085 - 154 * .72, s: .72, mood: 'calm', arms: 'down', legs: 'stand', look: lookAt});
  s += actorSVG({x: 172, y: 1085 - 154 * .66, s: .66, mood: 'calm', arms: 'cross', legs: 'stand', look: lookAt});
  // walking king with briefcase in his lowered hand
  const wy = 928 - bob;
  s += actorSVG({x: wx, y: wy, s: 1.02, mood: 'calm', arms: 'carry', legs: 'walk', phase, look: .3});
  s += briefcase(wx + 28, wy + 86, .8, 4 * Math.sin(phase));
  if (lt > 2.2) s += crown(wx, wy - 273, .8, -4);
  return s;
}
function s8(t) {
  const lt = t - 60.224;
  const riseU = q(lt, .5, 1.6, 'out');
  const stepU = q(lt, 1.8, 2.6, 'out');
  const flagU = q(lt, 3.2, 4.2, 'out');
  const settle = lt > 4.4 ? Math.sin(lt * 1.7) * 3 : 0;
  let s = '';
  s += podium(320, 1085, 1.2, riseU);
  const ay = mix(GROUND_Y, 787, stepU);
  const ax = mix(230, 320, stepU);
  if (stepU > 0) s += actorSVG({x: ax, y: ay + settle, s: 1.0, mood: 'calm', arms: 'cross', legs: 'stand', look: 0});
  if (flagU > 0) {
    s += flag(478, 820, 1.1, flagU);
    s += rays(t, 4.0, 4.9, 320, 600, 130);
  }
  if (lt > 5.2) s += crown(ax, ay - 267 + settle, .85, -3);
  return s;
}

const SCENE_FNS = [s1, s2, s3, s4, s5, s6, s7, s8];
const EVENTS = {};
SCENES.forEach((sc, i) => { EVENTS['scene' + (i + 1) + 'Start'] = sc.start; });
EVENTS.crownDrop = 3.4; EVENTS.fuseStop = 8.7; EVENTS.earPop = 18.0;
EVENTS.pushupStart = 25.0; EVENTS.coinDrop = 37.2; EVENTS.doorClose = 44.4;
EVENTS.walkStart = 51.3; EVENTS.flagRaise = 63.4;

function draw(t, helpers) {
  const sc = SCENES.find(s => t >= s.start && t < s.end) || SCENES[SCENES.length - 1];
  const idx = SCENES.indexOf(sc);
  let artBody = ground() + SCENE_FNS[idx](t);
  return `<defs><clipPath id="stage-bounds"><rect x="35" y="210" width="580" height="910"/></clipPath></defs>` +
    `<g clip-path="url(#stage-bounds)">${artBody}</g>` + header(t, sc, helpers);
}

module.exports = {draw, scene: draw, events: EVENTS};
