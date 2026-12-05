/* B5 portrait renderer · Law 1 "Never Outshine the Master" · 1080x1920
   New-story composition: stage occupies the upper frame, presenter the lower band,
   captions sit between them. Exports frame(t) and qualityFrame(t) per the B5
   production gate (qualityFrame draws the same picture path without captions,
   title overlays, camera or noise). */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const stage = require('./stage.cjs');
const gestures = require('./presenter-gestures.cjs');
const config = require('./config.json');
const ROOT = __dirname, FPS = config.fps, W = config.width, H = config.height,
      DURATION = config.duration, N = Math.round(FPS * DURATION);
const ink = '#1E1C1A', red = '#D7372C', gray = '#858079', paper = '#EBE7E1';
const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'word-timings.json'))).words;
const groups = JSON.parse(fs.readFileSync(path.join(ROOT, 'caption-groups.json')));
const levels = JSON.parse(fs.readFileSync(path.join(ROOT, 'speech-levels.json')));
const atlas = JSON.parse(fs.readFileSync(path.join(ROOT, 'font-atlas.json')));
const uri = f => 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, f)).toString('base64');
for (const a of Object.values(atlas)) a.uri = uri(a.file);
const paperURI = uri('assets/paper.png');
const src = fs.readFileSync(path.join(ROOT, config.presenter.rig), 'utf8');
const defs = src.match(/<defs>([\s\S]*?)<\/defs>/)[1];
const rawHead = src.slice(src.indexOf('<g id="head"'), src.indexOf('    <!-- Foreground hands')).trim();
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u;
const n = x => Math.round(x * 1000) / 1000;
const out = u => 1 - Math.pow(1 - clamp(u), 3);
const pulse = (t, c, w) => Math.exp(-Math.pow((t - c) / w, 2));
const P = (d, color = ink, width = 7) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/* Glyph tiles: white art tinted through a mask, so one tile serves any colour. */
function tileOf(text) {
  const a = atlas[`Instrument-Sans-1.ttf|52|-1.6|#FBFAF8|${text}`];
  if (!a) throw Error('No caption tile: ' + text);
  return a;
}
/* Anton stage-label tile in any tint, via the same white-art mask approach. */
function stageLabel(text, size, color, op = 1, rot = 0, cx = 0, cy = 0) {
  const a = atlas[`Anton-0.ttf|${size}|0|#FBFAF8|${text}`];
  if (!a) return '';
  const w = a.width, h = a.image_height - a.pad * 2;
  /* centre the ink box on the anchor: baseline sits half the cap height below it */
  const x = -w / 2, y = -h / 2;
  const id = 'lbl' + (stageLabel._n = (stageLabel._n || 0) + 1);
  const m = `<mask id="${id}" maskUnits="userSpaceOnUse" x="${n(x - a.pad)}" y="${n(y - a.pad)}" width="${a.image_width}" height="${a.image_height}"><image x="${n(x - a.pad)}" y="${n(y - a.pad)}" width="${a.image_width}" height="${a.image_height}" href="${a.uri}"/></mask>`;
  return `<g transform="translate(${n(cx)} ${n(cy)}) rotate(${n(rot)})" opacity="${n(clamp(op))}"><defs>${m}</defs><rect x="${n(x - a.pad)}" y="${n(y - a.pad)}" width="${a.image_width}" height="${a.image_height}" fill="${color}" mask="url(#${id})"/></g>`;
}

/* ---------- presenter: accepted Spider rig, scaled into the bottom band ---------- */
const blinks = [];
let seed = 90210;
for (let t = 2.2; t < DURATION;) { blinks.push(t); seed = (1664525 * seed + 1013904223) >>> 0; t += 2.6 + seed / 4294967296 * 2.0; }

