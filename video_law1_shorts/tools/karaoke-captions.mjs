// Karaoke captions for vertical short-form.
//
// The reference format is not a subtitle: it is a graphic beat that appears with
// the voice. Three rules carry it, and they are the whole reason this lives in
// its own module instead of the skill's caption path:
//
//   1. ONE CUE AT A TIME, bottom-centred, large. The band never blinks between
//      cues inside a spoken line — the line is continuous, the words swap.
//   2. STRESS WORDS ARE A SECOND COLOUR. The reference uses a saturated green on
//      the two or three words that carry the joke, white everywhere else, so the
//      eye lands on the punchline word before the ear does.
//   3. THE STROKE IS THE LEGIBILITY. A thick black outline (plus a soft drop
//      shadow) is what lets white type sit on a busy illustrated office without a
//      scrim, so the picture stays bright and the caption still reads at phone
//      size.
//
// Everything is drawn in the film's own pixel space; the caller passes the
// caption layout, so the same code works at 720x1280 and at any other size.

export const KARAOKE = {
  family: 'B1Caption',
  weight: 800,
  size: 84,          // px at 720 wide -> ~126 px on a 1080-wide master
  line_gap: 1.16,
  stroke: 12,
  stroke_color: '#0b0c0d',
  fill: '#ffffff',
  stress: '#39e04a',
  shadow: 'rgba(0,0,0,.55)',
  shadow_blur: 6,
  shadow_y: 5,
  pop: 0.16,         // entry: rise + alpha, seconds
  pop_rise: 26,      // px at 720 wide
  band_top: 0.665,   // above the phone's like/comment rail, below the faces   // fraction of height where the caption band starts
  max_width: 0.90,   // fraction of width the text may occupy
};

const clamp01 = x => Math.max(0, Math.min(1, x));
const easeOut = x => 1 - (1 - x) ** 3;

export function makeKaraoke({width, height, font = KARAOKE.family, spec = {}}) {
  const k = {...KARAOKE, ...spec};
  // The reference is authored at 720x1280; scale type and stroke with the frame
  // so a 1080x1920 master is the same picture, not a bigger font in a bigger box.
  const s = width / 720;
  const size = Math.round(k.size * s), stroke = Math.max(2, Math.round(k.stroke * s));
  const maxWidth = Math.round(width * k.max_width);
  const cx = width / 2;
  const bandTop = Math.round(height * k.band_top);
  const lineGap = Math.round(size * k.line_gap);

  return function drawKaraoke(ctx, cue, t) {
    if (!cue) return;
    const local = t - cue.start;
    if (local < 0) return;
    const entrance = easeOut(clamp01(local / k.pop));
    const rise = k.pop_rise * s * (1 - entrance);

    ctx.save();
    ctx.globalAlpha *= entrance;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `${k.weight} ${size}px ${font}`;
    if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${Math.round(-0.6 * s)}px`;

    // Split into laid-out lines (the band is narrow; two words can still wrap).
    const words = cue.text.split(/\s+/);
    const lines = [];
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = w; }
      else line = next;
    }
    if (line) lines.push(line);

    const blockH = lines.length * lineGap;
    const firstBaseline = bandTop + (height - bandTop) * 0.10 + size * 0.72 + rise;

    ctx.shadowColor = k.shadow;
    ctx.shadowBlur = k.shadow_blur * s;
    ctx.shadowOffsetY = k.shadow_y * s;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = k.stroke_color;
    ctx.lineWidth = stroke;

    const stressed = new Set((cue.stress ?? []).map(x => x.toLowerCase()));
    lines.forEach((text, i) => {
      const y = firstBaseline + i * lineGap;
      // Stroke the whole line first, then fill word by word so a stress word can
      // take the accent colour without a second outline pass.
      ctx.strokeText(text, cx, y);
      const tokens = text.split(' ');
      const space = ctx.measureText(' ').width;
      const total = tokens.reduce((a, w) => a + ctx.measureText(w).width, 0) + space * (tokens.length - 1);
      let x = cx - total / 2;
      ctx.textAlign = 'left';
      for (const tok of tokens) {
        const w = ctx.measureText(tok).width;
        const bare = tok.replace(/[^A-Za-z']/g, '').toLowerCase();
        ctx.fillStyle = stressed.has(bare) || stressed.has(tok.toLowerCase()) ? k.stress : k.fill;
        ctx.fillText(tok, x, y);
        x += w + space;
      }
      ctx.textAlign = 'center';
    });

    ctx.restore();
  };
}
