'use strict';
/* "Place it": put a sound in a space. Synthesized room responses (convolution) plus filters for walls,
   devices and distance, rendered offline with Web Audio. */
const PLACES = {
  'small-room':   { label: 'Small room',               ir: { decay: 0.45, pre: 0.004, bright: 9000, dark: 2500, early: 6 }, wet: 0.45 },
  'bathroom':     { label: 'Bathroom (tiled)',         ir: { decay: 1.2, pre: 0.002, bright: 12000, dark: 6000, early: 10 }, wet: 0.55 },
  'living-room':  { label: 'Living room',              ir: { decay: 0.6, pre: 0.006, bright: 7000, dark: 1800, early: 5 }, wet: 0.35 },
  'hall':         { label: 'Concert hall',             ir: { decay: 2.3, pre: 0.025, bright: 8000, dark: 2500, early: 8 }, wet: 0.45 },
  'church':       { label: 'Church',                   ir: { decay: 4.5, pre: 0.04, bright: 7000, dark: 2000, early: 6 }, wet: 0.6 },
  'cathedral':    { label: 'Cathedral',                ir: { decay: 7.5, pre: 0.06, bright: 6000, dark: 1600, early: 6 }, wet: 0.7 },
  'airport':      { label: 'Airport terminal',         ir: { decay: 3.4, pre: 0.05, bright: 10000, dark: 3500, early: 8 }, wet: 0.6, pre: [['highpass', 120]] },
  'garage':       { label: 'Parking garage',           ir: { decay: 2.6, pre: 0.012, bright: 9000, dark: 3500, flutter: 0.017 }, wet: 0.6 },
  'tunnel':       { label: 'Tunnel',                   ir: { decay: 3.2, pre: 0.02, bright: 6000, dark: 1800, flutter: 0.031 }, wet: 0.65 },
  'stadium':      { label: 'Stadium',                  ir: { decay: 3.8, pre: 0.14, bright: 7000, dark: 2200, echo: 0.33 }, wet: 0.6 },
  'next-room':    { label: 'Next room (door open)',    ir: { decay: 0.8, pre: 0.01, bright: 4000, dark: 1500, early: 6 }, wet: 0.6, dry: 0.5, pre: [['lowpass', 1800, 0.7]], gain: 0.8 },
  'neighbor':     { label: "Neighbor's apartment (through the wall)", ir: { decay: 0.5, pre: 0.005, bright: 1200, dark: 500, early: 4 }, wet: 0.4, dry: 0.8,
                    pre: [['lowpass', 380, 0.8], ['lowpass', 600, 0.6], ['peaking', 110, 1, 5]], gain: 0.55 },
  'telephone':    { label: 'Telephone',                wet: 0, pre: [['highpass', 320, 0.8], ['lowpass', 3300, 0.9], ['peaking', 1600, 1.2, 6]], drive: 2.5, gain: 0.8 },
  'radio':        { label: 'Old radio',                wet: 0, pre: [['highpass', 450, 0.7], ['lowpass', 4200, 1.1], ['peaking', 2200, 1, 4]], drive: 4, gain: 0.75 },
  'megaphone':    { label: 'Megaphone',                ir: { decay: 0.9, pre: 0.02, bright: 5000, dark: 2000, early: 4 }, wet: 0.25, pre: [['highpass', 600, 0.9], ['lowpass', 3800, 1.4], ['peaking', 1800, 1.5, 9]], drive: 8, gain: 0.6 },
  'far-outside':  { label: 'Outside, far away',        ir: { decay: 1.4, pre: 0.22, bright: 3500, dark: 1200, echo: 0.42 }, wet: 0.35, dry: 0.55, pre: [['highpass', 160, 0.7], ['lowpass', 2600, 0.7]], gain: 0.6 },
  'underwater':   { label: 'Underwater',               ir: { decay: 1.6, pre: 0.01, bright: 900, dark: 400, early: 3 }, wet: 0.5, dry: 0.6, pre: [['lowpass', 520, 1.4], ['lowpass', 900, 0.7]], gain: 0.9 }
};