function talking(t) {
  const w = words.find(x => t >= x.start && t < x.end);
  // The mouth follows the measured RMS envelope of the approved dry narration,
  // not a synthetic carrier. Plosive onsets are closed to avoid a motor-boat jaw.
  let amp = levels[Math.min(N - 1, Math.max(0, Math.floor(t * FPS)))] || 0;
  if (!w) amp = 0;
  else if (/^[bmp]/i.test(w.text) && (t - w.start) < 0.09) amp *= 0.10;
  return { amp, w };
}
function mouth(a) {
  if (a < .09) return P('M600 477Q638 491 674 476', ink, 5.5);
  const b = 489 + a * 32;
  return `<path d="M592 475Q635 ${465 - a * 4} 680 474Q672 ${b + 5} 637 ${b}Q603 ${b + 3} 592 475Z" fill="#311D22" stroke="${ink}" stroke-width="5.5" stroke-linejoin="round"/><path d="M599 476Q636 ${470 - a * 3} 673 475L666 484Q636 490 606 484Z" fill="#FFF9E9"/>${P(`M617 ${b - 6}Q637 ${b - 15} 656 ${b - 6}`, '#DC776E', 6)}`;
}
function hand(x, y, r = 0, scale = 1, open = false) {
  const shape = open === 'point' ? 'M-29 21L-36 3Q-40-6-33-10Q-27-12-22-4L-23-56Q-24-68-14-68Q-5-67-5-55L-3-18Q6-27 14-16Q22-24 29-12Q40-15 42-2L39 13Q32 30 11 30Z'
    : (open === true || open === 'palm') ? 'M-22 20Q-33 5-31-12L-29-43Q-28-54-20-53Q-12-52-12-41L-11-23L-9-58Q-8-69 1-68Q10-66 10-56L11-25L17-52Q20-63 28-60Q36-57 33-47L27-17L38-36Q44-45 51-39Q57-33 50-23L31 13Q25 28 7 30Z'
    : 'M-26 3Q-26-13-13-19L9-22Q20-23 23-14L27 4Q26 18 12 22L-11 24Q-24 21-26 3Z';
  return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${scale})" fill="#DE4438" stroke="${ink}" stroke-width="5" stroke-linejoin="round"><path d="${shape}"/>${P('M-12-15L-10 4M0-18L2 1M12-17L14-1M-20 8Q-5 13 7 11', ink, 2.6)}</g>`;
}
function rig(id, t, { x, y, s = 1, tilt = 0, amp = 0, blink = 0, left = [555, 720], right = [800, 650], open = false, leftStyle = open, rightStyle = open, leftRotation = -16, rightRotation = 17, legs = 0, sad = 0 } = {}) {
  let head = rawHead.replace('rotate(-7 635 355)', `rotate(${-7 + tilt} 635 355)`);
  const ey = (1 - .88 * blink) * (1 - .30 * sad);
  head = head.replace('id="eye-left"', `id="eye-left" transform="translate(531 358) scale(1 ${ey}) translate(-531 -358)"`)
             .replace('id="eye-right"', `id="eye-right" transform="translate(741 348) scale(1 ${ey}) translate(-741 -348)"`);
  head = head.replace(/\s*<\/g>\s*$/, `${mouth(amp)}</g>`);
  let body = P('M661 555Q649 661 679 788', ink, 14)
    + P(`M658 620Q${mix(658, left[0], .65) - 35} ${mix(620, left[1], .6)} ${left[0]} ${left[1]}`, ink, 14)
    + P(`M658 625Q${mix(658, right[0], .55) + 20} ${mix(625, right[1], .5) + 30} ${right[0]} ${right[1]}`, ink, 14);
  body += P(`M679 788Q${628 - legs * 15} 832 ${592 - legs * 20} 902L${551 - legs * 20} 920M679 788Q${727 + legs * 15} 825 ${767 + legs * 20} 891L${818 + legs * 20} 910`, ink, 14);
  body += `<g fill="#D94135" stroke="${ink}" stroke-width="6"><path d="M${581 - legs * 20} 894Q${601 - legs * 20} 901 ${601 - legs * 20} 914L${565 - legs * 20} 938Q${543 - legs * 20} 949 ${527 - legs * 20} 935Q${523 - legs * 20} 922 ${542 - legs * 20} 916Z"/><path d="M${764 + legs * 20} 883Q${750 + legs * 20} 898 ${760 + legs * 20} 915L${801 + legs * 20} 933Q${829 + legs * 20} 944 ${843 + legs * 20} 929Q${847 + legs * 20} 916 ${822 + legs * 20} 909Z"/></g>`;
  const inner = body + head + hand(...left, leftRotation, 1, leftStyle) + hand(...right, rightRotation, 1, rightStyle);
  const wrapped = (`<defs>${defs}</defs><g fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`)
    .replace(/head-silhouette/g, `sil-${id}`).replace(/mask-clip/g, `clip-${id}`);
  return `<g transform="translate(${x} ${y}) scale(${s}) translate(-638 -355)">${wrapped}</g>`;
}

function presenter(t, withExpression = true) {
  const speech = talking(t);
  const blink = Math.max(0, ...blinks.map(c => pulse(t, c, .045)));
  const gesture = gestures.pose(t);
  const p = config.presenter;
  return rig('narrator', t, {
    x: p.x, y: p.y, s: p.scale,
    tilt: 1.1 * Math.sin(t * 1.5),
    amp: withExpression ? speech.amp : 0,
    blink: withExpression ? blink : 0,
    ...(withExpression ? gesture : {}),
    legs: .12,
  });
}

