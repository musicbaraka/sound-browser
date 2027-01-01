// Speed, pitch and reverse processing, run off the main thread.
import { stretchPitch, resampleHQ } from './stretch.mjs';
import { cleanup, learnNoise } from './cleanup.mjs';
import { analyzeSound } from './autofix.mjs';
import { declick } from './declick.mjs';
import { spectralEdit, wandSelect } from './spectral.mjs';

// Granular stretch: the sound is cut into small overlapping grains (Hann windows) laid out
// further apart than they were read, so it lasts `factor` times longer at the same pitch.
// Spray lets each grain read from a slightly random spot, which turns it into a texture.
// The same random spot is used on every channel, so the stereo image holds.
function granular(channels, sr, { factor, grainMs, spray }) {
  const n = channels[0].length, len = Math.max(1, Math.round(n * factor));
  const G = Math.max(64, Math.round(grainMs / 1000 * sr)), hop = Math.max(16, Math.round(G / 6));  // six grains overlap
  const win = new Float32Array(G); for (let i = 0; i < G; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / G);
  const sprayS = spray * Math.min(0.5, 0.25 + grainMs / 1000) * sr;   // how far a grain may wander, in samples
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const out = channels.map(() => new Float32Array(len)), norm = new Float32Array(len);
  for (let o = -G + hop; o < len; o += hop) {
    if ((o & 0xffff) < hop) tell(o / len);
    let src = Math.round((o + G / 2) / factor - G / 2 + (rnd() * 2 - 1) * sprayS);
    src = Math.max(0, Math.min(n - G, src));
    for (let c = 0; c < channels.length; c++) {
      const x = channels[c], y = out[c];
      for (let i = 0; i < G; i++) { const j = o + i; if (j < 0 || j >= len) continue; const v = src + i < n ? x[src + i] : 0; y[j] += v * win[i]; }
    }
    for (let i = 0; i < G; i++) { const j = o + i; if (j >= 0 && j < len) norm[j] += win[i]; }
  }
  for (const y of out) for (let i = 0; i < len; i++) if (norm[i] > 1e-3) y[i] /= norm[i];
  // grains that do not line up add up quieter than the original: bring the level back to where it was
  const rms = a => { let e = 0; for (const ch of a) for (let i = 0; i < ch.length; i += 4) e += ch[i] * ch[i]; return Math.sqrt(e / Math.max(1, a.length * a[0].length / 4)); };
  const k = rms(channels) / Math.max(1e-9, rms(out));
  if (k > 1 && k < 30) for (const y of out) for (let i = 0; i < len; i++) y[i] *= k;
  return out;
}

