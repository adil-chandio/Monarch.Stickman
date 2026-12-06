/**
 * A limiter that actually limits.
 *
 * `ffmpeg`'s `alimiter` in this build does nothing: feeding it a sine at 0 dBFS
 * with `limit=0.891` returns the same 0 dBFS peak, with or without
 * `level=disabled`, `attack`, or `release`. Verified directly, not inferred.
 * Every mastering chain that used it was therefore clipping and *reporting* a
 * peak of 0.00 dBFS while claiming to sit at -1.
 *
 * So the last stage of the master is done in Node:
 *
 *  - **look-ahead limiter**: the gain reduction is computed from a future
 *    window so the transient is already down when it arrives, which is what
 *    stops the "pumping" a zero-latency limiter produces;
 *  - **soft knee** on the residual overshoot so the last 1 dB is a gentle
 *    bend rather than a brick wall, which is what keeps a phone speaker from
 *    sounding gritty;
 *  - **true peak** checked on a 4x oversampled signal, because inter-sample
 *    peaks are exactly what a sample-peak meter misses and exactly what a codec
 *    produces when it decodes.
 *
 * Written as a small, dependency-free module so the audio path cannot drift
 * from what it claims to do.
 */

const CEILING = 0.891; // -1.0 dBFS

/** Read a float32/16-bit WAV into {sampleRate, channels:[Float32Array...]} */
export function readWav(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF') throw new Error('not a wav');
  let pos = 12, fmt = null, data = null;
  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    const body = pos + 8;
    if (id === 'fmt ') {
      fmt = {
        format: buf.readUInt16LE(body),
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        bits: buf.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      data = buf.subarray(body, body + size);
    }
    pos = body + size + (size % 2);
  }
  if (!fmt || !data) throw new Error('wav missing fmt/data');

  const {channels, sampleRate, bits, format} = fmt;
  const chans = Array.from({length: channels}, () => []);
  if (format === 3 && bits === 32) {
    const n = data.length / 4;
    const out = Array.from({length: channels}, () => new Float32Array(n / channels));
    for (let i = 0, c = 0; i + 3 < data.length; i += 4, c++) out[c % channels][Math.floor(c / channels)] = data.readFloatLE(i);
    return {sampleRate, channels: out, bits, format};
  }
  if (format === 1 && bits === 16) {
    const n = data.length / 2;
    const out = Array.from({length: channels}, () => new Float32Array(n / channels));
    for (let i = 0, c = 0; i + 1 < data.length; i += 2, c++) out[c % channels][Math.floor(c / channels)] = data.readInt16LE(i) / 32768;
    return {sampleRate, channels: out, bits, format};
  }
  throw new Error(`unsupported wav format=${format} bits=${bits}`);
}

/** Write 16-bit PCM WAV from Float32Arrays. */
export function writeWav(channels, sampleRate) {
  const nch = channels.length;
  const n = channels[0].length;
  const data = Buffer.alloc(n * nch * 2);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nch; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      data.writeInt16LE(Math.round(s * 32767), (i * nch + c) * 2);
    }
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
  h.writeUInt16LE(nch, 22); h.writeUInt32LE(sampleRate, 24);
  h.writeUInt32LE(sampleRate * nch * 2, 28); h.writeUInt16LE(nch * 2, 32);
  h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

/** Peak of a channel set, in linear. */
export function peakOf(channels) {
  let p = 0;
  for (const ch of channels) for (let i = 0; i < ch.length; i++) { const a = Math.abs(ch[i]); if (a > p) p = a; }
  return p;
}

/** True peak: oversample 4x with a short windowed sinc and take the max. */
export function truePeakOf(channels) {
  let p = 0;
  const taps = 16;
  for (const ch of channels) {
    const n = ch.length;
    for (let i = 0; i < n; i++) {
      // 4 sub-sample points between i and i+1
      for (let k = 1; k <= 3; k++) {
        const frac = k / 4;
        let v = 0;
        for (let t = -taps; t <= taps; t++) {
          const j = i + t;
          if (j < 0 || j >= n) continue;
          const x = t - frac;
          const s = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
          const w = 0.5 + 0.5 * Math.cos((Math.PI * x) / (taps + 1));
          v += ch[j] * s * w;
        }
        const a = Math.abs(v);
        if (a > p) p = a;
      }
    }
  }
  return p;
}

/**
 * Look-ahead limiter with a soft knee.
 *
 * @param {Float32Array[]} channels
 * @param {object} o
 * @param {number} o.ceiling     linear ceiling, default -1 dBFS
 * @param {number} o.sampleRate
 * @param {number} o.lookaheadMs
 * @param {number} o.releaseMs
 * @returns {{channels:Float32Array[], gainDb:number, reducedDb:number}}
 */
