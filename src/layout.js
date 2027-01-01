/* What you see. Any section, tool, button or column can be hidden, and one click brings the original look back.
   `hidden` (in renderer.js) holds the names of what is hidden; it is saved with the session. */
const PARTS = [
  // [where it is, name, what it is called, tools that only make sense with it]
  ['#genBtn', 'gen', 'Generate'], ['.favchip', 'favchip', 'Favorites'], ['label:has(>#autoplay)', 'autoplay', 'Play on select'], ['#stats', 'stats', 'The sound count'],
  ['#tagrow', 'tags', 'Tags'], ['#vmode', 'vmode', 'Wave and Spectrogram'], ['#convBtn', 'conv', 'Convert'], ['#reveal', 'reveal', 'Show in folder'], ['#loopBtn', 'loop', 'Loop'],
  ['#autoFix', 'autofix', 'Auto Fix'], ['#abBtn', 'ab', 'A/B'],
  ['#st-clean', 'st-clean', 'Clean', '#pn-clean'], ['#st-time', 'st-time', 'Time and pitch', '#pn-time'], ['#st-tone', 'st-tone', 'Tone and space', '#pn-tone'], ['#st-level', 'st-level', 'Level', '#pn-level'],
  ['.dcl', 'declick', 'Declick'], ['.ctl:has(>#cleanSel)', 'cleanSel', 'Clean presets', '#nrCtl,#learnNoise,#nrProf'],
  ['.ctl:has(>#speedR)', 'speed', 'Speed'], ['#pitchCtl', 'pitch', 'Pitch'], ['.ctl:has(>#tape)', 'tape', 'Tape'], ['.ctl:has(>#reverse)', 'reverse', 'Reverse'], ['.ctl:has(>#strR)', 'stretch', 'Stretch', '.strGroup'],
  ['#eqGo', 'eq', 'EQ'], ['.wdctl', 'wdseg', 'Mono to Surround'], ['.ctl:has(>#wdR)', 'width', 'Width'], ['#phase', 'phase', 'The phase meter'], ['.ctl:has(>#placeSel)', 'place', 'Place', '#placeAmtCtl'],
  ['.ctl:has(>#mpRev)', 'reverb', 'Reverb'], ['.ctl:has(>#mpCho)', 'chorus', 'Chorus'], ['.ctl:has(>#mpDly)', 'delay', 'Delay', '#dlyMore'],
  ['.ctl:has(>#gainR)', 'volume', 'Volume'], ['.ctl:has(>#fadeIn)', 'fadein', 'Fade in'], ['.ctl:has(>#fadeOut)', 'fadeout', 'Fade out'], ['.ctl:has(>#normalize)', 'normalize', 'Normalize'], ['.ctl:has(>#maxR)', 'maximize', 'Maximize'], ['.ctl:has(>#ceilN)', 'ceiling', 'Ceiling'],
  ...[['fav', 'The star column'], ['wave', 'Sound colors'], ['dir', 'The Folder column'], ['ext', 'The Type column'], ['fmt', 'The Format column'], ['dur', 'The Length column'], ['size', 'The Size column']].map(([c, n]) => [`.cols span[data-k="${c}"]`, 'col-' + c, n]),
];
const SECTIONS = { side: ['#sidewrap', 'The folder panel'], legend: ['#sclegend', 'The sound color legend'], spec: ['#specbox', 'The spectrum'], edit: ['#edit', 'The edit tools'] };
for (const [sel, k, name] of PARTS) { const el = document.querySelector(sel); if (el) el.dataset.part = k; else console.error('layout: no ' + name); }

let arrangeOn = false;
function arranging() { return arrangeOn; }
const isHidden = k => k === 'col-wave' ? !showWaves : hidden.has(k);
function syncParts() {
  for (const [sel, k, , subs] of PARTS) {
    const el = document.querySelector(sel), h = isHidden(k); if (!el) continue;
    el.classList.toggle('parthid', h);
    if (subs) document.querySelectorAll(subs).forEach(x => x.classList.toggle(x.classList.contains('pane') ? 'parthid' : 'subhid', h));
  }
  for (const [k, [sel]] of Object.entries(SECTIONS)) $(sel).classList.toggle('secthid', hidden.has(k));
  $('#sclegend').classList.toggle('parthid', hidden.has('legend'));
}

