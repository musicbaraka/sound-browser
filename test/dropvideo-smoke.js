const { app } = require('electron'); const fs=require('fs'), path=require('path');
const [lib,out]=process.argv.slice(-2); app.setPath('userData', path.join(out,'ud')); fs.mkdirSync(app.getPath('userData'),{recursive:true});
fs.writeFileSync(path.join(app.getPath('userData'),'library.json'), JSON.stringify({folders:[lib],favorites:[],session:{}}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.on('browser-window-created',(e,win)=>{ win.setSize(1440,900); win.webContents.on('console-message',(ev)=>{const m=String(ev.message||ev); if(/rror|Uncaught/i.test(m)) console.log('[r]',m.slice(0,300));});
 win.webContents.on('did-finish-load', async()=>{ const js=s=>win.webContents.executeJavaScript(s);
 try { for(let i=0;i<100 && !(await js('files.length>=1 && !scanState.size'));i++) await wait(200);
 const st = () => js(`({name: $('#np-name').textContent, src: decodeURIComponent(player.src).slice(-24), paused: player.paused, t: +(player.currentTime||0).toFixed(2), video: document.body.classList.contains('videomode'), vt: +($('#vprev').currentTime||0).toFixed(2), doc: !!videoDoc, status: ($('#status')||{}).textContent.slice(0,90)})`);
 const r = {};
 await js(`$('#autoplay').checked = true; select(0, true)`); await wait(800); r.first = await st();
 await js(`quickOpen('/tmp/vout/Long Clip.mp4')`); await wait(700); r.right_after_drop = await st();
 await wait(1500); r.after2s = await st();
 for (let i=0;i<120 && !(await js('!!videoDoc'));i++) await wait(250);
 await wait(500); r.decoded = await st();
 console.log('RESULT', JSON.stringify(r, null, 1)); } catch(e){ console.log('ERR', e.message); }
 app.quit(); }); });
require('../src/main.js');
