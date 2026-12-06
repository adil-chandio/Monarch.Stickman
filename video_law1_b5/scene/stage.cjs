'use strict';
/* Law 1 — "Never Outshine the Master" · B5 portrait 9:16 (1080x1920)
   Authored from the approved Urdnglish recording (video_law1/audio/beat01..10.mp3)
   and its script cues. Every event is keyed to a measured word onset in
   stage-anchors.json, so the picture changes where the narration says it, not at
   guessed constants.

   Composition contract (portrait): the stage panel is 1080 wide but only ~1000 tall,
   so scenes are drawn at 430x900 and uniformly scaled up. All story layouts are
   authored in stage-local coordinates with (0,0) at panel centre. */
const art = require('./runtime/b5-art-kit.cjs');
const A = require('./stage-anchors.json');
const {P, C, G, INK, WHITE, RED, TAN, COFFEE} = art;

const W = 1080, H = 1920;
const PANEL = {x: 40, y: 66, width: 1000, height: 1150};
const PW = 430, PH = 494.5;             // visible local plane (1000x1150 panel)
const LIM_X = PW / 2, LIM_Y = PH / 2;   // +/-215 x, +/-247 y: nothing may exceed these
const SCALE = PANEL.width / PW;         // 2.3256
const OX = PANEL.x + PANEL.width / 2;   // panel centre in frame coords
const OY = PANEL.y + PANEL.height / 2;
const GOLD = '#D9A227', SOFT = '#F6CEC8', RULE = '#C8B69C', MUTE = '#8B857D';

const n = x => Math.round(x * 1000) / 1000;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const E = {lin: u => u, in: u => u * u * u, out: u => 1 - (1 - u) ** 3, io: u => u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, back: u => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2};
const tw = (t, a, b, from, to, e = 'io') => from + (to - from) * E[e](clamp((t - a) / (b - a)));
const u = (t, a, b) => clamp((t - a) / (b - a));
const on = (t, a) => t >= a;
const dur = (name, fallback) => (A[name] !== undefined ? A[name] : fallback);