/* ---------- captions: up to 3 semantic lines, centred in the gap band ---------- */
function captions(t) {
  let gi = groups.findIndex((g, i) => t >= words[g.lines[0][0]].start &&
    (i === groups.length - 1 ? t < DURATION : t < words[groups[i + 1].lines[0][0]].start - .015));
  if (gi < 0) return '';
  const g = groups[gi];
  let html = '';
  const LINE_H = 64, BASE0 = 1258 + (g.lines.length === 1 ? 64 : 0);
  for (let li = 0; li < g.lines.length; li++) {
    const indices = g.lines[li];
    // measure the line so it can be centred
    let total = 0;
    for (const idx of indices) { const a = tileOf(words[idx].screen); total += a.width + (idx === g.key ? 20 : 0) + 11; }
    let x = (W - total) / 2 + 6;
    const baseline = BASE0 + li * LINE_H;
    for (const idx of indices) {
      const w = words[idx], a = tileOf(w.screen), key = idx === g.key;
      const ww = a.width + (key ? 20 : 0), dt = t - w.start;
      if (dt >= 0) {
        const u = clamp(dt / .18), col = key ? mixCol('#F6CEC8', '#FBFAF8', u) : mixCol('#B5AFA7', ink, u);
        const px = x - a.pad, py = baseline - a.baseline;
        const mask = `<mask id="cap-${idx}" maskUnits="userSpaceOnUse" x="${px}" y="${py}" width="${a.image_width}" height="${a.image_height}"><image x="${px}" y="${py}" width="${a.image_width}" height="${a.image_height}" href="${a.uri}"/></mask>`;
        let elem = `<defs>${mask}</defs><rect x="${px}" y="${py}" width="${a.image_width}" height="${a.image_height}" fill="${col}" mask="url(#cap-${idx})"/>`;
        if (key) elem = `<rect x="${x - 8}" y="${baseline - 48}" width="${ww + 16}" height="62" rx="4" fill="${red}"/>` + elem;
        html += elem;
      }
      x += ww + 11;
    }
  }
  return html;
}
function mixCol(a, b, u) {
  return '#' + [1, 3, 5].map(i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), u)).toString(16).padStart(2, '0')).join('');
}

/* Stage type tokens -> Anton atlas art (same picture path for frame/qualityFrame). */
function resolveStageType(svg) {
  return svg.replace(/<text data-stage-label="([^"]*)" data-size="(\d+)" fill="([^"]*)" opacity="([^"]*)" x="([-\d.]+)" y="([-\d.]+)" transform="rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)"[^>]*\/>/g,
    (m, text, size, color, op, x, y, rot, cx, cy) =>
      stageLabel(text, +size, color, +op, +rot, +cx, +cy));
}

/* ---------- frame composition ---------- */
function compose(t, { captionsOn = true } = {}) {
  const account = '';
  const stageSvg = resolveStageType(String(stage.draw(t, {})));
  // mask the stage to its own band so story art can never overlap captions/presenter
  const {PANEL} = stage;
  const panel = `<defs><clipPath id="stage-clip"><rect x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.width}" height="${PANEL.height}" rx="28"/></clipPath></defs>`
    + `<rect x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.width}" height="${PANEL.height}" rx="28" fill="#FBFAF8" opacity=".72"/>`
    + `<g clip-path="url(#stage-clip)">${stageSvg}</g>`
    + `<rect x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.width}" height="${PANEL.height}" rx="28" fill="none" stroke="${ink}" stroke-width="3" opacity=".18"/>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`
    + `<rect width="${W}" height="${H}" fill="${paper}"/>`
    + `<image width="${W}" height="${H}" href="${paperURI}" opacity=".48"/>`
    + panel
    + presenter(t)
    + (captionsOn ? captions(t) : '')
    + `</svg>`);
}

function frame(t) { return compose(t, { captionsOn: true }); }
/* Same picture path, overlays disabled: no captions, no presenter expression,
   no global camera or noise. Used by the motion sampler. */
function qualityFrame(t) { return compose(t, { captionsOn: false }); }

/* productionAssets must name the actual accepted presenter artwork used above. */
const rigPath = path.resolve(ROOT, config.presenter.rig);
const productionAssets = [{
  path: config.presenter.rig,
  sha256: crypto.createHash('sha256').update(fs.readFileSync(rigPath)).digest('hex'),
}];

module.exports = { frame, qualityFrame, presenter, captions, productionAssets, blinks };
