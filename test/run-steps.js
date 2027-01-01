// Generic runner: STEPS=test/steps/width.js W=1607 H=980 electron test/run-steps.js LIB OUT
const { app } = require('electron'); const fs=require('fs'), path=require('path');
const [lib,out]=process.argv.slice(-2); app.setPath('userData', path.join(out,'ud')); fs.mkdirSync(app.getPath('userData'),{recursive:true});
if(!fs.existsSync(path.join(app.getPath('userData'),'library.json'))) fs.writeFileSync(path.join(app.getPath('userData'),'library.json'), JSON.stringify({folders:[lib],favorites:[],session:{}}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.on('browser-window-created',(e,win)=>{ win.setSize(+process.env.W||1607,+process.env.H||980); win.webContents.on('console-message',(ev)=>{const m=String(ev.message||ev); if(/rror|Uncaught/i.test(m)) console.log('[r]',m.slice(0,300));});
 win.webContents.once('did-finish-load', async()=>{ const js=s=>win.webContents.executeJavaScript(s);
 const shot=async n=>fs.writeFileSync(path.join(out,n+'.png'),(await win.webContents.capturePage()).toPNG());
 try { for(let i=0;i<150 && !(await js('files.length>=1 && !scanState.size'));i++) await wait(200); await wait(1500);
  await require(path.resolve(process.env.STEPS))(js,shot,wait,win); } catch(e){ console.log('ERR', e.stack||e.message); } app.quit(); }); });
require('../src/main.js');
