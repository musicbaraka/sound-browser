const { app } = require('electron'); const fs=require('fs'), path=require('path');
const [lib,out]=process.argv.slice(-2); app.setPath('userData', path.join(out,'ud')); fs.mkdirSync(app.getPath('userData'),{recursive:true});
fs.writeFileSync(path.join(app.getPath('userData'),'library.json'), JSON.stringify({folders:[lib],favorites:[],session:{}}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.on('browser-window-created',(e,win)=>{ win.setSize(1440,900); win.webContents.on('console-message',(ev)=>{const m=String(ev.message||ev); if(/rror|Uncaught/i.test(m)) console.log('[r]',m.slice(0,300));});
 win.webContents.on('did-finish-load', async()=>{ const js=s=>win.webContents.executeJavaScript(s);
 try { for(let i=0;i<100 && !(await js('files.length>=1 && !scanState.size'));i++) await wait(200);
 const r = {};
 await js(`$('#autoplay').checked = true; select(0, true)`); await wait(800);
 await js(`quickOpen('/tmp/vout/Long Clip.mp4')`); await wait(900);
 // drag a selection with the mouse while the sound is still being read
 const box = await js(`(()=>{const b=canvas.getBoundingClientRect(); return {x:b.x,y:b.y,w:b.width,h:b.height}})()`);
 const X = f => Math.round(box.x + box.w * f), Y = Math.round(box.y + box.h/2);
 win.webContents.sendInputEvent({type:'mouseDown',x:X(0.3),y:Y,button:'left',clickCount:1}); await wait(60);
 win.webContents.sendInputEvent({type:'mouseMove',x:X(0.4),y:Y,button:'left',modifiers:['leftButtonDown']}); await wait(60);
 win.webContents.sendInputEvent({type:'mouseUp',x:X(0.4),y:Y,button:'left',clickCount:1}); await wait(300);
 r.duringLoad = await js(`({decoded: !!videoDoc, sel: [+ed.selA.toFixed(1), +ed.selB.toFixed(1)], vt: +$('#vprev').currentTime.toFixed(1), playing: !player.paused})`);
 await win.webContents.capturePage().then(img=>fs.writeFileSync(path.join(out,'loading.png'), img.toPNG()));
 for (let i=0;i<160 && !(await js('!!videoDoc'));i++) await wait(250);
 r.afterLoad = await js(`({sel: [+ed.selA.toFixed(1), +ed.selB.toFixed(1)], time: $('#np-time').textContent.slice(0,140)})`);
 await js(`ed.selA = 10; ed.selB = 20; ed.gain = 12; syncControls(); changed(true); 0`);
 for (let i=0;i<80 && !(await js('!!ed.out && !ed.rendering'));i++) await wait(250);
 r.render = await js(`(()=>{ const o=ed.out[0], s=ed.buf.getChannelData(0), sr=ed.buf.sampleRate; const rms=(x,a,b)=>{let e=0; for(let i=Math.floor(a*sr);i<Math.floor(b*sr);i++) e+=x[i]*x[i]; return Math.sqrt(e/((b-a)*sr));};
   return {sameLength: o.length===s.length, before_dB: +(20*Math.log10(rms(o,5,9)/rms(s,5,9))).toFixed(2), inside_dB: +(20*Math.log10(rms(o,12,18)/rms(s,12,18))).toFixed(2), after_dB: +(20*Math.log10(rms(o,25,40)/rms(s,25,40))).toFixed(2), name: ed.name}; })()`);
 await js(`saveVideo(); 0`);
 for (let i=0;i<200;i++) { const f = fs.readdirSync('/tmp/vout').find(n=>/\[fixed\]/.test(n) && !/\.part$/.test(n)); if (f) { r.saved = f; break; } await wait(300); }
 await wait(1000);
 console.log('RESULT', JSON.stringify(r, null, 1)); } catch(e){ console.log('ERR', e.message); }
 app.quit(); }); });
require('../src/main.js');
