const { app } = require('electron'); const fs=require('fs'), path=require('path');
const [lib,out]=process.argv.slice(-2); app.setPath('userData', path.join(out,'ud')); fs.mkdirSync(app.getPath('userData'),{recursive:true});
fs.writeFileSync(path.join(app.getPath('userData'),'library.json'), JSON.stringify({folders:[lib],favorites:[],session:{}}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.on('browser-window-created',(e,win)=>{ win.setSize(1440,900); win.webContents.on('console-message',(ev)=>{const m=String(ev.message||ev); if(/rror|Uncaught/i.test(m)) console.log('[r]',m.slice(0,300));});
 win.webContents.on('did-finish-load', async()=>{ const js=s=>win.webContents.executeJavaScript(s);
 try { for(let i=0;i<100 && !(await js('files.length>=1 && !scanState.size'));i++) await wait(200);
 const r = {};
 await js(`quickOpen('/tmp/vout/Long Clip.mp4')`);
 await wait(500);
 await js(`ed.selA = 30; ed.selB = 35; changed(false); 0`);      // selected while loading
 for (let i=0;i<160 && !(await js('!!videoDoc'));i++) await wait(250); console.log('decoded', await js('!!videoDoc'));
 await wait(800);
 r.plain = await js(`dragPath()`);
 await js(`ed.gain = 6; changed(false); 0`); for (let i=0;i<60 && !(await js('!!ed.out && !ed.rendering'));i++) await wait(250); await wait(800);
 r.fixed = await js(`dragPath()`);
 console.log('RESULT', JSON.stringify(r, null, 1)); } catch(e){ console.log('ERR', e.message); }
 app.quit(); }); });
require('../src/main.js');