/* ---------- story cels (stage-local, contour family of the B5 kit) ---------- */
function triangleIcon() {
  return P('M0-150L132 106Q138 122 124 122H-124Q-138 122-132 106Z', 9, GOLD)
    + P('M0-56V24', 14, 'none', INK) + C(0, 66, 11, INK);
}
function crownIcon() {
  return P('M-120 62L-96-60L-46 10L0-90L46 10L96-60L120 62Z', 9, GOLD)
    + P('M120 62H-120V88H120Z', 8, GOLD)
    + C(-96, -60, 11, GOLD, 7, INK) + C(0, -90, 11, GOLD, 7, INK) + C(96, -60, 11, GOLD, 7, INK)
    + C(0, 16, 9, RED, 7, INK);
}
function palaceCels() { /* returns [back, towers, court] as separate cels for buildable assembly */
  const back = P('M-190 78V-44H-136V-96H-88V-30H-40V-96H40V-30H88V-96H136V-44H190V78Z', 8, '#F3EFE9')
    + P('M-190 78H190', 9, 'none', INK);
  const towers = P('M-78-30V-150Q-78-170 -58-170H58Q78-170 78-150V-30', 8, WHITE)
    + P('M-78-150Q0-232 78-150', 8, 'none', INK)
    + P('M0-226V-268', 7, 'none', INK)
    + P('M-96-44V-8M-96 0V30M0-170V-132M0-122V-84M0-74V-36M96-44V-8M96 0V30', 6, 'none', GOLD);
  const court = P('M-150 78Q-150 140 -96 140H96Q150 140 150 78', 7, 'none', INK)
    + P('M-150 78H150', 9, 'none', INK);
  return [back, towers, court];
}
function barsCel() {
  let s = '';
  for (let i = -3; i <= 3; i++) s += P(`M${i * 46}-210V210`, 11, 'none', INK);
  return s + P('M-186-210H186M-186 210H186', 12, 'none', INK);
}
function flameCel() {
  return P('M0 128Q-78 80 -58 6Q-42-56 4-108Q10-42 48-30Q88-16 82 32Q76 88 0 128Z', 8, RED)
    + P('M0 94Q-34 66 -25 28Q-17-6 8-30Q22 6 38 18Q50 42 42 66Q32 88 0 94Z', 5, SOFT);
}
function trophyCel() {
  return P('M-62-84H62V-28Q62 30 0 36Q-62 30 -62 -28Z', 8, GOLD)
    + P('M-62-66Q-114-66 -110-22Q-105 10 -64 8M62-66Q114-66 110-22Q105 10 64 8', 7, 'none', GOLD)
    + P('M-20 36H20V62H-20Z', 7, GOLD) + P('M-48 62H48V84H-48Z', 8, GOLD)
    + P('M0-66V-10', 6, 'none', INK);
}
function starCel() { return P('M0-84L24-26L86-22L38 16L52 78L0 44L-52 78L-38 16L-86-22L-24-26Z', 7, GOLD); }
function checkCel(x, y) { return P(`M${x} ${y}l16 19l35-40`, 9, 'none', '#3E8E5A'); }
function actCardCel() {
  return P('M-150-196H150V196H-150Z', 8, WHITE)
    + P('M-150-120H150', 6, 'none', INK)
    + P('M-112-158H34', 7, 'none', INK)
    + G(0, -26, .82, 0, P('M-62 30L-40-30L0 14L40-30L62 30Z', 8, RED));
}
function keyCel() {
  return `<circle r="58" fill="none" stroke="${INK}" stroke-width="9"/>`
    + `<circle r="17" fill="none" stroke="${INK}" stroke-width="7"/>`
    + P('M0-58V-82M0 58V82M-58 0H-82M58 0H82', 8, 'none', INK);
}
function calendarCel() {
  return P('M-72-96H72V96H-72Z', 8, WHITE) + P('M-72-46H72', 8, 'none', RED) + P('M-40-116V-80M40-116V-80', 7, 'none', INK);
}
function arrowCel() { return P('M0-84V64M0 64L-30 26M0 64L30 26', 9, 'none', RED); }
function crossCel() { return P('M-74-74L74 74M74-74L-74 74', 12, 'none', RED); }

/* ---------- drawing primitives ---------- */
/** place a cel clipped to a rect expressed in the CEL's own coordinates. */
function putClipped(cel, x, y, s_, rot, op, clip) {
  const id = 'cl' + (putClipped._n = (putClipped._n || 0) + 1) + '_' + Math.round(x) + Math.round(y);
  return `<g transform="translate(${n(OX + x * SCALE)} ${n(OY + y * SCALE)}) rotate(${n(rot)}) scale(${n(SCALE * s_)})" opacity="${n(clamp(op))}">`
    + `<defs><clipPath id="${id}"><rect x="${n(clip.x)}" y="${n(clip.y)}" width="${n(clip.w)}" height="${n(clip.h)}"/></clipPath></defs>`
    + `<g clip-path="url(#${id})">${cel}</g></g>`;
}

/** Stage type token: resolved by the renderer from the Anton atlas. */
function T(text, size, color = INK, op = 1, x = 0, y = 0, rot = 0) {
  return `<text data-stage-label="${text}" data-size="${size}" fill="${color}" opacity="${n(clamp(op))}" x="${n(OX + x * SCALE)}" y="${n(OY + y * SCALE)}" transform="rotate(${n(rot)} ${n(OX + x * SCALE)} ${n(OY + y * SCALE)})" font-family="Anton-0.ttf"/>`;
}

