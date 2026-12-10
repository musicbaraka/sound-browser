const { app } = require('electron'); const fs=require('fs'), path=require('path');
const [lib,out]=process.argv.slice(-2); app.setPath('userData', path.join(out,'ud')); fs.mkdirSync(app.getPath('userData'),{recursive:true});
fs.writeFileSync(path.join(app.getPath('userData'),'library.json'), JSON.stringify({folders:[lib],favorites:[],session:{}}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.on('browser-window-created',(e,win)=>{ win.setSize(1440,900); win.webContents.on('console-message',(ev)=>{const m=String(ev.message||ev); if(/rror|Uncaught/i.test(m)) console.log('[r]',m.slice(0,300));});
 win.webContents.on('did-finish-load', async()=>{ const js=s=>win.webContents.executeJavaScript(s);
 try { for(let i=0;i<100 && !(await js('files.length>=3 && !scanState.size'));i++) await wait(200);
 const r = {};
 await js(`select(view.findIndex(r=>r.name==='Texture.wav'), false)`); for(let i=0;i<40 && !(await js('!!ed.buf'));i++) await wait(100);
 await js(`ed.strStyle='dream'; ed.blur=800; setStretch(100); 0`);
 const samples=[]; for (let i=0;i<40;i++) { await wait(400); const s = await js(`({cls: $('#busy').className, w: $('#busy i').style.width, clip: $('#clip-name').textContent})`); samples.push(s.cls+' '+s.w+' '+s.clip); if (!s.cls && i>2) break; if (i===8) await win.webContents.capturePage().then(img=>fs.writeFileSync(path.join(out,'busy.png'), img.toPNG())); }
 r.stretchBar = samples.filter((v,i,a)=>a.indexOf(v)===i).slice(0,12);
 await js(`resetEdit(false); select(view.findIndex(r=>r.name==='Roomy.wav'), false)`); for(let i=0;i<40 && !(await js('!!ed.buf && current.name==="Roomy.wav"'));i++) await wait(100);
 await js(`$('#cleanSel').value='room'; $('#cleanSel').dispatchEvent(new Event('change')); 0`);
 for(let i=0;i<60 && (await js('!ed.outBuf || ed.rendering'));i++) await wait(200);
 r.deverb = await js(`({name: ed.name || $('#clip-name').textContent, note: $('#clip-sub').textContent, nr: ed.nr, bar: $('#busy').className})`);
 console.log('RESULT', JSON.stringify(r, null, 1)); } catch(e){ console.log('ERR', e.message); }
 app.quit(); }); });
require('../src/main.js');
