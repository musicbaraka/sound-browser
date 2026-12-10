import { cleanup, estimateT60 } from '../src/cleanup.mjs';
const sr = 48000, n = sr * 8; let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 * 2 - 1;
// dry: 0.25 s bursts of a voiced tone (harmonics + a little noise), one every 0.9 s
const dry = new Float32Array(n);
for (let b = 0.2; b < 7.5; b += 0.9) { const s0 = Math.floor(b * sr), L = Math.floor(0.25 * sr), f0 = 140 + 40 * Math.sin(b);
  for (let i = 0; i < L; i++) { const env = Math.sin(Math.PI * i / L); let v = 0; for (let h = 1; h < 12; h++) v += Math.sin(2 * Math.PI * f0 * h * i / sr) / h; dry[s0 + i] = 0.25 * env * (v + 0.1 * rnd()); } }
for (const T60 of [0.5, 0.8, 1.4]) {
  const L = Math.floor(T60 * 1.2 * sr), rir = new Float32Array(L); rir[0] = 1;
  for (let i = Math.floor(0.008 * sr); i < L; i++) rir[i] = 0.012 * rnd() * Math.pow(10, -3 * i / (sr * T60));
  // FFT-free convolution is slow; do it in blocks with a sparse rir sample (every 3rd tap, scaled)
  const wet = new Float32Array(n);
  for (let i = 0; i < n; i++) if (dry[i]) { const d = dry[i]; for (let k = 0; k < L && i + k < n; k += 3) wet[i + k] += d * rir[k] * (k ? 3 : 1); }
  const est = estimateT60([wet], sr);
  const t0 = Date.now(); const out = cleanup([wet], sr, { mode: 'room', strength: 0.6 }).channels[0]; const ms = Date.now() - t0;
  const e = (x, a, b) => { let s = 0; for (let i = Math.floor(a * sr); i < Math.floor(b * sr); i++) s += x[i] * x[i]; return s; };
  let gapW = 0, gapO = 0, onW = 0, onO = 0, onD = 0;
  for (let b = 0.2; b < 7.0; b += 0.9) { gapW += e(wet, b + 0.4, b + 0.85); gapO += e(out, b + 0.4, b + 0.85); onW += e(wet, b + 0.03, b + 0.22); onO += e(out, b + 0.03, b + 0.22); onD += e(dry, b + 0.03, b + 0.22); }
  const dB = x => (10 * Math.log10(x)).toFixed(1);
  console.log(`room ${T60}s: estimated ${est.toFixed(2)}s · echo in the gaps ${dB(gapO / gapW)} dB · words ${dB(onO / onW)} dB (dry vs wet words ${dB(onD / onW)} dB) · ${ms} ms for 8 s`);
}
