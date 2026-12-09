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
 const smooth = `(()=>{ const o=ed.out[0], sr=ed.buf.sampleRate, w=Math.floor(sr*0.02); const env=[]; for(let i=0;i+w<o.length;i+=w){ let e=0; for(let k=i;k<i+w;k++) e+=o[k]*o[k]; env.push(Math.sqrt(e/w)); } const m=env.reduce((a,b)=>a+b)/env.length; const sd=Math.sqrt(env.reduce((a,b)=>a+(b-m)*(b-m),0)/env.length); return +(sd/m).toFixed(2); })()`;
 r.tone_dream8 = await go('Tone A.wav', 8);
 r.hits_orig_wobble = await js(`select(view.findIndex(r=>r.name==='Hits.wav'), false)`).then(()=>wait(800)).then(()=>js(`(()=>{ const o=ed.buf.getChannelData(0), sr=ed.buf.sampleRate, w=Math.floor(sr*0.02); const env=[]; for(let i=0;i+w<o.length;i+=w){ let e=0; for(let k=i;k<i+w;k++) e+=o[k]*o[k]; env.push(Math.sqrt(e/w)); } const m=env.reduce((a,b)=>a+b)/env.length; const sd=Math.sqrt(env.reduce((a,b)=>a+(b-m)*(b-m),0)/env.length); return +(sd/m).toFixed(2); })()`));
 r.hits_dream10 = await go('Hits.wav', 10, "ed.strStyle='dream'; ed.blur=500;"); r.hits_dream10.wobble = await js(smooth);
 r.hits_grains10 = await go('Hits.wav', 10.1, "ed.strStyle='grains'; ed.grain=120; ed.spray=20;"); r.hits_grains10.wobble = await js(smooth);
 r.texture_dream100 = await go('Texture.wav', 100, "ed.strStyle='dream'; ed.blur=800;");
 await win.webContents.capturePage().then(img=>fs.writeFileSync(path.join(out,'st.png'), img.toPNG()));
 console.log('RESULT', JSON.stringify(r, null, 1)); } catch(e){ console.log('ERR', e.message); }
 app.quit(); }); });
require('../src/main.js');