/** place a cel at stage-local design coords; returns SVG in frame space */
function put(cel, x, y, s = 1, rot = 0, op = 1) {
  return `<g transform="translate(${n(OX + x * SCALE)} ${n(OY + y * SCALE)}) rotate(${n(rot)}) scale(${n(SCALE * s)})" opacity="${n(clamp(op))}">${cel}</g>`;
}
/* ---------- scene 1 · the warning (0.00 -> 5.44) ---------- */
function scene1(t) {
  const b = dur('beat01', 0), w = dur('warning', 4.52), end = dur('beat02', 5.44);
  const sm = dur('smart', 1.60);   // beat 1: "zyada SMART hain"
  const grow = u(t, b + .06, b + .46);
  const fade = 1 - u(t, end - .25, end);
  const op = clamp(grow * 1.6) * fade;
  let s = '';

  /* the empty hazard triangle lands first */
  s += put(triangleIcon(), 0, -60, .95 * (0.86 + 0.14 * E.back(grow)), 0, op);

  /* on "zyada SMART" the mark thickens from ink to a solid red stamp */
  if (on(t, sm)) {
    const k = u(t, sm, sm + .22);
    const sc = .95 * (1 + .10 * (1 - E.out(k)));
    s += put(`<g>${P('M0-56V22', 20, 'none', RED)}${C(0, 74, 16, RED)}</g>`, 0, -60, sc, 0, clamp(k * 2.4) * fade);
  }

  /* "to yeh video" (2.66): a red VIDEO tag drops in under the warning */
  if (on(t, 2.66)) {
    const kv = u(t, 2.66, 3.05);
    s += put(`<g><rect x="-88" y="-26" width="176" height="52" rx="10" fill="${RED}"/>`
      + `<circle cx="-52" cy="0" r="13" fill="${WHITE}"/><path d="M-47 -7L-38 0L-47 7Z" fill="${RED}"/>`
      + `<rect x="-26" y="-8" width="94" height="16" rx="4" fill="${WHITE}"/></g>`,
      0, 196 - 22 * (1 - E.back(kv)), .56, 0, clamp(kv * 1.8) * fade);
  }

  /* on WARNING, hazard ticks fire outward */
  if (on(t, w)) {
    const k = u(t, w, w + .5);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + .3;
      const r0 = 250 + 120 * E.out(k), r1 = r0 + 42;
      s += `<g transform="translate(${n(OX)} ${n(OY - 60 * SCALE)})">`
        + P(`M${n(Math.cos(ang) * r0)} ${n(Math.sin(ang) * r0)}L${n(Math.cos(ang) * r1)} ${n(Math.sin(ang) * r1)}`, 10, 'none', RED)
        + `</g>`;
    }
  }
  return s;
}

/* ---------- scene 2 · the law stated (5.44 -> 13.96) ---------- */
function scene2(t) {
  const b = dur('beat02', 5.44), end = dur('beat03', 13.96);
  const a48 = dur('laws48', 5.73), never = dur('never', 8.63), master = dur('master', 10.07), neecha = dur('neecha', 12.39);
  const fadeAll = 1 - u(t, end - .45, end);
  let s = '';

  /* (1) the book: "The 48 Laws of Power ka pehla law" */
  if (on(t, a48) && t < never + .3) {
    const k = u(t, a48, a48 + .55), o = (1 - u(t, never - .15, never + .2)) * fadeAll;
    s += put(actCardCel(), 0, -40, .58, -10 * (1 - E.out(k)), o * clamp(k * 1.5));
    /* a bookmark ribbon drops onto law one */
    s += put(P('M26-196V-118L44-134L62-118V-196Z', 7, RED), 0, -40, .58, 0, o * clamp(u(t, a48 + .35, a48 + .7) * 1.6));
    /* the card is closed away on "Law No. 1" so it never sits static */
    if (on(t, dur('lawno1', 7.47))) {
      const kc = u(t, dur('lawno1', 7.47), dur('lawno1', 7.47) + .45);
      s += put(actCardCel(), 0, -40 - 30 * E.in(kc), .58, -10 - 8 * kc, o * clamp(kc * 1.6));
    }
  }

  /* (2) "never outshine" — HE STANDS ON THE CROWN, then is pressed back down */
  if (on(t, never)) {
    const k1 = u(t, never, never + .5), k2 = u(t, master, master + .55), k3 = u(t, neecha, neecha + .5);
    const crownY = 96;
    s += put(crownIcon(), -18, crownY + 1.8 * Math.sin((t - never) * 1.3), .44, 0, clamp(k1 * 1.6) * fadeAll);
    /* the small figure climbs up and stands above the master's crown */
    const fig = art.figure({pose: 'stand', expression: 'smile'});
    const climb = tw(t, never + .45, neecha - .05, 120, -18, 'io');
    const press = tw(t, neecha, neecha + .5, 0, 120, 'in');
    /* a slow settle keeps the figure alive between words without jitter */
    const idle = 2.2 * Math.sin((t - never) * 1.6);
    const figY = climb + press * .9 + idle;
    s += put(fig.svg, -14, figY, .26, 0, clamp(u(t, never + .3, never + .75) * 1.6) * fadeAll);
    /* (3) "neecha mat dikhao": a hand presses him down off the crown */
    if (on(t, neecha - .15)) {
      const kh = u(t, neecha - .15, neecha + .35);
      const hand = art.drawings.hand(false);
      s += put(hand.svg, -14, figY - 62 - 26 * (1 - E.out(kh)), .30, 90, clamp(kh * 1.7) * fadeAll);
      /* and the crown is struck flat */
      s += put(P('M-150 150H130', 11, 'none', RED), 0, 0, 1, 0, clamp(k3 * 1.7) * fadeAll);
    }
  }
  return s;
}

