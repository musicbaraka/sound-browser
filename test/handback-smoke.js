const { app } = require('electron'); const fs=require('fs'), path=require('path');
const [lib,out]=process.argv.slice(-2); app.setPath('userData', path.join(out,'ud')); fs.mkdirSync(app.getPath('userData'),{recursive:true});
fs.writeFileSync(path.join(app.getPath('userData'),'library.json'), JSON.stringify({folders:[lib],favorites:[],session:{}}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.on('browser-window-created',(e,win)=>{ win.webContents.on('console-message',(ev)=>{const m=String(ev.message||ev); if(/rror|Uncaught/i.test(m)) console.log('[r]',m.slice(0,300));});
 win.webContents.on('did-finish-load', async()=>{ const js=s=>win.webContents.executeJavaScript(s);
 try { for(let i=0;i<100 && !(await js('files.length>=2 && !scanState.size'));i++) await wait(200);
 await js(`select(view.findIndex(r=>r.name==='Texture.wav'), false)`); for(let i=0;i<40 && !(await js('!!ed.buf'));i++) await wait(100);
 const st = () => js(`({place: ed.place, out: !!ed.out, outBuf: !!ed.outBuf, eSrc: !!eSrc, playerPaused: player.paused, t: +player.currentTime.toFixed(2), clip: $('#clip-name').textContent, live: [...document.querySelectorAll('.station.live')].map(e=>e.id).join(',')})`);
 const r = {};
 await js(`ac().resume(); player.loop=true; togglePlay(); 0`); await wait(700); r.playing = await st();
 const first = await js(`$('#placeSel').options[1].value`);
 await js(`$('#placeSel').value=${JSON.stringify(first)}; $('#placeSel').dispatchEvent(new Event('change')); 0`); await wait(2500); r.placed = await st();
 await js(`$('#placeSel').value=''; $('#placeSel').dispatchEvent(new Event('change')); 0`); await wait(2500); r.original = await st();
 await js(`setSpeed(0.5); 0`); await wait(2500); r.slow = await st(); await js(`setSpeed(1); 0`); await wait(1500); r.speedBack = await st();
 console.log('RESULT', JSON.stringify(r, null, 1)); } catch(e){ console.log('ERR', e.message); }
 app.quit(); }); });
require('../src/main.js');
