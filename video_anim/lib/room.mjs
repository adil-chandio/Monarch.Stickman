/**
 * room.mjs — The room, painted entirely by code.
 *
 * The character never leaves this set: morning light through a tall window, a
 * round table with tea, a sideboard of books and a brass lamp, a painting, a
 * clock, a door. Every board, panel and stroke is computed — nothing imported.
 * The palette is chosen around the character: cool grey-green walls against the
 * warm lamp-like figure, and a single warm key from the window.
 */

import {clamp01, lerp, noise1, hash, PALETTE} from './draw.mjs';

const lerp3 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];

export const ROOM = {
  floorY: 1290,
  vp: [540, 1180],          // vanishing point for the floorboards
  windowRect: [92, 158, 448, 838],
  tableX: 415,
  tableTopY: 1332,
  tableTopW: 360,
  door: [884, 610, 1076, 1290],
};

/* ---------------------------------------------------------------- helpers */

function vgrad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [u, c] of stops) g.addColorStop(u, c);
  ctx.fillStyle = g;
}

function panel(ctx, x, y, w, h, {face = '#C7BFAE', edge = '#A79E8D', inset = 7} = {}) {
  vgrad(ctx, x, y, x, y + h, [[0, edge], [0.08, face], [0.5, face], [0.92, face], [1, edge]]);
  ctx.fillRect(x, y, w, h);
  // the bevel: a light line on top, a dark one below the inset
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#E8E1D2';
  ctx.fillRect(x + inset, y + inset, w - inset * 2, 2.2);
  ctx.fillStyle = '#8F8574';
  ctx.fillRect(x + inset, y + h - inset - 2.2, w - inset * 2, 2.2);
  ctx.globalAlpha = 1;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ------------------------------------------------------------- back wall */

export function paintWall(ctx, W, H) {
  // the wall: warm grey with a green cast, darker in the corners
  vgrad(ctx, 0, 0, 0, ROOM.floorY, [[0, '#5E6259'], [0.42, '#6E7267'], [0.8, '#7A7D70'], [1, '#575B52']]);
  ctx.fillRect(0, 0, W, ROOM.floorY + 2);
  // vertical plank seams in the plaster, very faint
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = '#3E423B';
  ctx.lineWidth = 2;
  for (let x = 40; x < W; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ROOM.floorY);
    ctx.stroke();
  }
  ctx.restore();

  // wainscot: a dado rail and recessed panels along the bottom of the wall
  ctx.fillStyle = '#454842';
  ctx.fillRect(0, ROOM.floorY - 178, W, 16);
  vgrad(ctx, 0, ROOM.floorY - 178, 0, ROOM.floorY - 160, [[0, '#75786B'], [0.5, '#565950'], [1, '#383B35']]);
  ctx.fillRect(0, ROOM.floorY - 178, W, 16);
  for (let i = 0; i < 5; i++) {
    const px = 46 + i * 226;
    panel(ctx, px, ROOM.floorY - 152, 172, 128, {face: '#62655B', edge: '#454842', inset: 9});
  }

  // a picture rail with a warm cove of light just under the ceiling
  vgrad(ctx, 0, 86, 0, 130, [[0, '#7D8074'], [1, 'rgba(125,128,116,0)']]);
  ctx.fillRect(0, 86, W, 44);
}

/* ------------------------------------------------------------------ floor */

export function paintFloor(ctx, W, H) {
  // floorboards in perspective: fanned seams + cross joints, warm mid-brown
  vgrad(ctx, 0, ROOM.floorY, 0, H, [[0, '#4A3A30'], [0.28, '#5B493C'], [0.75, '#6B564A'], [1, '#332922']]);
  ctx.fillRect(0, ROOM.floorY, W, H - ROOM.floorY);
  const [vx, vy] = ROOM.vp;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, ROOM.floorY, W, H - ROOM.floorY);
  ctx.clip();
  ctx.strokeStyle = '#2A201A';
  ctx.globalAlpha = 0.8;
  const seams = [-520, -280, -60, 150, 370, 600, 830, 1070];
  for (const sx of seams) {
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.lineTo(sx, H + 40);
    ctx.stroke();
  }
  // board end-joints: a few horizontal cuts at growing intervals
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 4; i++) {
    const y = ROOM.floorY + 52 + i * 148 + (i * 41) % 60;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y + (i % 2 ? 8 : -6));
    ctx.stroke();
  }
  ctx.restore();
  // baseboard shadow line where the floor meets the wall
  ctx.fillStyle = 'rgba(20,15,12,0.55)';
  ctx.fillRect(0, ROOM.floorY - 4, W, 10);
}