/* ---------- scene 3 · France 1661, Fouquet builds (13.96 -> 21.12) ---------- */
function scene3(t) {
  const b = dur('beat03', 13.96), end = dur('beat04', 21.12);
  const fouquet = dur('fouquet', 15.72), palace = dur('palace', 19.59);
  const [back, towers, court] = palaceCels();
  const fade = 1 - u(t, end - .45, end);
  let s = '';
  s += T('FRANCE', 64, RED, clamp(u(t, b + .08, b + .4) * 1.8) * fade, 0, -195);
  s += T('1661', 64, INK, clamp(u(t, b + .22, b + .55) * 1.8) * fade, 0, -132);
  /* the palace assembles from "Fouquet ne ... banwaya" -> "palace" */
  s += put(back, 0, 58, .52, 0, clamp(u(t, b + .05, b + .5)) * fade);
  if (on(t, fouquet)) {
    const k = u(t, fouquet, fouquet + .5);
    s += put(towers, 0, 58 - 10 * k, .52, 0, clamp(u(t, fouquet, fouquet + .5)) * fade);
  }
  /* the king is named: his crown appears above the rising palace */
  if (on(t, dur('king', 16.78))) {
    const kk = u(t, dur('king', 16.78), dur('king', 16.78) + .5);
    s += put(crownIcon(), 0, -92 + 14 * (1 - E.out(kk)), .26, 0, clamp(kk * 1.7) * fade);
  }
  /* "Louis" (17.13): the upper storey rises */
  if (on(t, dur('louis', 17.13))) {
    const ku = u(t, dur('louis', 17.13), dur('louis', 17.13) + .55);
    s += put(P('M-58-58V-116Q-58-132 -42-132H42Q58-132 58-116V-58', 7, WHITE), 0, 58 - 14 * E.out(ku), .52, 0, clamp(ku * 1.7) * fade);
  }
  if (on(t, palace)) {
    const k = u(t, palace, palace + .55);
    s += put(court, 0, 58, .52, 0, clamp(k * 1.6) * fade);
  }
  return s;
}

