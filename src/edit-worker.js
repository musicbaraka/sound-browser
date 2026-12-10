// Speed, pitch and reverse processing, run off the main thread.
import { SoundTouch, SimpleFilter } from './vendor/soundtouch.js';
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

// Tape mode: plain resampling, so speed and pitch move together (Catmull-Rom interpolation).
function resample(x, speed) {
  const n = Math.max(1, Math.round(x.length / speed));
  const y = new Float32Array(n), last = x.length - 1;
  for (let i = 0; i < n; i++) {
    const p = i * speed, k = Math.floor(p), t = p - k;
    const a = x[Math.max(0, k - 1)], b = x[Math.min(last, k)], c = x[Math.min(last, k + 1)], d = x[Math.min(last, k + 2)];
    y[i] = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  }
  return y;
}

// Independent speed and pitch with SoundTouch (works on stereo pairs).
function stretchPair(L, R, speed, semis, sampleRate) {
  const st = new SoundTouch();
  st.tempo = speed;
  st.pitchSemitones = semis;
  const n = L.length, pad = Math.ceil(sampleRate * 0.6), total = n + pad;
  const source = {
    extract(target, num, pos) {
      const m = Math.max(0, Math.min(num, total - pos));
      for (let i = 0; i < m; i++) { const j = pos + i; target[2 * i] = j < n ? L[j] : 0; target[2 * i + 1] = j < n ? R[j] : 0; }
      return m;
    }
  };
  const filter = new SimpleFilter(source, st);
  const want = Math.max(1, Math.round(n / speed));
  const oL = new Float32Array(want), oR = new Float32Array(want);
  const B = 8192, buf = new Float32Array(B * 2);
  let got = 0;
  while (got < want) {
    const k = filter.extract(buf, B);
    if (!k) break;
    const m = Math.min(k, want - got);
    for (let i = 0; i < m; i++) { oL[got + i] = buf[2 * i]; oR[got + i] = buf[2 * i + 1]; }
    got += m;
  }
  return [oL, oR];
}