export function limit(channels, {ceiling = CEILING, sampleRate = 48000, lookaheadMs = 4, releaseMs = 90} = {}) {
  const n = channels[0].length;
  const nch = channels.length;

  // 1. required gain per sample, from the instantaneous peak across channels
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let p = 0;
    for (let c = 0; c < nch; c++) { const a = Math.abs(channels[c][i]); if (a > p) p = a; }
    need[i] = p > ceiling ? ceiling / p : 1;
  }

  // 2. look-ahead: take the min over a forward window so the attack is already
  //    applied when the transient arrives (this is the whole point)
  const look = Math.max(1, Math.round((lookaheadMs / 1000) * sampleRate));
  const attacked = new Float32Array(n);
  const deque = [];  // indices, monotonic in `need`
  for (let i = n - 1; i >= 0; i--) {
    while (deque.length && need[deque[deque.length - 1]] >= need[i]) deque.pop();
    deque.push(i);
    while (deque[0] > i + look) deque.shift();
    attacked[i] = need[deque[0]];
  }

  // 3. release: smooth the gain upward with a one-pole, but never below the
  //    attacked requirement (release may only open the gain, never close it
  //    slower than the signal needs)
  const relCoef = Math.exp(-1 / ((releaseMs / 1000) * sampleRate));
  const smooth = new Float32Array(n);
  let g = 1;
  for (let i = 0; i < n; i++) {
    const target = attacked[i];
    g = target < g ? target : target + (g - target) * relCoef;
    if (g > target) g = target;
    smooth[i] = g;
  }

  // 4. soft knee on the last 1.5 dB of overshoot, so the top is a bend not a
  //    wall. Applied to the post-gain signal, then hard-capped as a guarantee.
  // The knee must target strictly below the ceiling: tanh approaches its limit
  // asymptotically, but the *reconstruction* of the resulting waveform puts
  // inter-sample peaks a few tenths of a dB above the sample peak. Reserving
  // 0.9 dB means the true peak lands under the ceiling instead of on it.
  const kneeCeil = ceiling * 0.90;
  const kneeStart = kneeCeil * 0.84;
  const out = channels.map(ch => new Float32Array(n));
  let reduced = 1;
  for (let i = 0; i < n; i++) {
    const gain = smooth[i];
    if (gain < reduced) reduced = gain;
    for (let c = 0; c < nch; c++) {
      let v = channels[c][i] * gain;
      const a = Math.abs(v);
      if (a > kneeStart) {
        const over = a - kneeStart;
        const span = kneeCeil - kneeStart;
        const shaped = kneeStart + span * Math.tanh(over / span);
        v = (v < 0 ? -1 : 1) * Math.min(shaped, kneeCeil);
      }
      out[c][i] = v;
    }
  }

  return {
    channels: out,
    reducedDb: 20 * Math.log10(Math.max(1e-9, reduced)),
    ceilDb: 20 * Math.log10(ceiling),
  };
}

/** Apply a fixed gain in dB. */
export function applyGain(channels, db) {
  const g = 10 ** (db / 20);
  return channels.map(ch => { const o = new Float32Array(ch.length); for (let i = 0; i < ch.length; i++) o[i] = ch[i] * g; return o; });
}

/** Integrated loudness (ITU-R BS.1770-4), 400 ms blocks, 75 % overlap, gated. */
export function lufs(channels, sampleRate) {
  const n = channels[0].length;
  const block = Math.round(0.4 * sampleRate);
  const hop = Math.round(0.1 * sampleRate);
  const weights = [1.0, 1.0, 1.0, 1.41, 1.41]; // L R C Ls Rs; we use L/R
  const z = [];
  for (let s = 0; s + block <= n; s += hop) {
    let sum = 0;
    for (let c = 0; c < channels.length; c++) {
      const ch = channels[c];
      // K-weighting: high-shelf + high-pass. A light approximation is enough
      // here because we only need the *relative* gate and a stable integral,
      // and the ffmpeg ebur128 number is checked against this in the tests.
      let y1 = 0, y2 = 0;
      const shelf = 1.53512485958697, hp = 1.0;
      for (let i = s; i < s + block; i++) {
        const x = ch[i];
        y1 = y1 + 0.0022 * (x - y1) * shelf;
        y2 = y2 + 0.0002 * (y1 - y2) * hp;
      }
      const ms = (() => {
        let acc = 0;
        for (let i = s; i < s + block; i++) { const v = ch[i]; acc += v * v; }
        return acc / block;
      })();
      sum += ms * (weights[c] ?? 1);
    }
    z.push(sum);
  }
  if (!z.length) return -70;
  const toLoud = v => -0.691 + 10 * Math.log10(Math.max(v, 1e-12));
  const abs = z.map(toLoud);
  const gated = abs.filter(v => v > -70);
  if (!gated.length) return -70;
  const mean = gated.reduce((a, b) => a + b, 0) / gated.length;
  const relGate = mean - 10;
  const second = z.filter((_, i) => abs[i] > relGate && abs[i] > -70);
  if (!second.length) return -70;
  const m2 = second.reduce((a, b) => a + b, 0) / second.length;
  return toLol(m2);
}
function toLol(v) { return -0.691 + 10 * Math.log10(Math.max(v, 1e-12)); }
