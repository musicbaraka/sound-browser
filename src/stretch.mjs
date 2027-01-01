// Speed and pitch, independent of each other, with Signalsmith Stretch (MIT) run offline.
// It keeps chords clean and short hits exactly in place, and every channel is worked on together,
// so the stereo picture does not wander.
import createModule from './vendor/signalsmith/stretch-core.mjs';
let modP = null;
const engine = () => modP || (modP = createModule().then(m => { m._main(); return m; }));

/* ---------- Resampling ----------
   Reads the sound `step` times faster (2 = an octave up) through a windowed-sinc filter.
   When the sound goes up, everything that would pass the top of the range is filtered out first,
   otherwise it folds back down as false tones. */
const PH = 512;
export function resampleHQ(x, step, want = Math.max(1, Math.round(x.length / step))) {
  const y = new Float32Array(want), n = x.length;
  if (step === 1) { y.set(x.subarray(0, want)); return y; }
  const fc = step > 1 ? 0.96 / step : 0.985, half = Math.ceil(24 / fc), T = 2 * half;
  const I0 = v => { let q = 1, t = 1; for (let k = 1; k < 30; k++) { t *= (v / 2 / k) ** 2; q += t; if (t < 1e-12 * q) break; } return q; };
  const beta = 9, d = I0(beta), tab = new Float32Array((PH + 1) * T);
  for (let p = 0; p <= PH; p++) {
    let sum = 0;
    for (let j = 0; j < T; j++) {
      const u = j - half + 1 - p / PH, a = Math.PI * u * fc, w = Math.abs(u) < half ? I0(beta * Math.sqrt(1 - (u / half) ** 2)) / d : 0;
      sum += tab[p * T + j] = (Math.abs(a) < 1e-9 ? 1 : Math.sin(a) / a) * w;
    }
    for (let j = 0; j < T; j++) tab[p * T + j] /= sum;
  }
  for (let i = 0; i < want; i++) {
    const pos = i * step, k = Math.floor(pos), f = (pos - k) * PH, p = Math.floor(f), m = f - p;
    const A = p * T, B = A + T, s0 = k - half + 1;
    let v = 0;
    for (let j = Math.max(0, -s0), e = Math.min(T, n - s0); j < e; j++) v += x[s0 + j] * (tab[A + j] + m * (tab[B + j] - tab[A + j]));
    y[i] = v;
  }
  return y;
}

// speed: 2 = twice as fast. semis: pitch in semitones. Returns new channels, exactly n / speed long.
// Pitch is made by stretching the time and then resampling, which lands exactly on the note.
// Big changes are done in two gentle steps, so short hits survive them.
export async function stretchPitch(channels, sr, speed, semis, onProgress) {
  const p = Math.pow(2, semis / 12), want = Math.max(1, Math.round(channels[0].length / speed));
  let rate = speed / p, out = channels;
  const steps = Math.max(1, Math.ceil(Math.abs(Math.log2(rate)) - 1e-6)), each = Math.pow(rate, 1 / steps);
  if (Math.abs(rate - 1) > 1e-6) for (let k = 0; k < steps; k++) out = await timeStretch(out, sr, each, f => onProgress && onProgress((k + f) / (steps + 0.3)));
  if (Math.abs(p - 1) > 1e-6) out = out.map(c => resampleHQ(c, p, want));
  return out.map(c => c.length === want ? c : (() => { const q = new Float32Array(want); q.set(c.subarray(0, want)); return q; })());
}
async function timeStretch(channels, sr, speed, onProgress) {
  const m = await engine(), C = channels.length, n = channels[0].length, want = Math.max(1, Math.round(n / speed));
  m._presetDefault(C, sr); m._reset();
  m._setTransposeSemitones(0, 0);
  const inLat = m._inputLatency(), outLat = m._outputLatency();
  const B = 1024, inMax = Math.ceil(B * speed) + 2, size = Math.max(inMax, B, inLat + 8);
  const base = m._setBuffers(C, size), bytes = size * 4;
  const heap = () => (m.exports ? m.exports.memory.buffer : m.HEAP8.buffer);
  const put = (from, count) => {
    for (let c = 0; c < C; c++) {
      const d = new Float32Array(heap(), base + bytes * c, count), x = channels[c];
      const a = Math.max(0, Math.min(n, from)), b = Math.max(a, Math.min(n, from + count));
      d.fill(0); if (b > a) d.set(x.subarray(a, b), a - from);
    }
  };
  put(0, inLat); m._seek(inLat, speed);                       // the engine looks a little ahead: give it the start
  const out = channels.map(() => new Float32Array(want));
  let fed = inLat, o = -outLat;                                // the first outLat samples are its own delay
  for (let made = 0; o < want; ) {
    made += B;
    const upto = inLat + Math.round(made * speed), k = upto - fed;
    put(fed, k); fed = upto;
    m._process(k, B);
    for (let c = 0; c < C; c++) {
      const y = new Float32Array(heap(), base + bytes * (C + c), B);
      const s = Math.max(0, -o), e = Math.min(B, want - o);
      if (e > s) out[c].set(y.subarray(s, e), o + s);
    }
    o += B;
    if ((made & 0xffff) === 0) onProgress(Math.max(0, o) / want);
  }
  return out;
}