// Dream stretch (the PaulStretch method): long overlapping slices, each turned into frequencies,
// given random phases and turned back. Attacks dissolve and the sound becomes a smooth, endless wash.
// The longer the slice (blur), the dreamier it gets. The same random phases go to every channel, so stereo holds.
const fftTabs = new Map();
function fftN(re, im, inverse) {
  const N = re.length;
  let T = fftTabs.get(N);
  if (!T) {
    const rev = new Uint32Array(N), cos = new Float64Array(N / 2), sin = new Float64Array(N / 2);
    for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; rev[i] = j; }
    for (let k = 0; k < N / 2; k++) { cos[k] = Math.cos(2 * Math.PI * k / N); sin[k] = Math.sin(2 * Math.PI * k / N); }
    fftTabs.set(N, T = { rev, cos, sin });
  }
  const { rev, cos, sin } = T, sg = inverse ? 1 : -1;
  for (let i = 1; i < N; i++) { const j = rev[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let size = 2; size <= N; size <<= 1) {
    const half = size >> 1, step = N / size;
    for (let i = 0; i < N; i += size) for (let j = 0, k = 0; j < half; j++, k += step) {
      const a = i + j, b = a + half, c = cos[k], d = sin[k] * sg;
      const tr = re[b] * c - im[b] * d, ti = re[b] * d + im[b] * c;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
  if (inverse) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; }
}
function dream(channels, sr, { factor, blurMs }) {
  const n = channels[0].length, len = Math.max(1, Math.round(n * factor)), C = channels.length;
  let W = Math.max(256, Math.round(blurMs / 1000 * sr)); W += W & 1;
  let N = 1; while (N < W) N <<= 1;
  const half = W >> 1, H = N / 2, win = new Float64Array(W);
  for (let i = 0; i < W; i++) { const x = (2 * i) / (W - 1) - 1; win[i] = Math.pow(Math.max(0, 1 - x * x), 1.25); }
  let seed = 98765; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const out = channels.map(() => new Float32Array(len)), norm = new Float32Array(len);
  const re = new Float64Array(N), im = new Float64Array(N), pc = new Float64Array(H + 1), ps = new Float64Array(H + 1);
  const step = half / factor;
  for (let o = -half, pos = -half / factor; o < len; o += half, pos += step) {
    tell(o / len);
    const start = Math.floor(pos);
    for (let k = 0; k <= H; k++) { const a = rnd() * 2 * Math.PI; pc[k] = Math.cos(a); ps[k] = Math.sin(a); }
    // two channels at a time: one goes in the real part, the other in the imaginary part of one transform
    for (let c = 0; c < C; c += 2) {
      const xL = channels[c], xR = channels[c + 1], yL = out[c], yR = out[c + 1];
      re.fill(0); im.fill(0);
      for (let i = 0; i < W; i++) { const j = start + i; if (j >= 0 && j < n) { re[i] = xL[j] * win[i]; if (xR) im[i] = xR[j] * win[i]; } }
      fftN(re, im, false);
      // pull the two spectra apart, keep their strength, give both the same random phases, put them back together
      for (let k = 0; k <= H; k++) {
        const k2 = (N - k) % N, ar = re[k], ai = im[k], br = re[k2], bi = im[k2];
        const mL = Math.hypot((ar + br) / 2, (ai - bi) / 2), mR = Math.hypot((ai + bi) / 2, (br - ar) / 2);
        const Lr = mL * pc[k], Li = (k === 0 || k === H) ? 0 : mL * ps[k], Rr = mR * pc[k], Ri = (k === 0 || k === H) ? 0 : mR * ps[k];
        re[k] = Lr - Ri; im[k] = Li + Rr;
        if (k > 0 && k < H) { re[k2] = Lr + Ri; im[k2] = -Li + Rr; }
      }
      fftN(re, im, true);
      for (let i = 0; i < W; i++) { const j = o + i; if (j >= 0 && j < len) { yL[j] += re[i] * win[i]; if (yR) yR[j] += im[i] * win[i]; } }
    }
    for (let i = 0; i < W; i++) { const j = o + i; if (j >= 0 && j < len) norm[j] += win[i] * win[i]; }
  }
  for (const y of out) for (let i = 0; i < len; i++) if (norm[i] > 1e-3) y[i] /= norm[i];
  const rms = a => { let e = 0; for (const ch of a) for (let i = 0; i < ch.length; i += 4) e += ch[i] * ch[i]; return Math.sqrt(e / Math.max(1, a.length * a[0].length / 4)); };
  const k = rms(channels) / Math.max(1e-9, rms(out));
  if (k > 0.1 && k < 30) for (const y of out) for (let i = 0; i < len; i++) y[i] *= k;
  return out;
}

// how far a long job has come (0 to 1), sent a few times a second
let jobNow = 0, lastTell = 0, span = [0, 1];
function tell(f) { const now = Date.now(); if (now - lastTell < 150) return; lastTell = now; self.postMessage({ id: jobNow, progress: span[0] + (span[1] - span[0]) * Math.max(0, Math.min(1, f)) }); }
self.onmessage = async (e) => {
  const { id, cmd } = e.data;
  jobNow = id; lastTell = 0; span = [0, 1];
  if (cmd === 'wand') {
    try { const r = wandSelect(e.data.channels, e.data.sampleRate, e.data.t, e.data.f, e.data.opts, e.data.fmin); self.postMessage({ id, shapes: r.shapes, info: r.info }); }
    catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
    return;
  }
  if (cmd === 'spectral') {
    try { const r = spectralEdit(e.data.channels, e.data.sampleRate, e.data.op, e.data.fmin); self.postMessage({ id, channels: r.channels, changed: r.changed }, r.channels.map(c => c.buffer)); }
    catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
    return;
  }
  if (cmd === 'declick') {
    try { const r = declick(e.data.channels, e.data.sampleRate, e.data.opts || {}); self.postMessage({ id, channels: r.channels, count: r.count, spots: r.spots, skipped: r.skipped }, r.channels.map(c => c.buffer)); }
    catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
    return;
  }
  if (cmd === 'analyze') {
    try { self.postMessage({ id, plan: analyzeSound(e.data.channels, e.data.sampleRate) }); }
    catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
    return;
  }
  if (cmd === 'profile') {
    try { const p = learnNoise(e.data.channels); self.postMessage({ id, profile: p }, [p.buffer]); }
    catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
    return;
  }
  let { channels } = e.data;
  const { sampleRate, speed, semis, tape, reverse, clean, profile, stretch } = e.data;
  let out, info = {};
  try {
    const stages = (clean && clean.mode ? 1 : 0) + (stretch && stretch.factor > 1 ? 3 : 0) + (speed !== 1 || semis !== 0 ? 1 : 0) || 1;
    let done = 0; const stage = w => { span = [done / stages, (done + w) / stages]; done += w; tell(0); };
    if (clean && clean.mode) {
      stage(1);
      const r = cleanup(channels, sampleRate, { mode: clean.mode, strength: clean.strength, hum: clean.hum, hiss: clean.hiss, profile });
      channels = r.channels; info = r.info;
    }
    if (stretch && stretch.factor > 1) stage(3);
    if (stretch && stretch.factor > 1) channels = stretch.style === 'grains' ? granular(channels, sampleRate, stretch) : dream(channels, sampleRate, stretch);
    if (speed !== 1 || semis !== 0) stage(1);
    if (tape) out = speed === 1 ? channels : channels.map(c => resampleHQ(c, speed));   // speed and pitch move together
    else out = speed === 1 && semis === 0 ? channels : await stretchPitch(channels, sampleRate, speed, semis, tell);
    if (reverse) out.forEach(c => c.reverse());
    self.postMessage({ id, channels: out, info }, out.map(c => c.buffer));
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