/* ---------- scene 4 · the guests crown it "too royal" (21.12 -> 26.12) ---------- */
function scene4(t) {
  const b = dur('beat04', 21.12), end = dur('beat05', 26.12);
  const mehman = dur('mehman', 21.73), royal = dur('royal', 25.39);
  const [, towers] = palaceCels();
  const fade = 1 - u(t, end - .35, end);
  let s = '';
  s += put(towers, 0, 70, .52, 0, fade);
  /* the compliment becomes the crime: the palace is crowned */
  if (t > mehman + .35) {
    const k = u(t, mehman + .35, mehman + .95);
    s += put(crownIcon(), 0, -150 + 40 * E.out(k), .40, 10 * (1 - E.out(k)), clamp(k * 1.6) * fade);
  }
  /* "zyada" (24.78): the stamp is already in the air, tilting in */
  if (on(t, dur('zyada', 24.78)) && t < royal) {
    const kz = u(t, dur('zyada', 24.78), royal);
    s += put(`<rect x="-150" y="-42" width="300" height="84" rx="6" fill="${RED}"/>`, 0, 150 - 58 * (1 - E.out(kz)), .74, -5 - 6 * (1 - kz), clamp(kz * 1.5) * fade);
    s += T('TOO ROYAL', 96, WHITE, clamp(kz * 1.6) * fade, 0, 150 - 58 * (1 - E.out(kz)), -5 - 6 * (1 - kz));
  }
  /* "Yeh to KING se bhi" (23.25): the crown lifts off the palace as the claim is made */
  if (on(t, 23.25) && t < royal) {
    const kl = u(t, 23.25, royal);
    s += put(crownIcon(), 0, -150 + 40 * E.out(kl) - 34 * E.in(kl), .40, 12 * kl, fade);
  }
  if (on(t, royal)) {
    const k = u(t, royal, royal + .35);
    s += put(`<rect x="-150" y="-42" width="300" height="84" rx="6" fill="${RED}"/>`, 0, 140, .70 + .10 * E.back(k), -5, clamp(k * 1.7) * fade);
    s += T('TOO ROYAL', 96, WHITE, clamp(k * 1.8) * fade, 0, 140, -5);
  }
  return s;
}

/* ---------- scene 5 · the smile, then jalan (26.12 -> 31.72) ---------- */
function kingFace(mood, k) {
  /* close-up: a crown, a round face, and a mouth that is the story beat */
  let f = `<circle cx="0" cy="20" r="120" fill="${WHITE}" stroke="${INK}" stroke-width="10"/>`;
  f += `<circle cx="-42" cy="-6" r="9" fill="${INK}"/><circle cx="42" cy="-6" r="9" fill="${INK}"/>`;
  if (mood === 'smile') f += P('M-62 62Q0 118 62 62', 11, 'none', INK);
  if (mood === 'flat') f += P('M-62 84H62', 11, 'none', INK);
  if (mood === 'frown') f += P('M-62 96Q0 44 62 96', 11, 'none', INK);
  /* a brow drops as the insult lands */
  if (mood !== 'smile') f += P('M-58 -46L-20 -34M58 -46L20 -34', 9, 'none', INK);
  return f;
}
function scene5(t) {
  const b = dur('beat05', 26.12), end = dur('beat06', 31.72);
  const mus = dur('muskura', 26.62), tar = dur('tareef', 27.61), jal = dur('jalan', 30.11);
  const fade = 1 - u(t, end - .3, end);
  let s = '';
  const mood = t < jal + .25 ? 'smile' : (t < jal + .6 ? 'flat' : 'frown');
  const faceOp = clamp(u(t, b + .05, b + .45) * 1.4) * fade;
  const enter = clamp(u(t, b + .05, b + .45) * 1.4) * fade;
  /* he keeps moving through the compliment: the head turns and the crown bobs */
  const sway = 3.2 * Math.sin((t - b) * 2.1);
  const bob = 4.5 * Math.sin((t - b) * 2.6 + .6);
  s += put(crownIcon(), 0 + sway * .55, -168 + bob, .34, sway * 1.4, enter);
  s += put(kingFace(mood), sway, 48 + bob * .5, .82, sway * .5, enter);
  /* the eyes track the speaker */
  s += `<g transform="translate(${n(OX + sway * SCALE)} ${n(OY + (48 + bob * .5) * SCALE)}) scale(${n(SCALE * .82)})">`
    + `<circle cx="${n(-42 + 5 * Math.sin((t - b) * 1.7))}" cy="-6" r="9" fill="${INK}"/>`
    + `<circle cx="${n(42 + 5 * Math.sin((t - b) * 1.7))}" cy="-6" r="9" fill="${INK}"/></g>`;
  /* "lekin andar hi andar" (28.86): the smile tightens before the flame */
  if (on(t, dur('andar', 28.86))) {
    const ka = u(t, dur('andar', 28.86), dur('andar', 28.86) + .6);
    s += put(P('M-52 96Q0 96 52 96', 6, 'none', MUTE), 0, 48, 1, 0, ka * .5 * fade);
  }
  /* the compliment is spoken, then something burns behind the eyes */
  if (on(t, jal)) {
    const k = u(t, jal, jal + .55);
    s += put(flameCel(), 0, 48, .30 + .08 * E.out(k), 0, clamp(k * 1.5) * fade);
    if (t > jal + .2) s += put(flameCel(), -74, 26, .18, -14, clamp(u(t, jal + .2, jal + .6) * 1.5) * fade);
    if (t > jal + .3) s += put(flameCel(), 74, 26, .18, 14, clamp(u(t, jal + .3, jal + .7) * 1.5) * fade);
  }
  return s;
}

