'use strict';
/* B5 new story v2 (next level): "How to Make a Powerful Personality as a Man" — native 9:16.
   Rebuilt after frame-by-frame study of the approved CrazyMei / Mei-relay / V13 samples:
   giant cropped presenter framing is in the renderer config; here the stage follows the
   same grammar at portrait scale — oversized props and graphic close-ups, exaggerated
   contact consequences (shock rings, camera shake, squash landings), two-tone Anton
   headlines with red keywords, and captions moved to the approved upper-right block. */
const art = require('./runtime/b5-art-kit.cjs');
const {INK, RED, PAPER, WHITE, COFFEE, TAN, P, C, G, L, clamp, mix} = art;
const GRAY = '#858079', SUBINK = '#5A564F', GOLD = '#E9A820';
const E = art.E;
const q = (t, a, b, e = 'out') => E[e](clamp((t - a) / (b - a)));
const n = v => Math.round(v * 100) / 100;
const GY = 1085;                       // ground line
const hipFor = s => GY - 154 * s;      // hip height so feet plant on GY

function burst(x, y, r, t, seed = 0, color = RED) {
  let s = '';
  for (let i = 0; i < 10; i++) {
    const a = (i * 36 + seed + t * 40) * Math.PI / 180;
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
  return P(`M${x1} ${y}H${n(x)}`, 9, 'none', color) +
    (p > .9 ? P(`M${n(x - 20)} ${y - 16}L${n(x)} ${y}L${n(x - 20)} ${y + 16}`, 9, 'none', color) : '');
}
function shockRing(x, y, t, at) {
  const u = (t - at) / .45;
  if (u <= 0 || u >= 1) return '';
  return `<ellipse cx="${x}" cy="${y}" rx="${n(40 + 310 * u)}" ry="${n(8 + 42 * u)}" fill="none" stroke="${INK}" stroke-width="${n(9 * (1 - u))}" opacity="${n(1 - u)}"/>`;
}
function FK(p, A, B, a, b) {
  a *= Math.PI / 180; b *= Math.PI / 180;
  const m = {x: p.x + Math.cos(a) * A, y: p.y + Math.sin(a) * A};
  return [p, m, {x: m.x + Math.cos(b) * B, y: m.y + Math.sin(b) * B}];
}
function actorSVG(o = {}) {
  const {x = 0, y = 0, s = 1, r = 0, mood = 'calm', look = 0, arms = 'cross', legs = 'stand', headTilt = 0, phase = 0, sx = 1, sy = 1} = o;
  const hip = {x: 0, y: 0}, sh = {x: 0, y: -115 * s}, neck = {x: 0, y: -130 * s};
  let legL, legR;
  if (legs === 'walk') {
    const sw = Math.sin(phase) * 30;
    legL = FK(hip, 80 * s, 80 * s, 112 + sw, 88 - sw * .4);
    legR = FK(hip, 80 * s, 80 * s, 68 - sw, 92 + sw * .4);
  } else if (legs === 'sit') {
    legL = FK(hip, 80 * s, 80 * s, 0, 90); legR = FK({x: -8 * s, y: 0}, 80 * s, 80 * s, 13, 90);
  } else {
    legL = FK(hip, 80 * s, 80 * s, 112, 88); legR = FK(hip, 80 * s, 80 * s, 68, 92);
  }
  let armL, armR;
  if (arms === 'cross') {
    armL = FK(sh, 86 * s, 84 * s, 150, 96); armR = FK(sh, 86 * s, 84 * s, 30, 84);
  } else if (arms === 'stop') {
    armL = FK(sh, 86 * s, 84 * s, 135, 92); armR = FK(sh, 86 * s, 84 * s, -10, -25);
  } else if (arms === 'thumbs') {
    armL = FK(sh, 86 * s, 84 * s, 135, 92); armR = FK(sh, 86 * s, 84 * s, -60, -80);
  } else if (arms === 'carry') {
    armL = FK(sh, 86 * s, 84 * s, 140, 96); armR = FK(sh, 86 * s, 84 * s, 76, 88);
  } else {
    armL = FK(sh, 86 * s, 84 * s, 135, 92); armR = FK(sh, 86 * s, 84 * s, 45, 88);
  }
  let sSvg = L(legL, 18 * s) + L(legR, 18 * s) + L([hip, neck], 18 * s) + L(armL, 18 * s) + L(armR, 18 * s);
  const gaze = clamp(look, -1, 1) * 12 * s;
  const head = C(0, 0, 60 * s, WHITE, 11 * s) + C(-22 * s + gaze, -5 * s, 7 * s) + C(22 * s + gaze, -5 * s, 7 * s);
  let mouth;
  if (mood === 'shock') mouth = C(0, 27 * s, 10 * s, WHITE, 5 * s);
  else if (mood === 'firm') mouth = P(`M${-18 * s} ${25 * s}L${18 * s} ${25 * s}`, 7 * s);
  else if (mood === 'grit') mouth = P(`M${-20 * s} ${18 * s}H${20 * s}M${-20 * s} ${30 * s}H${20 * s}`, 5 * s);
  else if (mood === 'sad') mouth = P(`M${-21 * s} ${35 * s}Q0 ${19 * s} ${21 * s} ${35 * s}`, 7 * s);
  else mouth = P(`M${-21 * s} ${20 * s}Q0 ${39 * s} ${21 * s} ${20 * s}`, 7 * s);
  sSvg += G(0, -195 * s, 1, headTilt, head + mouth);
  return G(x, y + (1 - sy) * 154 * s, 1, r, `<g transform="scale(${sx} ${sy})">${sSvg}</g>`);
}
function crown(x, y, s = 1, rot = 0, opacity = 1) {
  const body = P(`M-62 28L-58 -26L-28 8L0 -40L28 8L58 -26L62 28Z`, 8, GOLD) +
    C(-58, -30, 8, RED) + C(0, -44, 9, RED) + C(58, -30, 8, RED) + P('M-58 14H58', 5, 'none', RED);
  return G(x, y, s, rot, body, opacity);
}
function alarmClock(x, y, s, rot, ring) {
  let b = P('M-52 44Q-58 -44 0 -52Q58 -44 52 44Q44 62 0 62Q-44 62 -52 44Z', 9, WHITE) +
    P('M-34 -44L-52 -66M34 -44L52 -66', 10) + C(-20, -56, 10, TAN) + C(20, -56, 10, TAN) +
    P('M0 -6V-30M0 -6L18 8', 7) + C(0, -6, 5);
  if (ring > 0) {
    b += P('M-78 -34Q-92 -6 -78 22M78 -34Q92 -6 78 22', 6, 'none', RED) +
         P('M-96 -52Q-118 -6 -96 46M96 -52Q118 -6 96 46', 5, 'none', RED);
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
  for (let i = 0; i < coins; i++) b += C(-14 + (i % 3) * 14, 34 - Math.floor(i / 3) * 22, 11, GOLD, 4);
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
  return G(x, y, s, 0,
    P('M-190 230V-230H190V230', 9, 'none', TAN) +
    P(`M-170 230V-210H${-170 + w}V230Z`, 8, TAN) +
    C(-170 + w - 26, 10, 11, INK) + P(`M${-170 + w} 10H${-170 + w + 30}`, 10, 'none', RED));
}
function earGraphic(x, y, s, rot, opacity) {
  const b = P('M-30 -52Q34 -58 40 -6Q44 34 8 50Q-26 62 -36 30Q-44 6 -24 -8Q-42 -26 -30 -52Z', 10, WHITE) +
    P('M-14 -28Q18 -30 18 2Q18 26 -4 30', 8, 'none', TAN);
  return G(x, y, s, rot, b, opacity);
}
function podium(x, y, s, rise) {
  const h = 120 * rise;
  return G(x, y, s, 0, P(`M-150 0H150`, 12, 'none', TAN) + P(`M-110 0V${-h}H110V0`, 9, WHITE) + P(`M-110 ${-h}H110`, 9, 'none', RED));
}
function flag(x, y, s, unfurl) {
  const w = 130 * unfurl;
  return G(x, y, s, 0, P('M0 120V-90', 10) + P(`M0 -90H${n(w)}L${n(w * .82)} -58H0Z`, 8, RED) + C(0, -94, 9, GOLD));
}

/* ---------------- scenes ---------------- */
const SCENES = [
  {start: 0, end: 6.181, kicker: 'power', lines: [{size: 72, segs: [['A POWERFUL', INK], ['MAN', RED]]}], sub: 'NOT LOUD. NEVER DESPERATE.', badge: 'START TODAY'},
  {start: 6.181, end: 14.89, kicker: 'rule 1/6', lines: [{size: 66, segs: [['CONTROL YOUR', INK]]}, {size: 66, segs: [['EMOTIONS', RED]]}], sub: 'BEFORE YOU REACT', badge: 'PAUSE FIRST'},
  {start: 14.89, end: 23.042, kicker: 'rule 2/6', lines: [{size: 62, segs: [['SPEAK LESS.', INK]]}, {size: 62, segs: [['LISTEN ', INK], ['MORE.', RED]]}], sub: 'IN EVERY ROOM', badge: 'FEW WORDS'},
  {start: 23.042, end: 33.028, kicker: 'rule 3/6', lines: [{size: 58, segs: [['DISCIPLINE EVERY', INK]]}, {size: 58, segs: [['DAY', RED]]}], sub: 'ESPECIALLY ON HARD DAYS', badge: 'WAKE UP'},
  {start: 33.028, end: 42.422, kicker: 'rule 4/6', lines: [{size: 64, segs: [['BECOME', INK]]}, {size: 64, segs: [['COMPETENT', RED]]}], sub: 'EARNED, NEVER FAKED', badge: 'REAL SKILL'},
  {start: 42.422, end: 50.876, kicker: 'rule 5/6', lines: [{size: 64, segs: [['SET STRONG', INK]]}, {size: 64, segs: [['BOUNDARIES', RED]]}], sub: 'NO APOLOGY. NO EXPLANATION.', badge: 'SAY NO'},
  {start: 50.876, end: 60.224, kicker: 'rule 6/6', lines: [{size: 56, segs: [['CARRY YOURSELF', INK]]}, {size: 56, segs: [['LIKE A ', INK], ['KING', RED]]}], sub: 'HOW HE CARRIES HIMSELF', badge: 'POSTURE'},
  {start: 60.224, end: 70.267, kicker: 'start today', lines: [{size: 66, segs: [['MASTER', INK]]}, {size: 66, segs: [['YOURSELF', RED]]}], sub: 'EARN RESPECT. EVERY DAY.', badge: 'MASTER YOURSELF'}
];
const BADGE_W = {'START TODAY': 215, 'PAUSE FIRST': 187, 'FEW WORDS': 189, 'WAKE UP': 138, 'REAL SKILL': 160.5, 'SAY NO': 111.5, 'POSTURE': 141, 'MASTER YOURSELF': 285};

function header(t, sc, helpers) {
  const lt = t - sc.start;
  let s = helpers.tileCentered(sc.kicker, 'Instrument-Sans-1.ttf', 25, '#858079', 672, 84, 0, 'end');
  let y = 150;
  sc.lines.forEach((line, i) => {
    const u = q(lt, i * .16, i * .16 + .3, 'back');
    if (u > 0) {
      let inner = '', cx = 0;
      line.segs.forEach(([txt, col], j) => {
        inner += G(cx, 0, 1, 0, helpers.tile(txt, 'Anton-0.ttf', line.size, col, 0, 0, -0.5));
        cx += helpers.measure(txt, 'Anton-0.ttf', line.size, col, -0.5) + (j < line.segs.length - 1 ? 16 : 0);
      });
      s += G(48, y, Math.max(.01, u), 0, inner);
    }
    y += line.size + 16;
  });
  const uy = y - 6;
  s += helpers.drawStroke(`M52 ${uy}Q260 ${uy + 12} 472 ${uy - 6}`, 440, t, sc.start + .55, .6);
  const su = q(lt, .8, 1.2);
  if (su > 0) s += G(48, uy + 32, 1, 0, helpers.tile(sc.sub, 'Instrument-Sans-1.ttf', 27, '#5A564F', 0, 0, 0), su);
  const bu = q(lt, .4, .62, 'back');
  if (bu > 0) {
    const bw = Math.round(BADGE_W[sc.badge] || 180) + 44;
    s += G(48, 1178, bu, 0,
      `<rect x="0" y="0" width="${bw}" height="52" rx="26" fill="${RED}"/>` +
      helpers.tileCentered(sc.badge, 'Instrument-Sans-1.ttf', 30, '#FBFAF8', bw / 2, 38, -0.5, 'middle'));
  }
  return s;
}
function ground() { return P(`M52 ${GY}Q320 ${GY + 8} 600 ${GY - 2}`, 4, 'none', GRAY); }

function s1(t) {
  const lt = t;
  const clockU = q(lt, .2, .45, 'back');
  const ring = lt > .4 && lt < 1.7 ? 1 : 0;
  const shake = ring ? Math.sin(lt * 46) * 5 : 0;
  const standU = q(lt, 1.9, 2.7, 'out');
  const crownU = q(lt, 3.3, 4.0, 'back');
  let s = '';
  s += P('M90 880H470', 10, 'none', TAN) + P('M470 880V752M470 752Q562 712 562 796V880', 9, 'none', TAN) +
       P('M100 880V950M450 880V950', 9, 'none', TAN) + P('M120 856H300Q330 856 330 830V806H120Z', 8, WHITE);
  if (clockU > 0) s += alarmClock(138 + shake, 795, 1.45 * clockU, shake * .5, ring);
  const ay = mix(845, hipFor(1.2), standU) + Math.sin(lt * 2.1) * 2 * standU - Math.sin(clamp(standU * 1.2, 0, 1) * Math.PI) * 16 * (lt < 2.9 ? 1 : 0);
  const landSq = Math.exp(-Math.pow((lt - 2.75) / .09, 2));
  s += actorSVG({x: 325, y: ay, s: 1.2, mood: lt > 2.8 ? 'calm' : 'shock', sx: 1 + .13 * landSq, sy: 1 - .15 * landSq,
    arms: standU > .9 ? 'cross' : 'down', legs: standU > .5 ? 'stand' : 'sit', look: .4, headTilt: lt < 1.2 ? -8 : 0});
  if (crownU > 0) {
    s += crown(325, 582 - (1 - crownU) * 180 + (lt > 4.0 && lt < 4.9 ? Math.sin((lt - 4.0) * 16) * 7 * Math.exp(-(lt - 4.0) * 3.2) : 0), 1.05 * crownU, -6 * (1 - crownU) + (lt > 4.0 && lt < 4.9 ? Math.sin((lt - 4.0) * 13) * 4 * Math.exp(-(lt - 4.0) * 3) : 0));
    s += rays(t, 3.85, 4.65, 325, 582, 125);
    s += shockRing(325, GY, t, 3.95);
  }
  return s;
}
function s2(t) {
  const lt = t - 6.181;
  const fuseU = q(lt, .6, 2.6);
  const stopU = q(lt, 2.5, 2.9, 'back');
  const fizzle = q(lt, 2.9, 3.7);
  const calmU = q(lt, 4.2, 5.2);
  let s = '';
  const fx = mix(60, 318, fuseU);
  s += P(`M60 880H${n(fx)}`, 14, 'none', RED);
  if (fuseU > .05 && fizzle < 1) {
    const flick = 1 + Math.sin(lt * 34) * .18 * (1 - fizzle);
    s += G(fx, 880, .65 * flick * (1 - fizzle * .6), 0, burst(0, 0, 66, t, 3));
    if (fuseU > .3) s += G(mix(60, 318, fuseU * .55), 880, .4, 0, burst(0, 0, 34, t, 7), .8 * (1 - fizzle));
  }
  if (fizzle > 0) {
    const su = fizzle;
    s += G(fx, 880 - su * 70, .5 + su * .6, su * 40, P('M0 0Q26 -30 6 -52Q-14 -72 8 -96', 7, 'none', GRAY), 1 - su * .5);
    s += G(fx + 34, 890 - su * 45, .4 + su * .5, -su * 30, P('M0 0Q-22 -26 -4 -46Q12 -62 -6 -80', 6, 'none', GRAY), 1 - su * .5);
    s += P(`M${fx - 26} 896Q${fx} 908 ${fx + 30} 894`, 6, 'none', GRAY);
  }
  const breath = calmU > 0 ? Math.sin(lt * 1.8) * 5 * calmU : 0;
  if (calmU > 0) {
    s += G(0, 0, 1, 0, P(`M150 800Q240 ${790 + breath * 2} 330 800`, 5, 'none', GRAY), calmU);
    s += G(0, 0, 1, 0, P(`M150 832Q240 ${822 + breath * 2} 330 832`, 5, 'none', GRAY), calmU * .7);
    if (lt > 5.2) s += G(300, 630 - (lt - 5.2) * 14, .7, 0, P('M0 0Q22 -26 4 -46Q-12 -62 6 -82', 6, 'none', GRAY), clamp(1 - (lt - 5.2) / 2.5));
  }
  s += actorSVG({x: 330, y: hipFor(1.3) + breath, s: 1.3, r: -7 * Math.sin(Math.PI * clamp((lt - 2.45) / .55, 0, 1)), mood: calmU > .5 ? 'calm' : 'firm',
    arms: stopU > .5 ? 'stop' : 'down', legs: 'stand', look: -.3});
  if (stopU > 0) {
    s += rays(t, 8.68, 9.45, 539, 670, 85);
    s += shockRing(330, 880, t, 8.68);
  }
  return s;
}
function s3(t) {
  const lt = t - 14.89;
  const talkU = q(lt, .5, 1.6);
  const shrinkU = q(lt, 2.2, 3.2, 'in');
  const earU = q(lt, 3.1, 3.6, 'back');
  const waveU = q(lt, 3.8, 5.2);
  const nod = lt > 5.2 ? Math.sin((lt - 5.2) * 3.2) * 5 * Math.exp(-(lt - 5.2) * .5) : 0;
  let s = '';
  const bubbleScale = Math.max(.02, talkU * (1 - shrinkU));
  if (bubbleScale > .02) {
    const bcx = mix(408, 335, shrinkU), bcy = mix(598, 705, shrinkU);
    s += G(bcx, bcy, 1.15 * bubbleScale, -6,
      P('M-70 -44Q-78 -96 0 -96Q84 -96 78 -20Q72 34 10 34L-70 110L-40 26Q-72 8 -70 -44Z', 9, WHITE) +
      P('M-34 -40Q0 -52 34 -40M-34 -12Q0 -24 34 -12', 6, 'none', GRAY));
  }
  s += actorSVG({x: 268, y: hipFor(1.25) + nod, s: 1.25, mood: 'calm', arms: shrinkU > .5 ? 'down' : 'cross',
    legs: 'stand', look: .6, headTilt: nod * .6});
  if (earU > 0) {
    s += earGraphic(484, 688, 1.5 * earU, -8, earU);
    if (waveU > 0) {
      for (let i = 0; i < 3; i++) {
        const wu = clamp(waveU * 1.4 - i * .22), cx = 362 + i * 32;
        if (wu > 0) s += G(0, 0, 1, 0, P(`M${cx} 636Q${cx - 38} 688 ${cx} 740`, 7, 'none', RED), wu * (1 - i * .25));
      }
      const pulseRing = (Math.sin(lt * 5) * .5 + .5) * 16;
      s += G(484, 688, 1, 0, `<ellipse cx="0" cy="0" rx="${86 + pulseRing}" ry="${104 + pulseRing}" fill="none" stroke="${RED}" stroke-width="5" opacity="${n(.35 * waveU)}"/>`);
    }
    s += rays(t, 17.4, 18.2, 484, 688, 95);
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
  s += P('M80 1018H570', 16, 'none', TAN) + P('M80 1032H570', 7, 'none', TAN);
  if (clockU > 0) s += alarmClock(105 + (ring ? Math.sin(lt * 44) * 4 : 0), 945, 1.15 * clockU, ring ? Math.sin(lt * 44) * 4 : 0, ring);
  const hip = {x: 240, y: 902};
  s += L([hip, {x: 180, y: 952}, {x: 116, y: 1016}], 19) +
       L([hip, {x: 188, y: 970}, {x: 133, y: 1024}], 19) +
       L([{x: 352, y: 872}, {x: 338, y: 955}, {x: 342, y: 1018}], 19) +
       L([{x: 368, y: 876}, {x: 356, y: 960}, {x: 362, y: 1020}], 19);
  const bobY = pump * 14;
  s += G(0, bobY, 1, 0,
    L([hip, {x: 385, y: 877}], 20) +
    C(428, 862, 62, WHITE, 12) + C(440, 854, 8) + C(464, 858, 8) +
    P('M440 880L470 880', 7));
  if (pumping && pump > .35) {
    s += G(410, 788 - pump * 12, 1.1, 20, P('M0 -16Q-14 4 -6 12Q2 18 14 12Q22 4 0 -16Z', 5, '#9AAEB8'), .9);
    s += G(380, 806 - pump * 8, .8, -15, P('M0 -16Q-14 4 -6 12Q2 18 14 12Q22 4 0 -16Z', 5, '#9AAEB8'), .7);
  }
  if (calU > 0) {
    s += calendar(520, 690, 1.3 * calU, -6, checks);
    s += rays(t, 28.0, 28.8, 520, 690, 105);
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
  s += P('M80 900H570', 10, 'none', TAN) + P('M120 900V1085M530 900V1085', 9, 'none', TAN);
  s += lapTop(205, 848, 1.25, 0, openU);
  if (chartU > 0) {
    const bx = 475, by = 885;
    s += P(`M${bx - 62} ${by}H${bx + 92}`, 6, 'none', GRAY);
    [45, 78, 118, 160].forEach((h, i) => {
      const hu = clamp(chartU * 1.6 - i * .3) * h;
      if (hu > 2) s += P(`M${bx - 40 + i * 36} ${by}V${by - hu}`, 22, i === 3 ? RED : TAN);
    });
    s += arrow(bx - 48, by - 150, bx + 82, clamp(chartU * 1.4 - .3), RED);
  }
  if (lt > 4.0 && lt < 5.2) {
    const cy = mix(545, 748, coinU);
    const sq = .35 + .65 * Math.abs(Math.sin(lt * 22));
    s += G(175, cy, 1, 0, `<ellipse cx="0" cy="0" rx="${25 * sq}" ry="25" fill="${GOLD}" stroke="${INK}" stroke-width="5"/>` + (sq > .6 ? P('M-9 0H9', 5, 'none', WHITE) : ''));
  }
  if (jarU > 0) {
    s += coinJar(175, 820, 1.5 * jarU, 0, 6);
    s += rays(t, 38.0, 38.7, 175, 820, 90);
    s += shockRing(175, 900, t, 38.05);
  }
  s += actorSVG({x: 335, y: hipFor(1.25), s: 1.25, mood: 'calm',
    arms: thumbU > .5 ? 'thumbs' : 'cross', legs: 'stand', look: -.4});
  if (thumbU > 0) s += G(402, 558, .45 * thumbU, 18, art.drawings.hand(true).svg, thumbU);
  return s;
}
function s6(t) {
  const lt = t - 42.422;
  const doorU = q(lt, .4, 1.2, 'out');
  const closeU = q(lt, 2.0, 2.8, 'in');
  const lockU = q(lt, 3.0, 3.5, 'back');
  const shrinkU = q(lt, 4.0, 5.6, 'in');
  let s = '';
  if (doorU > 0) s += door(320, 832, 1.15 * doorU, closeU);
  if (lt > 1.0) {
    const fs = Math.max(.01, .55 * (1 - shrinkU));
    s += G(0, 0, 1, 0, actorSVG({x: 498, y: GY - 154 * fs, s: fs, mood: 'sad', arms: 'down', legs: 'stand', look: -1}), 1 - shrinkU * .8);
    if (shrinkU < .8) s += G(498, 738, fs * 1.5, 0, P('M-40 -30Q0 -52 40 -30Q52 0 24 14Q0 24 -24 14Q-52 0 -40 -30Z', 7, WHITE), (1 - shrinkU) * .9);
    if (shrinkU > .05 && shrinkU < .85) s += G(462, 720 - shrinkU * 60, .8, 25, P('M0 -16Q-14 4 -6 12Q2 18 14 12Q22 4 0 -16Z', 5, '#9AAEB8'), .9);
  }
  s += actorSVG({x: 222, y: hipFor(1.25), s: 1.25, r: 5 * closeU, mood: closeU > .5 ? 'firm' : 'calm',
    arms: closeU > .3 ? 'stop' : 'down', legs: 'stand', look: .8});
  if (closeU > .5) s += G(448, 688, .38 * closeU, -6, art.drawings.hand(false).svg, closeU);
  if (closeU > .85) s += shockRing(320, GY, t, 44.85);
  if (lockU > 0) {
    s += G(320, 832, lockU, 0, P('M-34 0H34', 16, 'none', RED) + C(-38, 0, 11, INK) + C(38, 0, 11, INK));
    s += rays(t, 45.6, 46.3, 320, 832, 95);
  }
  return s;
}
function s7(t) {
  const lt = t - 50.876;
  const walkU = q(lt, .4, 1.0, 'out');
  const wx = mix(150, 400, clamp(walkU * 1.15));
  const phase = lt * 6.4;
  const bob = Math.abs(Math.sin(phase)) * 8;
  const sunU = q(lt, 3.4, 4.0, 'back');
  let s = '';
  if (sunU > 0) s += G(548, 590, sunU, 0, C(0, 0, 46, GOLD, 8) + burst(0, 0, 100, t, 5, GOLD));
  const lookAt = clamp((wx - 240) / 200, -1, 1);
  s += actorSVG({x: 105, y: hipFor(.85), s: .85, mood: 'calm', arms: 'down', legs: 'stand', look: lookAt});
  s += actorSVG({x: 168, y: hipFor(.78), s: .78, mood: 'calm', arms: 'cross', legs: 'stand', look: lookAt});
  const wy = hipFor(1.3) - bob;
  s += actorSVG({x: wx, y: wy, s: 1.3, mood: 'calm', arms: 'carry', legs: 'walk', phase, look: .3});
  s += briefcase(wx + 33, wy + 100, 1.0, 5 * Math.sin(phase));
  if (lt > 2.2) s += crown(wx, wy - 340, .95, -4);
  return s;
}
function s8(t) {
  const lt = t - 60.224;
  const riseU = q(lt, .5, 1.6, 'out');
  const stepU = q(lt, 1.8, 2.6, 'back');
  const flagU = q(lt, 3.2, 4.2, 'out');
  const settle = lt > 4.4 ? Math.sin(lt * 1.7) * 3 : 0;
  let s = '';
  s += podium(320, GY, 1.35, riseU);
  if (riseU > .1 && lt < 1.8) s += G(320, GY, 1, 0, burst(0, 0, 0, t, 0, 'none'));
  const ay = mix(hipFor(1.25), 730, stepU);
  const ax = mix(225, 320, stepU);
  const podSq = Math.exp(-Math.pow((lt - 2.62) / .09, 2));
  if (stepU > 0) s += actorSVG({x: ax, y: ay + settle, s: 1.25, sx: 1 + .12 * podSq, sy: 1 - .14 * podSq, mood: 'calm', arms: 'cross', legs: 'stand', look: 0});
  if (flagU > 0) {
    s += flag(488, 795, 1.3, flagU);
    s += rays(t, 64.2, 65.1, 320, 555, 135);
    s += shockRing(320, 923, t, 63.6);
  }
  if (lt > 5.2) {
    s += crown(ax, ay - 330 + settle, .95, -3);
    for (let i = 0; i < 8; i++) {
      const cx = 170 + ((i * 53) % 300), cy = 470 + ((lt * 95 + i * 67) % 280);
      s += G(cx, cy, 1, i * 37, P('M-14 0H14', 6, 'none', i % 2 ? RED : GOLD), clamp(1 - (lt - 5.2) / 4));
    }
  }
  return s;
}

const SCENE_FNS = [s1, s2, s3, s4, s5, s6, s7, s8];
const EVENTS = {};
SCENES.forEach((sc, i) => { EVENTS['scene' + (i + 1) + 'Start'] = sc.start; });
EVENTS.crownDrop = 3.9; EVENTS.fuseStop = 8.7; EVENTS.earPop = 18.0;
EVENTS.pushupStart = 25.0; EVENTS.coinDrop = 37.2; EVENTS.doorClose = 44.4;
EVENTS.walkStart = 51.3; EVENTS.flagRaise = 63.4;
const IMPACTS = [[3.95, 14], [8.68, 12], [23.7, 10], [37.5, 9], [44.9, 16], [63.6, 10]];
function cameraShake(t) {
  let dx = 0, dy = 0;
  for (const [at, mag] of IMPACTS) {
    const d = t - at;
    if (d >= 0 && d < .3) { const e = Math.exp(-d * 16); dx += Math.sin(d * 95) * mag * e; dy += Math.cos(d * 81) * mag * .6 * e; }
  }
  return {dx, dy};
}
const GRID = (() => {
  let g = '';
  for (let x = 70; x <= 620; x += 52) for (let y = 250; y <= 1090; y += 52)
    g += `<circle cx="${x}" cy="${y}" r="2.2" fill="#D3CCBE"/>`;
  return g;
})();
function draw(t, helpers) {
  const sc = SCENES.find(s => t >= s.start && t < s.end) || SCENES[SCENES.length - 1];
  const idx = SCENES.indexOf(sc);
  const sceneT = t - sc.start, dur = sc.end - sc.start;
  const u = clamp(sceneT / dur, 0, 1);
  let z = 1 + .06 * (u * u * (3 - 2 * u));           // slow push-in per scene
  for (const [at] of IMPACTS) {                        // punch zoom on impacts
    const d = t - at;
    if (d >= 0 && d < .8) z += .08 * Math.exp(-d * 5) * Math.cos(d * 16);
  }
  const {dx, dy} = cameraShake(t);
  let panX = dx * .6 + 8 * Math.sin(sceneT * .45);
  let panY = dy * .6 + 5 * Math.sin(sceneT * .33 + 1);
  if (idx === 6) panX += -16 * clamp(q(t - 50.876, .4, 1.0, 'out') * 1.15);  // follow the walk
  const gz = 1 + (z - 1) * .4;
  const artBody = ground() + SCENE_FNS[idx](t);
  return `<defs><clipPath id="stage-bounds"><rect x="35" y="210" width="580" height="910"/></clipPath></defs>` +
    `<g clip-path="url(#stage-bounds)">` +
    `<g transform="translate(360 720) scale(${n(gz)}) translate(${-360 - panX * .45} ${-720 - panY * .45})">${GRID}</g>` +
    `<g transform="translate(360 720) scale(${n(z)}) translate(${-360 - panX} ${-720 - panY})">${artBody}</g></g>` +
    header(t, sc, helpers);
}
module.exports = {draw, scene: draw, events: EVENTS};
