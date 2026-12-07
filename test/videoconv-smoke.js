const { app } = require('electron'); const fs=require('fs'), path=require('path');
const [lib,out]=process.argv.slice(-2); app.setPath('userData', path.join(out,'ud')); fs.mkdirSync(app.getPath('userData'),{recursive:true});
fs.writeFileSync(path.join(app.getPath('userData'),'library.json'), JSON.stringify({folders:[lib],favorites:[],session:{}}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.on('browser-window-created',(e,win)=>{ win.setSize(1440,900); win.webContents.on('console-message',(ev)=>{const m=String(ev.message||ev); if(/rror|Uncaught/i.test(m)) console.log('[r]',m.slice(0,300));});
 win.webContents.on('did-finish-load', async()=>{ const js=s=>win.webContents.executeJavaScript(s);
 try { for(let i=0;i<100 && !(await js('files.length>=1 && !scanState.size'));i++) await wait(200);
 const r = {};
 await js(`quickOpen('/tmp/vout/Long Clip.mp4')`); await wait(800);
 r.btn = await js(`getComputedStyle($('#convBtn')).pointerEvents + ' ' + getComputedStyle($('#convBtn')).opacity`);
 // convert right away, even before the wave is ready
 await js(`$('#convBtn').click(); 0`);
 for(let i=0;i<200 && !(await js('!!conv.ab'));i++) await wait(150);
 r.conv = await js(`({dur: +conv.ab.duration.toFixed(2), info: $('#conv-sinfo').textContent.slice(0,90), name: convName()})`);
 for (const fmt of ['wav','mp3']) {
   await js(`conv.fmt='${fmt}'; conv.saved=null; convRender(); $('#conv-go').click(); 0`);
   for(let i=0;i<200 && !(await js('!!conv.saved'));i++) await wait(150);
   r[fmt] = await js(`conv.saved`);
 }
 console.log('RESULT', JSON.stringify(r, null, 1)); } catch(e){ console.log('ERR', e.message); }
 app.quit(); }); });
require('../src/main.js');
