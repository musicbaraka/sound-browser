const { app } = require('electron'); const fs=require('fs'), path=require('path');
const [lib,out]=process.argv.slice(-2); app.setPath('userData', path.join(out,'ud')); fs.mkdirSync(app.getPath('userData'),{recursive:true});
fs.writeFileSync(path.join(app.getPath('userData'),'library.json'), JSON.stringify({folders:[lib],favorites:[],session:{}}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.on('browser-window-created',(e,win)=>{ win.setSize(1440,900); win.webContents.on('console-message',(ev)=>{const m=String(ev.message||ev); if(/rror|Uncaught/i.test(m)) console.log('[r]',m.slice(0,300));});
 win.webContents.on('did-finish-load', async()=>{ const js=s=>win.webContents.executeJavaScript(s);
 try { for(let i=0;i<100 && !(await js('files.length>=2 && !scanState.size'));i++) await wait(200);
 const r = {};
 const go = async (name, f, extra='') => {
   await js(`select(view.findIndex(r=>r.name===${JSON.stringify(name)}), false)`); for(let i=0;i<40 && !(await js('!!ed.buf'));i++) await wait(100);
   const t0 = Date.now(); await js(`${extra} setStretch(${f}); 0`);
   await wait(300); for(let i=0;i<200 && (await js('!ed.out || ed.rendering'));i++) await wait(100);
   return js(`(()=>{ const o=ed.out[0], sr=ed.buf.sampleRate; let pk=0; for (const v of o) pk=Math.max(pk,Math.abs(v));
     // pitch: count zero crossings in the middle second
     let z=0; const a=Math.floor(o.length/2), b=a+sr; for(let i=a+1;i<b;i++) if((o[i-1]<0)!==(o[i]<0)) z++;
     return {inLen:+ed.buf.duration.toFixed(2), outLen:+(o.length/sr).toFixed(2), hz: Math.round(z/2), peak:+pk.toFixed(2), name: ed.name, ms: ${'Date.now()'} }; })()`).then(x => (x.ms = x.ms - t0, x));
 };
 r.tone8 = await go('Tone A.wav', 8);
 r.texture20 = await go('Texture.wav', 20, 'ed.grain=250; ed.spray=60;');
 await win.webContents.capturePage().then(img=>fs.writeFileSync(path.join(out,'st.png'), img.toPNG()));
 r.big = await go('Tone A.wav', 1000); r.spray0 = await go('Tone A.wav', 4, 'ed.spray=0; ed.grain=60;');
 r.status = await js(`$('#status').textContent`);
 console.log('RESULT', JSON.stringify(r, null, 1)); } catch(e){ console.log('ERR', e.message); }
 app.quit(); }); });
require('../src/main.js');