/* A short message above the player, with one thing you can do about it */
let toastT = 0;
function toast(msg, act, fn) {
  const t = $('#toast'), b = t.querySelector('button');
  t.querySelector('span').textContent = msg; b.textContent = act || ''; b.onclick = () => { t.classList.remove('show'); fn && fn(); };
  document.documentElement.style.setProperty('--foot-h', $('footer').offsetHeight + 'px');
  t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 7000);
}

function togglePart(k) {
  if (k === 'col-wave') setWaves(!showWaves, true);
  else hidden.has(k) ? hidden.delete(k) : hidden.add(k);
  syncLayout(); saveSession();
}
// the small x on a section
document.addEventListener('click', e => {
  const b = e.target.closest('.hx'); if (!b || arrangeOn) return;
  e.stopPropagation(); const k = b.dataset.hide;
  togglePart(k); toast(SECTIONS[k][1] + (k === 'edit' ? ' are hidden.' : ' is hidden.'), 'Undo', () => { if (hidden.has(k)) togglePart(k); });
}, true);

/* Choose what to hide: everything that can go wears a small mark. Nothing else reacts until you are done. */
function setArrange(on) {
  if (on) { showTab('lib'); viewMenu(false); closeGen(); $('#toast').classList.remove('show'); }
  arrangeOn = on; document.body.classList.toggle('arrange', on);
  syncLayout(); if (on) $('#arrDone').focus();
}
const arrFree = e => !e.target.closest || e.target.closest('#arrBar,#viewMenu,#viewBtn,#sideGrip,#footGrip,#specGrip,.cr');
for (const ev of ['click', 'mousedown', 'pointerdown', 'dblclick', 'contextmenu', 'dragstart', 'wheel']) document.addEventListener(ev, e => {
  if (!arrangeOn || arrFree(e)) return;
  if (ev === 'wheel') { if (e.target.closest('#wavebox,#specbox,.ctl')) e.stopPropagation(); return; }
  e.preventDefault(); e.stopPropagation();
  if (ev !== 'click') return;
  const x = e.target.closest('.hx'), p = e.target.closest('[data-part]');
  if (x) togglePart(x.dataset.hide); else if (p) togglePart(p.dataset.part);
}, { capture: true, passive: false });
document.addEventListener('keydown', e => {
  if (!arrangeOn) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setArrange(false); return; }
  if (arrFree(e) || e.key === 'Tab') return;
  e.stopPropagation(); e.preventDefault();
  const x = e.target.closest('.hx'), p = e.target.closest('[data-part]');
  if ((e.key === 'Enter' || e.key === ' ') && (x || p)) togglePart(x ? x.dataset.hide : p.dataset.part);
}, true);

/* The original look: everything visible, first sizes, only Clean open, list and waveform. Sounds, tags and edits stay as they are. */
function resetLook() {
  const was = { hidden: [...hidden], stOpen: [...stOpen], sideW, waveH, specW, colW: { ...colW }, lay: { ...lay }, showWaves, viewMode, map: mapMode, vstate: { ...vstate } };
  const put = o => {
    hidden = new Set(o.hidden); stOpen = new Set(o.stOpen); sideW = o.sideW; waveH = o.waveH; specW = o.specW; colW = { ...o.colW }; lay = { ...o.lay };
    setWaves(o.showWaves, true); if (viewMode !== o.viewMode) setViewMode(o.viewMode);
    if (mapMode !== o.map) setMapMode(o.map);
    vstate = { ...o.vstate }; applyVbox(); syncLayout(); saveSession();
  };
  if (arrangeOn) setArrange(false);
  put({ hidden: [], stOpen: ['clean'], sideW: 250, waveH: 112, specW: 300, colW: COL_DEF, lay: LAY_DEF, showWaves: true, viewMode: 'wave', map: false, vstate: { ...vstate, float: false, dock: 1 } });
  viewMenu(false); toast('Back to the original look.', 'Undo', () => put(was));
}
$('#vwArrange').onclick = () => setArrange(true);
$('#vwReset').onclick = $('#arrReset').onclick = () => { showTab('lib'); resetLook(); };
$('#arrDone').onclick = () => setArrange(false);
