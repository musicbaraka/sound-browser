// The quick, last part of every edit, off the window's thread so the app never freezes:
// EQ, volume, normalize, limiter, fades, and the 24-bit WAV that is ready to drag.
import './eq.js';
import './limiter.js';
const { applyCoefs } = globalThis.SL_EQ, { maximize } = globalThis.SL_LIMIT;

export function level(chs, sr, o) {
  const len = chs[0].length, info = { limitDb: 0 };
  let g = Math.pow(10, (o.gain || 0) / 20);
  if (o.normalize) { const p = peakOf(chs); if (p > 0) g *= Math.pow(10, -0.3 / 20) / p; }
  if (g !== 1) for (const ch of chs) for (let i = 0; i < len; i++) ch[i] *= g;
  if (o.maxDb > 0) info.limitDb = maximize(chs, sr, o.maxDb, o.ceiling).reductionDb;
  const fi = Math.min(len, o.fadeIn || 0), fo = Math.min(len, o.fadeOut || 0);
  if (fi || fo) for (const ch of chs) {
    for (let i = 0; i < fi; i++) ch[i] *= i / fi;
    for (let i = Math.max(fi, len - fo); i < len; i++) ch[i] *= (len - 1 - i) / fo;
  }
  return info;
}
export function peakOf(chs) { let p = 0; for (const ch of chs) for (let i = 0; i < ch.length; i++) { const v = Math.abs(ch[i]); if (v > p) p = v; } return p; }
export function encodeWav(chs, sr) {
  const nch = chs.length, len = chs[0].length, bps = 3, block = nch * bps, data = len * block;
  const ab = new ArrayBuffer(44 + data), v = new DataView(ab);
  const w = (o, s) => { for (let i = 0; i < 4; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + data, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nch, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * block, true); v.setUint16(32, block, true); v.setUint16(34, 24, true);
  w(36, 'data'); v.setUint32(40, data, true);
  const u8 = new Uint8Array(ab); let o = 44;
  for (let i = 0; i < len; i++) for (let c = 0; c < nch; c++) {
    const s = Math.round(Math.max(-1, Math.min(1, chs[c][i])) * 8388607);
    u8[o++] = s & 255; u8[o++] = (s >> 8) & 255; u8[o++] = (s >> 16) & 255;
  }
  return ab;
}

if (typeof self !== 'undefined') self.onmessage = e => {
  const { id, cmd, channels, sr } = e.data;
  try {
    if (cmd === 'eq') { applyCoefs(channels, e.data.coefs); self.postMessage({ id, channels }, channels.map(c => c.buffer)); return; }
    if (cmd === 'level') {
      if (e.data.coefs && e.data.coefs.length) applyCoefs(channels, e.data.coefs);
      const info = level(channels, sr, e.data.opts);
      self.postMessage({ id, channels, info, peak: peakOf(channels) }, channels.map(c => c.buffer)); return;
    }
    if (cmd === 'wav') { const wav = encodeWav(channels, sr); self.postMessage({ id, wav }, [wav]); return; }
    throw new Error('unknown job ' + cmd);
  } catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
};