/* ---------- Noise reduction (spectral gating with a learned or estimated noise profile) ---------- */
const NR_N = 2048, NR_H = 512, NR_B = NR_N / 2 + 1;
let nrT = null;
function nrTables() {
  if (nrT) return nrT;
  const N = NR_N, bits = Math.log2(N), rev = new Uint32Array(N);
  for (let i = 0; i < N; i++) { let r = 0, x = i; for (let b = 0; b < bits; b++) { r = (r << 1) | (x & 1); x >>= 1; } rev[i] = r; }
  const cos = new Float64Array(N / 2), sin = new Float64Array(N / 2), win = new Float64Array(N);
  for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = -Math.sin(2 * Math.PI * i / N); }
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
  return (nrT = { rev, cos, sin, win });
}
function fft(re, im, inverse) {
  const { rev, cos, sin } = nrTables(), N = NR_N;
  for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  const sg = inverse ? -1 : 1;
  for (let size = 2; size <= N; size <<= 1) {
    const half = size >> 1, step = N / size;
    for (let i = 0; i < N; i += size) for (let j = 0, k = 0; j < half; j++, k += step) {
      const a = i + j, b = a + half, c = cos[k], s = sin[k] * sg;
      const tr = re[b] * c - im[b] * s, ti = re[b] * s + im[b] * c;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
}
function frameMag(x, start, re, im, mag) {
  const { win } = nrTables();
  for (let i = 0; i < NR_N; i++) { const j = start + i; re[i] = (j >= 0 && j < x.length ? x[j] : 0) * win[i]; im[i] = 0; }
  fft(re, im, false);
  for (let k = 0; k < NR_B; k++) mag[k] = Math.hypot(re[k], im[k]);
}
function mixMono(chs) {
  if (chs.length === 1) return chs[0];
  const n = chs[0].length, m = new Float32Array(n);
  for (const c of chs) for (let i = 0; i < n; i++) m[i] += c[i] / chs.length;
  return m;
}
// Average magnitude per frequency bin over the given audio: the "noise fingerprint"
function learnProfile(chs) {
  const x = mixMono(chs), re = new Float64Array(NR_N), im = new Float64Array(NR_N), mag = new Float64Array(NR_B);
  const prof = new Float32Array(NR_B);
  let frames = 0;
  for (let s = 0; s + NR_N <= Math.max(x.length, NR_N); s += NR_H) { frameMag(x, s, re, im, mag); for (let k = 0; k < NR_B; k++) prof[k] += mag[k]; frames++; }
  for (let k = 0; k < NR_B; k++) prof[k] /= Math.max(1, frames);
  return prof;
}
// No learned profile: estimate the noise floor as a low percentile of each bin over time
function estimateProfile(chs) {
  const x = mixMono(chs), re = new Float64Array(NR_N), im = new Float64Array(NR_N), mag = new Float64Array(NR_B);
  const total = Math.max(1, Math.floor((x.length - NR_N) / NR_H) + 1), F = Math.min(400, total);
  const cols = Array.from({ length: NR_B }, () => new Float32Array(F));
  for (let f = 0; f < F; f++) {
    const s = Math.round(f * (total - 1) / Math.max(1, F - 1)) * NR_H;
    frameMag(x, s, re, im, mag);
    for (let k = 0; k < NR_B; k++) cols[k][f] = mag[k];
  }
  const prof = new Float32Array(NR_B), q = Math.floor(F * 0.1);
  for (let k = 0; k < NR_B; k++) { cols[k].sort(); prof[k] = cols[k][q] * 2.7; } // 10th percentile of noise magnitudes is about 1/2.7 of their mean
  return prof;
}
function denoise(x, prof, amountDb) {
  const { win } = nrTables();
  const floor = Math.pow(10, -amountDb / 20), thresh = 2.0; // treat anything under ~6 dB above the noise as noise
  const n = x.length, out = new Float64Array(n + 2 * NR_N), norm = new Float64Array(n + 2 * NR_N);
  const re = new Float64Array(NR_N), im = new Float64Array(NR_N);
  const gain = new Float64Array(NR_B), prev = new Float64Array(NR_B).fill(1), sm = new Float64Array(NR_B);
  for (let s = -NR_N + NR_H; s < n; s += NR_H) {
    for (let i = 0; i < NR_N; i++) { const j = s + i; re[i] = (j >= 0 && j < n ? x[j] : 0) * win[i]; im[i] = 0; }
    fft(re, im, false);
    for (let k = 0; k < NR_B; k++) {
      const m = Math.hypot(re[k], im[k]), nz = prof[k] * thresh;
      let g = m > 1e-12 ? 1 - (nz * nz) / (m * m) : 0;
      g = Math.max(floor, Math.min(1, g));
      g = Math.max(g, prev[k] * 0.65); // release smoothing keeps tails natural and avoids "musical noise"
      gain[k] = g;
    }
    for (let k = 0; k < NR_B; k++) sm[k] = (gain[Math.max(0, k - 1)] + 2 * gain[k] + gain[Math.min(NR_B - 1, k + 1)]) / 4;
    for (let k = 0; k < NR_B; k++) { prev[k] = gain[k]; re[k] *= sm[k]; im[k] *= sm[k]; if (k > 0 && k < NR_N / 2) { re[NR_N - k] = re[k]; im[NR_N - k] = -im[k]; } }
    fft(re, im, true);
    for (let i = 0; i < NR_N; i++) { const j = s + i + NR_N; const w = win[i]; out[j] += re[i] / NR_N * w; norm[j] += w * w; }
  }
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) { const w = norm[i + NR_N]; y[i] = w > 1e-6 ? out[i + NR_N] / w : 0; }
  return y;
}

// how far a long job has come (0 to 1), sent a few times a second
let jobNow = 0, lastTell = 0, span = [0, 1];
function tell(f) { const now = Date.now(); if (now - lastTell < 150) return; lastTell = now; self.postMessage({ id: jobNow, progress: span[0] + (span[1] - span[0]) * Math.max(0, Math.min(1, f)) }); }
self.onmessage = (e) => {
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
    if (tape) {
      out = speed === 1 ? channels : channels.map(c => resample(c, speed));
    } else if (speed === 1 && semis === 0) {
      out = channels;
    } else {
      out = [];
      for (let c = 0; c < channels.length; c += 2) {
        const L = channels[c], R = channels[c + 1] || channels[c];
        const [a, b] = stretchPair(L, R, speed, semis, sampleRate);
        out.push(a);
        if (channels[c + 1]) out.push(b);
      }
    }
    if (reverse) out.forEach(c => c.reverse());
    self.postMessage({ id, channels: out, info }, out.map(c => c.buffer));
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