/* ---------- scene 6 · arrest and jail (31.72 -> 37.32) ---------- */
function scene6(t) {
  const b = dur('beat06', 31.72), end = dur('beat07', 37.32);
  const haft = dur('hafton', 31.99), gir = dur('giraftar', 33.36), jail = dur('jail', 36.65);
  const fade = 1 - u(t, end - .35, end);
  let s = '';
  /* weeks peel away */
  if (on(t, haft)) {
    for (let i = 0; i < 3; i++) {
      const k = u(t, haft + i * .2, haft + i * .2 + .5);
      s += put(calendarCel(), -100 + i * 100, -180, .26, -16 * E.out(k),
        clamp(k * 1.5) * fade * (1 - u(t, gir + .1, gir + .8)));
    }
  }
  /* bars close over the palace on "giraftar": the clip lives in the cel's own space */
  if (on(t, gir)) {
    const k = u(t, gir - .22, gir);
    const settle = t >= gir ? Math.exp(-(t - gir) * 7) * Math.sin((t - gir) * 46) : 0;
    const [, towers] = palaceCels();
    const barScale = .50;
    const celTop = -226, celSpan = 452;
    const reveal = celSpan * E.in(k);
    s += put(towers, 0, 96, .34, 0, .34 * fade);
    s += putClipped(
      barsCel().replace(/stroke-width="11"/g, 'stroke-width="17"').replace(/stroke-width="12"/g, 'stroke-width="19"'),
      0, 16 + settle * 5, barScale, 0, fade,
      {x: -210, y: celTop, w: 420, h: Math.max(0, reveal)}
    );
  }
  /* "baaki" (34.73): a second row of bars drops in */
  if (on(t, dur('baaki', 34.73))) {
    const kb = u(t, dur('baaki', 34.73), dur('baaki', 34.73) + .3);
    s += putClipped(`<path d="M-186-210H186M-186 210H186" stroke="${INK}" stroke-width="19" fill="none" stroke-linecap="round"/>`,
      0, 16, .5, 0, clamp(kb * 2) * fade, {x: -210, y: 190, w: 420, h: 24});
  }
  /* the law is restated (37.32): the bars fade back to show the cell */
  if (on(t, dur('lawno2', 37.32))) {
    const kr = u(t, dur('lawno2', 37.32), dur('lawno2', 37.32) + .6);
    s += put(P('M-190 0H190', 6, 'none', MUTE), 0, 210, 1, 0, clamp(kr * 1.4) * .7 * fade);
  }
  /* "saari zindagi" (35.83): a small hourglass turns beside the bars */
  if (on(t, dur('zindagi', 35.83))) {
    const kz = u(t, dur('zindagi', 35.83), dur('zindagi', 35.83) + .55);
    s += put(`<g>${P('M-30-44H30L-26 44H26Z', 7, 'none', INK)}${P('M-24-36H24L-22 34H22Z', 5, 'none', GOLD)}</g>`,
      -150, 150, .5, 20 * kz, clamp(kz * 1.7) * fade);
  }
  if (on(t, jail)) {
    const k = u(t, jail, jail + .6);
    s += put(keyCel(), 152, 196, .30, -80 * E.out(k), clamp(k * 1.6) * fade);
  }
  return s;
}