/* ----------------------------------------------------------------- window */

export function paintWindow(ctx) {
  const [x0, y0, x1, y1] = ROOM.windowRect;
  const w = x1 - x0, h = y1 - y0;

  // the frame: deep cream, chunky enough to cast its own shade
  vgrad(ctx, x0 - 26, y0 - 26, x1 + 26, y1 + 26, [[0, '#6E685A'], [0.25, '#8A8374'], [0.5, '#5A544A'], [0.75, '#8A8374'], [1, '#57524A']]);
  ctx.fillRect(x0 - 26, y0 - 26, w + 52, h + 74);

  // the view: a cold dawn sky going hot at the horizon, rooftops below
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, w, h);
  ctx.clip();
  vgrad(ctx, 0, y0, 0, y1, [
    [0, '#3E4A5C'], [0.36, '#586B80'], [0.62, '#8A8B8A'], [0.80, '#C4A878'], [0.93, '#E3B878'], [1, '#F2C98A'],
  ]);
  ctx.fillRect(x0, y0, w, h);
  // the sun, half-risen behind the rooftops
  const sunX = x0 + w * 0.66, sunY = y1 - h * 0.16;
  const sg = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 150);
  sg.addColorStop(0, '#FFF6DC');
  sg.addColorStop(0.28, '#FFE9B0');
  sg.addColorStop(1, 'rgba(255,233,176,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(x0, y0, w, h);
  ctx.fillStyle = '#FFF9E4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
  // far rooftops: two ridgelines, one cooler and further
  const ridge = (base, amp, seed, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x0, y1);
    ctx.lineTo(x0, base);
    let x = x0;
    let i = 0;
    while (x < x1) {
      const step = 34 + noise1(seed + i * 3.1) * 30;
      const peak = base - noise1(seed + i * 7.7) * amp;
      ctx.lineTo(x + step * 0.5, peak);
      ctx.lineTo(x + step, base - noise1(seed + i * 5.3) * amp * 0.25);
      x += step;
      i++;
    }
    ctx.lineTo(x1, y1);
    ctx.closePath();
    ctx.fill();
  };
  ridge(y1 - h * 0.30, 34, 3.7, '#4A4A55');
  ridge(y1 - h * 0.17, 44, 9.2, '#2E2C33');
  // two birds, just marks
  ctx.strokeStyle = '#33313B';
  ctx.lineWidth = 2.4;
  for (const [bx, by, s] of [[x0 + w * 0.3, y0 + h * 0.3, 8], [x0 + w * 0.44, y0 + h * 0.22, 6]]) {
    ctx.beginPath();
    ctx.moveTo(bx - s, by);
    ctx.quadraticCurveTo(bx - s * 0.4, by - s * 0.8, bx, by);
    ctx.quadraticCurveTo(bx + s * 0.4, by - s * 0.8, bx + s, by);
    ctx.stroke();
  }
  // glass: a soft diagonal reflection so the pane reads as glass, not a hole
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(x0 + w * 0.16, y0);
  ctx.lineTo(x0 + w * 0.44, y0);
  ctx.lineTo(x0 + w * 0.16, y1);
  ctx.lineTo(x0 - w * 0.12, y1);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();

  // mullions: a cross plus a transom bar
  ctx.fillStyle = '#2B2A28';
  ctx.fillRect((x0 + x1) / 2 - 5, y0, 10, h);
  ctx.fillRect(x0, y0 + h * 0.38, w, 9);
  ctx.fillRect(x0, y0 + h * 0.68, w, 7);
  // sash edges
  ctx.strokeStyle = '#1E1D1B';
  ctx.lineWidth = 3;
  ctx.strokeRect(x0, y0, w, h);

  // the sill, catching light, with a small potted plant on it
  vgrad(ctx, x0 - 40, y1 + 16, x1 + 40, y1 + 44, [[0, '#8A8374'], [0.5, '#B9B09E'], [1, '#6B6456']]);
  ctx.fillRect(x0 - 40, y1 + 16, w + 80, 26);
  ctx.fillStyle = '#241F1A';
  ctx.fillRect(x0 - 40, y1 + 40, w + 80, 8);
  paintPlant(ctx, x1 - 34, y1 + 16, 0.62);
}