// Stereo room response: decaying noise that gets darker over time, early reflections, flutter or a distant echo
const irKept = new Map();
function makeIR(ctx, sr, p) {
  const key = sr + JSON.stringify(p); let b = irKept.get(key);
  if (!b) { b = buildIR(ctx, sr, p); if (irKept.size > 6) irKept.clear(); irKept.set(key, b); }
  return b;
}
function buildIR(ctx, sr, p) {
  const len = Math.ceil(sr * Math.min(9, p.pre + p.decay * 1.15 + (p.echo || 0) + 0.05));
  const buf = ctx.createBuffer(2, len, sr);
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch), p0 = Math.round(p.pre * sr);
    let lp = 0;
    for (let i = p0; i < len; i++) {
      const t = (i - p0) / sr;
      const env = Math.pow(10, -3 * t / p.decay);                                  // -60 dB after "decay" seconds
      const fc = p.bright * Math.pow(p.dark / p.bright, Math.min(1, t / p.decay));  // brightness fades with time
      const a = Math.exp(-2 * Math.PI * fc / sr);
      lp = (1 - a) * rnd() + a * lp;
      d[i] = lp * env * 3;
    }
    if (p.early) for (let k = 1; k <= p.early; k++) {                               // first reflections from walls
      const at = Math.round((p.pre + 0.003 * k * (1 + 0.37 * ((k * 7 + ch * 3) % 5))) * sr);
      if (at < len) d[at] += (ch ? -1 : 1) * 0.6 / k;
    }
    if (p.flutter) for (let k = 1; k * p.flutter < p.decay * 0.6; k++) {             // parallel walls: repeating slaps
      const at = Math.round((p.pre + k * p.flutter * (1 + ch * 0.03)) * sr);
      if (at < len) d[at] += 0.5 * Math.pow(10, -3 * k * p.flutter / p.decay);
    }
    if (p.echo) { const at = Math.round((p.pre + p.echo + ch * 0.011) * sr); if (at < len) d[at] += 0.7; }
  }
  return buf;
}
function filterChain(ctx, list) {
  return list.map(([type, freq, q = 0.7, gain = 0]) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; f.gain.value = gain; return f; });
}
function driveCurve(k) {
  const n = 2048, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
  return c;
}
// Returns new channel arrays (stereo, longer when the place has a tail). amount 0..1 blends with the original.
async function placeIt(chs, sr, key, amount) {
  const P = PLACES[key];
  if (!P || amount <= 0) return chs;
  const tail = P.ir ? Math.min(9, P.ir.pre + P.ir.decay * 1.15 + (P.ir.echo || 0)) : 0.05;
  const n = chs[0].length, total = n + Math.ceil(tail * sr);
  const ctx = new OfflineAudioContext(2, total, sr);
  const src = ctx.createBuffer(chs.length, n, sr);
  chs.forEach((c, i) => src.copyToChannel(c, i));
  const node = ctx.createBufferSource(); node.buffer = src;
  let head = node;
  for (const f of filterChain(ctx, P.pre || [])) { head.connect(f); head = f; }
  if (P.drive) { const ws = ctx.createWaveShaper(); ws.curve = driveCurve(P.drive); ws.oversample = '4x'; head.connect(ws); head = ws; }
  const out = ctx.createGain(); out.gain.value = P.gain || 1; out.connect(ctx.destination);
  const dry = ctx.createGain(); dry.gain.value = P.dry ?? 1; head.connect(dry); dry.connect(out);
  if (P.ir && P.wet > 0) {
    const conv = ctx.createConvolver(); conv.normalize = true; conv.buffer = makeIR(ctx, sr, P.ir);
    const wet = ctx.createGain(); wet.gain.value = P.wet * 1.6;
    head.connect(conv); conv.connect(wet); wet.connect(out);
  }
  node.start();
  const r = await ctx.startRendering();
  const res = [r.getChannelData(0).slice(), r.getChannelData(1).slice()];
  // keep about the original loudness (quieter on purpose for walls and distance) and never clip
  let inE = 0, outE = 0, pk = 0;                                       // total energy per channel, before and after
  for (const c of chs) for (let i = 0; i < n; i++) inE += c[i] * c[i];
  inE /= chs.length;
  for (const c of res) for (let i = 0; i < total; i++) { const v = c[i]; outE += v * v; if (Math.abs(v) > pk) pk = Math.abs(v); }
  outE /= 2;
  let scale = outE > 0 ? Math.sqrt(inE / outE) * (P.gain || 1) : 1;
  if (pk * scale > 0.94) scale = 0.94 / pk;
  for (const c of res) for (let i = 0; i < total; i++) c[i] *= scale;
  if (amount < 1) for (let c = 0; c < 2; c++) {                        // blend: part original, part placed
    const o = chs[Math.min(c, chs.length - 1)], d = res[c];
    for (let i = 0; i < total; i++) d[i] = (1 - amount) * (i < n ? o[i] : 0) + amount * d[i];
  }
  return res;
}