/* ---------- scene 7 · insecure (37.32 -> 45.12) ---------- */
function scene7(t) {
  const b = dur('beat07', 37.32), end = dur('beat08', 45.12);
  const ins = dur('insecure', 39.55), inaam = dur('inaam', 44.26);
  const fade = 1 - u(t, end - .45, end);
  let s = '';
  s += put(crownIcon(), 0, -178, .38, 0, clamp(u(t, b + .1, b + .55)) * fade);
  const f = art.figure({pose: 'stand', expression: 'surprise'});
  /* he stays on stage for the whole beat; only his posture changes */
  s += put(f.svg, 0, 92 + 3 * Math.sin((t - ins) * 2.2), .30, 0, clamp(u(t, ins, ins + .5)) * fade);
  /* a bracket pins him in place */
  if (on(t, ins)) {
    const k = u(t, ins, ins + .55);
    s += put(P('M-96 -70H96', 9, 'none', INK), 0, 62, 1, 0, clamp(k * 1.6) * fade);
  }
  /* "...mat karo" (40.54): the bracket clamps shut */
  if (on(t, dur('karo', 40.54))) {
    const kk = u(t, dur('karo', 40.54), dur('karo', 40.54) + .35);
    s += put(P('M-96 -70H96', 9, 'none', RED), 0, 62 + 8 * kk, 1, 0, clamp(kk * 1.6) * fade);
  }
  /* "hai." (42.03): the crown tilts as the reward logic lands */
  if (on(t, dur('hai2', 42.03))) {
    const kh = u(t, dur('hai2', 42.03), dur('hai2', 42.03) + .6);
    s += put(P('M0-196V-232', 7, 'none', GOLD), 0, 0, 1 + .2 * E.out(kh), 0, kh * fade);
  }
  /* "uska INAAM hai" — the reward is handed down */
  if (on(t, inaam)) {
    const k = u(t, inaam, inaam + .55);
    /* the trophy stays held from INAAM through the end of the beat, so it never pops out */
    const hold = 1 - u(t, end - .45, end - .1);
    s += put(trophyCel(), 145, 60 + 30 * E.out(k), .30, 0, clamp(k * 1.6) * fade * hold);
  }
  return s;
}

/* ---------- scene 8 · give the credit (45.12 -> 51.64) ---------- */
function scene8(t) {
  const b = dur('beat08', 45.12), end = dur('beat09', 51.64);
  const credit = dur('credit', 46.30), talent = dur('talent', 47.73);
  const bas = dur('bas', 49.62), dikhao = dur('dikhao', 51.05);
  const fade = 1 - u(t, end - .45, end);
  let s = '';

  /* he is on stage from the first frame of the beat and never leaves */
  const f = art.figure({pose: 'stand', expression: 'smile'});
  s += put(f.svg, -55, 70 + 3 * Math.sin(t * 2.0), .34, 0, clamp(u(t, b + .06, b + .45)) * fade);

  /* "lekin CREDIT master ko do" (46.30): the trophy leaves his hands */
  if (on(t, credit)) {
    const k = u(t, credit, credit + .85);
    const tx = tw(t, credit, credit + .85, -55, 140, 'io');
    const ty = tw(t, credit, credit + .85, 40, 74, 'io');
    s += put(trophyCel(), tx, ty, .30, 0, clamp(k * 1.8) * fade);
    if (t > credit + .75) s += put(checkCel(96, 92), 0, 0, .85, 0, u(t, credit + .75, credit + 1.05) * fade);
  }

  /* "Talent chhupana nahi" (47.73): a star rises, unhidden */
  if (on(t, talent)) {
    const k = u(t, talent, talent + .6);
    s += put(starCel(), -150, -140 - 30 * E.out(k), .36, 0, clamp(k * 1.6) * fade);
  }

  /* "bas" (49.62): the tray is set down */
  if (on(t, bas)) {
    const kb = u(t, bas, bas + .45);
    s += put(`<rect x="-64" y="-9" width="128" height="16" rx="6" fill="${WHITE}" stroke="${INK}" stroke-width="6"/>`,
      140, 104 - 8 * E.out(kb), .46, 0, clamp(kb * 1.8) * fade);
  }

  /* "usay neecha mat dikhao" (51.05): the downward arrow is refused */
  if (on(t, dikhao)) {
    const kd = u(t, dikhao, dikhao + .5);
    s += put(arrowCel(), 118, 150 + 30 * E.in(kd), .34, 0, clamp(kd * 1.7) * fade);
    if (kd > .55) s += put(crossCel(), 118, 200, .24, 0, clamp((kd - .55) * 3) * fade);
  }
  return s;
}