function paintPlant(ctx, x, baseY, s = 1) {
  // a snake plant: fan of blade-leaves, blotched
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);
  ctx.fillStyle = '#7A4B34';
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
  ctx.lineTo(19, -30);
  ctx.lineTo(-19, -30);
  ctx.closePath();
  ctx.fill();
  const blade = (dx, h, lean, w, c0, c1) => {
    ctx.save();
    ctx.translate(dx, -28);
    ctx.rotate(lean);
    const g = ctx.createLinearGradient(0, 0, 0, -h);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.quadraticCurveTo(-w * 0.8, -h * 0.6, 0, -h);
    ctx.quadraticCurveTo(w * 0.8, -h * 0.6, w, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  blade(-14, 120, -0.22, 7, '#3E5238', '#5F7A52');
  blade(-4, 152, -0.06, 8, '#465C3E', '#6E8A5E');
  blade(6, 132, 0.09, 7, '#3E5238', '#55704A');
  blade(16, 104, 0.3, 6, '#465C3E', '#5F7A52');
  ctx.restore();
}

/* ------------------------------------------------------- the sideboard */

export function paintSideboard(ctx) {
  const x = 636, y = 1004, w = 356, h = 284;
  // carcass
  vgrad(ctx, x, y, x, y + h, [[0, '#4A3226'], [0.12, '#5E4232'], [0.85, '#3A2A20'], [1, '#241811']]);
  ctx.fillRect(x, y, w, h);
  // top slab, lit
  vgrad(ctx, 0, y - 18, 0, y + 4, [[0, '#8A6247'], [0.55, '#6B4B36'], [1, '#3A2718']]);
  ctx.fillRect(x - 14, y - 18, w + 28, 22);
  ctx.fillStyle = 'rgba(255,235,205,0.28)';
  ctx.fillRect(x - 14, y - 18, w + 28, 4);
  // two door panels with brass knobs
  for (const dx of [30, 208]) {
    panel(ctx, x + dx, y + 44, 132, 170, {face: '#503A2C', edge: '#33241A', inset: 10});
    ctx.fillStyle = '#C9A24B';
    ctx.beginPath();
    ctx.arc(x + dx + (dx === 30 ? 118 : 14), y + 132, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(x + dx + (dx === 30 ? 116.5 : 12.5), y + 130.2, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  // legs
  ctx.fillStyle = '#241811';
  ctx.fillRect(x + 12, y + h, 18, 26);
  ctx.fillRect(x + w - 30, y + h, 18, 26);

  // on the slab: a brass lamp with an emerald shade
  const lx = x + 62, ly = y - 18;
  ctx.fillStyle = '#8F6B2E';
  ctx.beginPath();
  ctx.ellipse(lx, ly, 30, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(lx - 3.4, ly - 66, 6.8, 64);
  vgrad(ctx, lx - 34, ly - 118, lx + 34, ly - 64, [[0, '#1D5C4A'], [0.45, '#2E7A62'], [0.75, '#1D5C4A'], [1, '#103A2C']]);
  ctx.beginPath();
  ctx.moveTo(lx - 34, ly - 64);
  ctx.lineTo(lx - 22, ly - 118);
  ctx.lineTo(lx + 22, ly - 118);
  ctx.lineTo(lx + 34, ly - 64);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,205,0.5)';
  ctx.beginPath();
  ctx.ellipse(lx, ly - 63, 30, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // a stack of books under the lamp’s side
  const bx = x + 150;
  const books = [[96, 15, '#7A3B32'], [80, 13, '#33506B'], [66, 12, '#4B5E3F']];
  let by = ly;
  for (const [bw, bh, c] of books) {
    by -= bh;
    ctx.fillStyle = c;
    ctx.fillRect(bx - bw / 2, by, bw, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(bx - bw / 2, by, bw, 2);
  }
  // a small brass bowl
  ctx.fillStyle = '#A67C3A';
  ctx.beginPath();
  ctx.ellipse(x + 292, ly - 5, 30, 8, 0, Math.PI, 0);
  ctx.fill();
}

/* ------------------------------------------------------------- painting */

export function paintPainting(ctx) {
  const x = 668, y = 300, w = 268, h = 186;
  // ornate gilt frame: outer gold, inner bead
  vgrad(ctx, x, y, x + w, y + h, [[0, '#8F6B2E'], [0.25, '#D9B25F'], [0.5, '#7A5426'], [0.75, '#D9B25F'], [1, '#6B4A20']]);
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#3F2F14';
  ctx.fillRect(x + 13, y + 13, w - 26, h - 26);
  ctx.fillStyle = '#EAC97C';
  for (const [cx, cy] of [[x + 7, y + 7], [x + w - 7, y + 7], [x + 7, y + h - 7], [x + w - 7, y + h - 7]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // the canvas: an impressionist field at dusk
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 22, y + 22, w - 44, h - 44);
  ctx.clip();
  vgrad(ctx, 0, y + 22, 0, y + h - 22, [[0, '#5C5F74'], [0.45, '#8A6A63'], [0.72, '#C08B57'], [0.9, '#8A5F3F'], [1, '#4A382C']]);
  ctx.fillRect(x + 22, y + 22, w - 44, h - 44);
  // sun + field strokes
  ctx.fillStyle = '#F6DCA0';
  ctx.beginPath();
  ctx.arc(x + w * 0.62, y + h * 0.52, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.75;
  for (let i = 0; i < 26; i++) {
    const u = i / 25;
    const yy = y + h * 0.62 + u * (h * 0.3);
    ctx.strokeStyle = ['#E4B46F', '#B87F4E', '#7A5636', '#E8C888'][i % 4];
    ctx.lineWidth = 2.4 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x + 24 + noise1(i * 1.7) * 30, yy);
    ctx.lineTo(x + w - 26 - noise1(i * 2.9) * 44, yy + noise1(i * 4.3) * 3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ------------------------------------------------------------------ door */

export function paintDoor(ctx, sunK = 0) {
  const knobGlow = 0.55 + 0.45 * Math.max(0, Math.min(1, sunK));
  const [x0, y0, x1, y1] = ROOM.door;
  const w = x1 - x0;
  // the door: deep green, painted, heavier at the edges
  vgrad(ctx, x0, y0, x1, y0, [[0, '#232B26'], [0.18, '#31413A'], [0.5, '#3E5147'], [0.82, '#31413A'], [1, '#1E2621']]);
  ctx.fillRect(x0, y0, w, y1 - y0);
  // panels
  for (const [py, ph] of [[y0 + 30, 210], [y0 + 286, 150], [y0 + 482, 150]]) {
    panel(ctx, x0 + 20, py, w - 40, ph, {face: '#364740', edge: '#222B26', inset: 8});
  }
  // the knob, catching the window light
  // halo swells with the dawn arc
  ctx.save();
  ctx.globalAlpha = 0.35 * knobGlow;
  const halo = ctx.createRadialGradient(x0 + 30, y0 + 470, 2, x0 + 30, y0 + 470, 26);
  halo.addColorStop(0, '#FFEFA8'); halo.addColorStop(1, 'rgba(255,239,168,0)');
  ctx.fillStyle = halo; ctx.fillRect(x0 - 4, y0 + 438, 76, 66);
  ctx.restore();
  ctx.fillStyle = '#B99B55';
  ctx.beginPath();
  ctx.arc(x0 + 30, y0 + 470, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = knobGlow;
  ctx.fillStyle = '#FFE9A8';
  ctx.beginPath();
  ctx.arc(x0 + 27.6, y0 + 467.4, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // the frame
  ctx.fillStyle = '#191F1B';
  ctx.fillRect(x0 - 12, y0 - 12, 12, y1 - y0 + 12);
  ctx.fillRect(x1, y0 - 12, 12, y1 - y0 + 12);
  ctx.fillRect(x0 - 12, y0 - 12, w + 24, 13);
}

/* -------------------------------------------------------------- tea table */

export function paintTableBack(ctx) {
  // pedestal + the FAR half of the tabletop, drawn before the character
  const cx = ROOM.tableX, topY = ROOM.tableTopY, w = ROOM.tableTopW;
  // pedestal
  vgrad(ctx, cx - 30, topY, cx + 30, topY + 250, [[0, '#3E2C22'], [0.5, '#5A4232'], [1, '#241811']]);
  ctx.fillRect(cx - 26, topY + 6, 52, 250);
  ctx.fillStyle = '#241811';
  ctx.beginPath();
  ctx.ellipse(cx, topY + 262, 66, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // top, far lip
  ctx.fillStyle = '#2E211A';
  ctx.beginPath();
  ctx.ellipse(cx, topY, w / 2, 26, 0, Math.PI, 0);
  ctx.fill();
}

export function paintTableFront(ctx) {
  // the NEAR half of the tabletop and everything standing on it — in front of the character
  const cx = ROOM.tableX, topY = ROOM.tableTopY, w = ROOM.tableTopW;
  // surface: an ellipse, warm wood, lit from upper-left
  const g = ctx.createRadialGradient(cx - w * 0.24, topY - 12, 8, cx, topY, w * 0.62);
  g.addColorStop(0, '#7A5A42');
  g.addColorStop(0.45, '#5A4232');
  g.addColorStop(1, '#33241C');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, topY, w / 2, 26, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#241811';
  ctx.beginPath();
  ctx.ellipse(cx, topY + 5, w / 2, 24, 0, 0, Math.PI);
  ctx.fill();
  // the rim light on the front edge
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#C8A878';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, topY + 2, w / 2 - 6, 22, 0, Math.PI * 0.08, Math.PI * 0.92);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** a teacup on the table — `held` lifts it into the hand, 0..1 */
export function paintTeaCup(ctx, x, y, s = 1, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(tilt);
  ctx.fillStyle = '#D9D2C2';
  ctx.beginPath();
  ctx.moveTo(-16, -12);
  ctx.lineTo(16, -12);
  ctx.lineTo(11, 6);
  ctx.lineTo(-11, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8A8272';
  ctx.beginPath();
  ctx.ellipse(0, -12, 16, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#D9D2C2';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(19, -3, 7.5, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  ctx.restore();
}

/** the photograph — flat on the table, or lifted and tilted toward him */
export function paintPhoto(ctx, x, y, w, h, {tilt = 0, facing = 1, lift = 0} = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // backing board
  ctx.fillStyle = '#C9BCA0';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#EDE4CC';
  ctx.fillRect(-w / 2 + 3.4, -h / 2 + 3.4, w - 6.8, h - 6.8);
  // the photograph inside: two small figures on a beach, big sky
  ctx.save();
  ctx.beginPath();
  ctx.rect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16);
  ctx.clip();
  vgrad(ctx, 0, -h / 2, 0, h / 2, [[0, '#8FA8BC'], [0.5, '#C4B79B'], [0.52, '#B49F7F'], [1, '#6E5B47']]);
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#4A4438';
  ctx.beginPath();
  ctx.arc(-9, h * 0.18, 4.4, 0, Math.PI * 2);
  ctx.arc(9, h * 0.18, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-13.6, h * 0.22, 9.2, h * 0.22);
  ctx.fillRect(4.4, h * 0.22, 9.2, h * 0.22);
  ctx.restore();
  ctx.restore();
}

/** steam wisps from the cup — a few soft curves, alpha by height */
export function paintSteam(ctx, x, y, t, {height = 66, n = 3, sway = 9} = {}) {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const ph = t * 0.42 + i * 0.31;
    const u = (ph % 1 + 1) % 1;
    const yy = y - u * height;
    const drift = Math.sin(ph * Math.PI * 2 + i * 1.7) * sway * (0.35 + u * 0.9);
    const a = 0.30 * Math.sin(Math.PI * u);
    ctx.globalAlpha = clamp01(a);
    ctx.strokeStyle = '#F3EDE0';
    ctx.lineWidth = 2.6 - u * 1.7;
    ctx.beginPath();
    ctx.moveTo(x + drift * 0.3, yy);
    ctx.bezierCurveTo(
      x + drift * 1.6, yy - height * 0.22,
      x - drift * 1.1, yy - height * 0.42,
      x + drift * 0.6, yy - height * 0.62,
    );
    ctx.stroke();
  }
  ctx.restore();
}

/** dust motes drifting through the light shaft */
export function paintDust(ctx, t, {n = 34, boost = 1} = {}) {
  const [wx0, wy0, wx1, wy1] = ROOM.windowRect;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const seed = i * 17.31 + 3.7;
    const u = (noise1(seed) + t * (0.016 + noise1(seed + 1) * 0.012)) % 1;
    const v = noise1(seed + 2);
    // drift down-right along the shaft direction
    const x = lerp(wx0 + 30, wx1 + 340, u) + Math.sin(t * 0.7 + i) * 12;
    const y = lerp(wy0 + 60, wy1 + 420, u * 0.92 + v * 0.18);
    const a = (0.04 + 0.085 * Math.abs(Math.sin(t * 0.9 + i * 2.6)) * (1 - u * 0.55)) * boost;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#FFEFC8';
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + noise1(seed + 3) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** the light shaft from the window across the room */
export function paintShaft(ctx, {strength = 1} = {}) {
  const [wx0, wy0, wx1, wy1] = ROOM.windowRect;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(wx0, wy0, wx1 + 420, wy1 + 560);
  g.addColorStop(0, `rgba(255,240,205,${0.40 * strength})`);
  g.addColorStop(0.45, `rgba(255,238,200,${0.17 * strength})`);
  g.addColorStop(1, 'rgba(255,238,200,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(wx0 + 26, wy0 + 30);
  ctx.lineTo(wx1 - 30, wy0 + 30);
  ctx.lineTo(wx1 + 400, ROOM.floorY + 430);
  ctx.lineTo(wx0 + 290, ROOM.floorY + 430);
  ctx.closePath();
  ctx.fill();
  // a softer second layer hugging the floorboards
  ctx.globalAlpha = 0.6 * strength;
  const g2 = ctx.createLinearGradient(0, ROOM.floorY, 0, ROOM.floorY + 340);
  g2.addColorStop(0, 'rgba(255,238,200,0.24)');
  g2.addColorStop(1, 'rgba(255,238,200,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(wx0, ROOM.floorY, wx1 + 300 - wx0, 340);
  ctx.restore();
}

/** the whole set, in paint order (character goes between paintTableBack and paintTableFront) */
/** floor sheen: the dawn pool thrown across the boards under the window */
export function paintSheenStreak(ctx, strength = 1) {
  const [wx0, , wx1, wy1] = ROOM.windowRect;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(wx0 + 40, wy1 + 30, wx1 + 560, 1610);
  g.addColorStop(0, `rgba(255,236,190,${0.26 * strength})`);
  g.addColorStop(0.55, `rgba(255,230,175,${0.10 * strength})`);
  g.addColorStop(1, 'rgba(255,230,175,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(wx0 + 20, wy1 + 26);
  ctx.lineTo(wx1 + 20, wy1 + 26);
  ctx.lineTo(wx1 + 560, 1620);
  ctx.lineTo(wx0 + 350, 1620);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * the curtain: one gathered panel hanging INSIDE the window's left bay,
 * vertex-swayed at the hem. The hem rides a 6.3 s gust — amplitude 4-9 px,
 * zero at the rod, hemi-shade only. No vertex ever leaves the window frame.
 */
export function paintCurtain(ctx, t, gust = 1) {
  const [x0, y0, , y1] = ROOM.windowRect;
  const rodY = y0 - 24;
  const rodX0 = x0 - 30, rodX1 = x0 + 150;
  const topY = rodY + 12;
  const botY = y0 + (y1 - y0) * 0.78;          // hangs to three quarters of the glass
  const amp = (4 + 5 * gust) * (0.75 + 0.45 * Math.sin((t / 6.3) * Math.PI * 2 + Math.sin(t * 0.9) * 1.4));
  const sway = (u) => Math.sin((t / 6.3) * Math.PI * 2 + u * 1.9 + 0.6) * amp * u * u;
  const wTop = 128, wBot = 104;                // panel width at rod and at hem
  const cxT = rodX0 + 74;                      // panel spine at the rod
  const edge = (u, side) => {
    // one side of the panel: gathers at the rod, flares, hem swings with the gust
    const top = cxT + side * wTop * 0.5;
    const bot = cxT + side * wBot * 0.5 + sway(u) * (side > 0 ? 0.55 : 1);
    const mid = cxT + side * (wTop * 0.5 + (wBot - wTop) * 0.5 * u) + sway(u) * (0.3 + 0.7 * u) * (side > 0 ? 0.6 : 1);
    return [mid, topY + (botY - topY) * u, top, bot];
  };
  ctx.save();
  // body of the cloth — vertical hemi bands across the panel
  const g = ctx.createLinearGradient(cxT - wTop / 2, 0, cxT + wTop / 2, 0);
  g.addColorStop(0, '#59301F');
  g.addColorStop(0.22, '#8A4A30');
  g.addColorStop(0.38, '#3E241A');
  g.addColorStop(0.55, '#75402C');
  g.addColorStop(0.72, '#2E1B14');
  g.addColorStop(0.88, '#63402E');
  g.addColorStop(1, '#332016');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cxT - wTop / 2, topY);
  // left edge down to the hem
  for (const u of [0.25, 0.5, 0.75, 1]) { const [x] = edge(u, -1); ctx.lineTo(x, topY + (botY - topY) * u); }
  // the hem: a shallow scallop between the two bottom corners
  const [hxL] = edge(1, -1), [hxR] = edge(1, 1);
  ctx.quadraticCurveTo((hxL + hxR) / 2 + sway(1) * 0.4, botY + 10, hxR, botY);
  // right edge back up to the rod
  for (const u of [0.75, 0.5, 0.25]) { const [x] = edge(u, 1); ctx.lineTo(x, topY + (botY - topY) * u); }
  ctx.closePath();
  ctx.fill();
  // fold shading pinned at the rod, loosened at the hem — dark groove + lit ridge
  for (const [fx, fw, fa] of [[-38, 7.5, 0.55], [-8, 9.5, 0.75], [24, 6.5, 0.5], [52, 4.5, 0.4]]) {
    ctx.globalAlpha = fa;
    ctx.strokeStyle = '#1C100B';
    ctx.lineWidth = fw;
    ctx.beginPath();
    ctx.moveTo(cxT + fx * 0.42, topY + 2);
    ctx.quadraticCurveTo(cxT + fx + sway(0.55) * 0.6, topY + (botY - topY) * 0.55, cxT + fx * 1.28 + sway(1), botY - 3);
    ctx.stroke();
    ctx.globalAlpha = fa * 0.7;
    ctx.strokeStyle = '#A66A48';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(cxT + fx * 0.42 + fw * 0.55, topY + 2);
    ctx.quadraticCurveTo(cxT + fx + fw * 0.55 + sway(0.55) * 0.6, topY + (botY - topY) * 0.55, cxT + fx * 1.28 + fw * 0.55 + sway(1), botY - 3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // gathered header at the rod — tight vertical rucks
  ctx.fillStyle = '#241410';
  ctx.fillRect(cxT - wTop / 2 - 4, rodY + 4, wTop + 8, 10);
  // the rod and finials
  ctx.fillStyle = '#2A211A';
  ctx.fillRect(rodX0, rodY - 5, rodX1 - rodX0, 7);
  for (const fx of [rodX0, rodX1]) {
    ctx.beginPath(); ctx.arc(fx + (fx === rodX0 ? -4 : 4), rodY - 1.5, 7.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function paintRoomBack(ctx, W, H, t, {dust = true, shaft = 0.9} = {}) {
  const sunK = Math.max(0, Math.min(1, (shaft - 0.85) / 0.5));
  paintWall(ctx, W, H);
  paintPainting(ctx);
  paintDoor(ctx, sunK);
  paintWindow(ctx);
  paintFloor(ctx, W, H);
  paintRug(ctx);
  paintSheenStreak(ctx, shaft);
  paintShaft(ctx, {strength: shaft});
  paintSideboard(ctx);
  if (dust) paintDust(ctx, t, {boost: 0.75 + 0.55 * sunK});
}

/** the near furniture + props, over the character */
export function paintRoomFront(ctx, t) {
  paintTableFront(ctx);
}

function paintRug(ctx) {
  const cx = 430, cy = 1662, rx = 348, ry = 66;
  // a worn runner: concentric border bands in muted reds and indigos
  const bands = [
    ['#5E3A34', 1.0], ['#7A4A3E', 0.86], ['#3E4457', 0.70], ['#6E4A40', 0.54], ['#31363F', 0.40],
  ];
  for (const [c, k] of bands) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // worn center: the nap has gone pale where feet fall
  const g = ctx.createRadialGradient(cx - 40, cy - 8, 4, cx, cy, rx * 0.34);
  g.addColorStop(0, 'rgba(226,208,180,0.30)');
  g.addColorStop(1, 'rgba(226,208,180,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.4, ry * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // fringe at both ends
  ctx.strokeStyle = '#8A7561';
  ctx.lineWidth = 2.4;
  for (const dir of [-1, 1]) {
    for (let i = -9; i <= 9; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * rx * 0.98, cy + i * 5.4);
      ctx.lineTo(cx + dir * (rx + 26), cy + i * 5.9);
      ctx.stroke();
    }
  }
}