/* Reverb, chorus and delay for any sound (the same three the MIDI synth has), rendered offline.
   Order: chorus, then delay, then reverb, like on a mixing desk. The tails of the echoes and the
   reverb are kept after the end of the sound. Amounts are 0 to 100. */
const FX_HALL = { decay: 2.2, pre: 0.02, bright: 8500, dark: 2600, early: 8 };
async function fxIt(chs, sr, fx) {
  const rev = (fx.rev || 0) / 100, cho = (fx.cho || 0) / 100, dmix = (fx.dly && fx.dly.mix || 0) / 100;
  if (rev <= 0 && cho <= 0 && dmix <= 0) return chs;
  const dsec = dmix > 0 ? Math.max(0.01, Math.min(2, fx.dly.sec)) : 0, dfb = dmix > 0 ? Math.min(0.9, (fx.dly.fb || 0) / 100) : 0;
  const echoTail = dmix > 0 ? Math.min(10, dsec * (dfb > 0.01 ? Math.log(0.001) / Math.log(dfb) : 1) + dsec) : 0;
  const tail = (rev > 0 ? FX_HALL.pre + FX_HALL.decay * 1.15 : 0) + echoTail + 0.05;
  const n = chs[0].length, total = n + Math.ceil(tail * sr);
  const ctx = new OfflineAudioContext(2, total, sr);
  const src = ctx.createBuffer(chs.length, n, sr); chs.forEach((c, i) => src.copyToChannel(c, i));
  const node = ctx.createBufferSource(); node.buffer = src;
  let head = node;
  if (cho > 0) {                       // two slowly moving short delays, one per side: width and shimmer
    const sum = ctx.createGain(), split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2), wet = ctx.createGain();
    wet.gain.value = cho * 0.8; head.connect(sum);
    head.connect(split);
    [[0, 0.016, 0.83], [1, 0.022, 1.13]].forEach(([side, base, rate]) => {
      const d = ctx.createDelay(0.1), lfo = ctx.createOscillator(), depth = ctx.createGain();
      d.delayTime.value = base; lfo.frequency.value = rate; depth.gain.value = 0.0035;
      lfo.connect(depth); depth.connect(d.delayTime); lfo.start();
      split.connect(d, chs.length > 1 ? side : 0); d.connect(merge, 0, side);
    });
    merge.connect(wet); wet.connect(sum); head = sum;
  }
  if (dmix > 0) {                      // echoes, each a little darker, like a tape delay
    const sum = ctx.createGain(), dl = ctx.createDelay(4), fb = ctx.createGain(), wet = ctx.createGain(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 5500; hp.type = 'highpass'; hp.frequency.value = 120;
    dl.delayTime.value = dsec; fb.gain.value = dfb; wet.gain.value = dmix;
    head.connect(sum); head.connect(dl); dl.connect(lp); lp.connect(hp); hp.connect(fb); fb.connect(dl); hp.connect(wet); wet.connect(sum);
    head = sum;
  }
  const out = ctx.createGain(); out.connect(ctx.destination);
  head.connect(out);
  if (rev > 0) {                       // a warm hall
    const conv = ctx.createConvolver(); conv.normalize = true; conv.buffer = makeIR(ctx, sr, FX_HALL);
    const wet = ctx.createGain(); wet.gain.value = rev * 1.1;
    head.connect(conv); conv.connect(wet); wet.connect(out);
  }
  node.start();
  const r = await ctx.startRendering();
  const res = [r.getChannelData(0).slice(), r.getChannelData(1).slice()];
  let pk = 0; for (const c of res) for (let i = 0; i < total; i++) { const v = Math.abs(c[i]); if (v > pk) pk = v; }
  if (pk > 0.97) { const k = 0.97 / pk; for (const c of res) for (let i = 0; i < total; i++) c[i] *= k; }   // never clip
  // drop the silent end of the tail
  let end = total; while (end > n && Math.abs(res[0][end - 1]) < 1e-4 && Math.abs(res[1][end - 1]) < 1e-4) end--;
  return end < total ? res.map(c => c.slice(0, end + Math.round(0.02 * sr) > total ? total : end + Math.round(0.02 * sr))) : res;
}

/* ---------- Stereo width: 0 = mono, 1 = as recorded, 1.5 = wide, 2 = surround ----------
   Works on middle and sides. The middle is never touched, so a wide sound folded down to mono
   (a phone, a club, a TV) still gives back exactly the original middle: nothing disappears.
   Past 1 the sides come up, and a scattered copy of the middle is added to one side and taken away
   from the other: that is the out-of-phase trick that seems to put sound around you.
   Lows under 180 Hz stay in the centre, where they belong. Mono sounds get real width too. */