/* ---------- scene 9 · memory of the insult (51.64 -> 56.76) ---------- */
function scene9(t) {
  const b = dur('beat09', 51.64), end = dur('beat10', 56.76);
  const kam = dur('kamyabi', 51.92), beiz = dur('beizzati', 54.70);
  const fade = 1 - u(t, end - .3, end);
  let s = '';
  /* successes fade from memory */
  [0, 1].forEach(i => {
    const k = u(t, kam + i * .25, kam + i * .25 + .45);
    const gone = u(t, beiz - .25, beiz + .35);
    const op = clamp(k * 1.6) * (1 - gone * .95) * fade;
    s += put(`<rect x="-130" y="${-150 + i * 86}" width="260" height="62" rx="5" fill="${WHITE}" stroke="${INK}" stroke-width="6"/>`,
      0, 0, 1, -5 + i * 4, op);
    s += put(checkCel(-104, -124 + i * 86), 0, 0, .8, 0, op);
  });
  /* "bhool jate hain" (52.75): the ticks fade with the memory */
  if (on(t, dur('bhool', 52.75))) {
    const kb = u(t, dur('bhool', 52.75), dur('bhool', 52.75) + .7);
    s += put(`<rect x="-130" y="-150" width="260" height="148" rx="5" fill="${WHITE}" opacity="${n(.5 * kb)}"/>`, 0, 0, 1, 0, fade * .35);
  }
  /* the insult stays branded */
  if (on(t, beiz)) {
    const k = u(t, beiz, beiz + .5);
    s += put(`<rect x="-150" y="-42" width="300" height="84" rx="6" fill="${RED}"/>`, 0, 128, .70 + .10 * E.back(k), -3, clamp(k * 1.7) * fade);
    s += T('BEIZZATI', 84, WHITE, clamp(k * 1.8) * fade, 0, 128, -3);
    s += put(flameCel(), 0, 18, .34, 0, clamp(k * 1.5) * fade);
  }
  return s;
}

/* ---------- scene 10 · close: Law One (56.76 -> 61.04) ---------- */
function scene10(t) {
  const b = dur('beat10', 56.76), end = 61.04;
  const law = dur('lawone', 57.25), fol = dur('follow', 59.21);
  /* hold the card to the last frame; the video ends on the CTA, not on an empty plate */
  const fade = 1 - .10 * u(t, end - .30, end);
  let s = '';
  s += put(crownIcon(), 0, -150, .46 + .05 * E.out(u(t, b + .1, b + .6)), 0, clamp(u(t, b + .1, b + .5)) * fade);
  if (on(t, law)) {
    const k = u(t, law, law + .45);
    s += T('LAW ONE', 132, INK, clamp(k * 1.8) * fade, 0, 10);
    s += put(P('M-180 72H180', 9, 'none', GOLD), 0, 0, .9 + .1 * E.back(k), 0, clamp(k * 1.8) * fade);
  }
  if (on(t, fol)) {
    const k = u(t, fol, fol + .45);
    s += put(`<rect x="-150" y="-34" width="300" height="68" rx="34" fill="${INK}"/>`, 0, 155, .88 + .12 * E.back(k), 0, clamp(k * 1.9) * fade);
    s += T('FOLLOW FOR LAW 2', 46, WHITE, clamp(k * 1.9) * fade, 0, 155);
  }
  return s;
}

const SCENES = [scene1, scene2, scene3, scene4, scene5, scene6, scene7, scene8, scene9, scene10];

/* ---------- stage entry ---------- */
function scene(t) {
  if (!Number.isFinite(t) || t < 0) throw Error('Choose a nonnegative story time.');
  const bounds = [0, A.beat02, A.beat03, A.beat04, A.beat05, A.beat06, A.beat07, A.beat08, A.beat09, A.beat10, 61.04];
  let i = 0;
  for (let k = 0; k < SCENES.length; k++) if (t >= bounds[k]) i = k;
  return SCENES[i](t);
}

module.exports = {scene, draw: scene, W, H, PANEL, SCALE, OX, OY};