const WIDTH_U = w => Math.max(0, Math.min(1, w - 1));
const widthDecor = w => 0.55 * WIDTH_U(w) + 0.6 * WIDTH_U(w) ** 2;
const scatterIR = new WeakMap();
function makeScatter(ctx) {                                            // 25 ms of sparse, fading echoes: spreads, does not ring
  if (scatterIR.has(ctx)) return scatterIR.get(ctx);
  const sr = ctx.sampleRate, n = Math.ceil(0.025 * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  let seed = 4711, e = 0; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let k = 0; k < 30; k++) { const at = Math.min(n - 1, Math.round((0.0012 + 0.0235 * (k + rnd()) / 30) * sr)), v = (rnd() < 0.5 ? -1 : 1) * Math.exp(-k / 16); d[at] += v; }
  for (const v of d) e += v * v; e = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= e;
  scatterIR.set(ctx, b); return b;
}
function makeWidth(ctx, hold) {
  const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const input = G(1); input.channelCount = 2; input.channelCountMode = 'explicit'; input.channelInterpretation = 'speakers';
  const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2), output = G(1);
  const mid = G(1), side = G(1), lh = G(0.5), rh = G(0.5), ls = G(0.5), rs = G(-0.5);
  input.connect(split);
  split.connect(lh, 0); split.connect(rh, 1); lh.connect(mid); rh.connect(mid);
  split.connect(ls, 0); split.connect(rs, 1); ls.connect(side); rs.connect(side);
  const hp = () => { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 180; f.Q.value = 0.707; return f; };
  const sBase = G(1), sMore = G(0), dec = G(0), hs = hp(), hm = hp(), conv = ctx.createConvolver(), sOut = G(1), sNeg = G(-1);
  conv.normalize = false; conv.buffer = makeScatter(ctx);
  side.connect(sBase); sBase.connect(sOut); side.connect(hs); hs.connect(sMore); sMore.connect(sOut);
  mid.connect(hm); hm.connect(conv); conv.connect(dec); dec.connect(sOut);
  mid.connect(merge, 0, 0); mid.connect(merge, 0, 1); sOut.connect(merge, 0, 0); sOut.connect(sNeg); sNeg.connect(merge, 0, 1);
  merge.connect(output);
  const set = w => {
    const d = widthDecor(w), t = ctx.currentTime, p = (a, v) => hold ? (a.value = v) : a.setTargetAtTime(v, t, 0.03);
    p(sBase.gain, Math.min(1, w)); p(sMore.gain, WIDTH_U(w)); p(dec.gain, d); p(output.gain, hold === 'raw' ? 1 : 1 / Math.sqrt(1 + d * d));
  };
  return { input, output, set };
}
async function widthIt(chs, sr, w, twoChannels) {
  if (w === 1) return chs;
  const n = chs[0].length;
  if (w < 1) {
    if (chs.length < 2) return chs;
    const [L, R] = chs;
    for (let i = 0; i < n; i++) { const m = (L[i] + R[i]) / 2, s = (L[i] - R[i]) / 2 * w; L[i] = m + s; R[i] = m - s; }
    return w === 0 && !twoChannels ? [L] : [L, R];                      // mono is a real one-channel file
  }
  const ctx = new OfflineAudioContext(2, n, sr), src = ctx.createBuffer(chs.length, n, sr);
  chs.forEach((c, i) => src.copyToChannel(c, i));
  const node = ctx.createBufferSource(); node.buffer = src;
  const W = makeWidth(ctx, 'raw'); W.set(w); node.connect(W.input); W.output.connect(ctx.destination); node.start();
  const r = await ctx.startRendering(), res = [r.getChannelData(0), r.getChannelData(1)];
  // same loudness as before, so wide does not win just by being louder, and never clip
  let a = 0, b = 0, pk = 0; for (const c of chs) for (let i = 0; i < n; i++) a += c[i] * c[i]; a /= chs.length;
  for (const c of res) for (let i = 0; i < n; i++) { const v = c[i]; b += v * v; if (v > pk) pk = v; else if (-v > pk) pk = -v; } b /= 2;
  let k = b > 0 ? Math.min(1, Math.sqrt(a / b)) : 1; if (pk * k > 0.97) k = 0.97 / pk;
  if (k !== 1) for (const c of res) for (let i = 0; i < n; i++) c[i] *= k;
  return res;
}
