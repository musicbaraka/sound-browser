module.exports=async(js,shot,wait)=>{ const r={};
 await js(`$('#autoplay').checked=false; select(view.findIndex(r=>/Crowd/.test(r.name)),false)`); await wait(1500);
 // reverb on, then straight back to 0 while it is being worked out
 await js(`ed.fxRev=60; renderEdit(false); ed.fxRev=0; renderEdit(false); 0`); await wait(2500);
 r.reverbAfterZero=await js(`({fxRev:ed.fxRev, edited:isEdited(), stillHasEdit:!!ed.outBuf, name:ed.outBuf?ed.name:''})`);
 // slow jobs pile up: drag the stretch slider through 6 values
 await js(`ed.strStyle='dream';ed.blur=800;0`); let t=Date.now();
 await js(`(async()=>{for(const f of [20,22,24,26,28,30]){ed.stretch=f;renderEdit(false);await new Promise(r=>setTimeout(r,60));}})()`);
 for(let i=0;i<300&&!(await js(`!!ed.outBuf&&!ed.rendering&&Math.abs(ed.outBuf.duration-450)<1`));i++)await wait(100); r.sixSteps=Date.now()-t;
 await js(`ed.stretch=1;ed.out=ed.outBuf=null;renderEdit(false)`); await wait(300);
 t=Date.now(); await js(`ed.stretch=30;renderEdit(false);0`); for(let i=0;i<300&&!(await js(`!!ed.outBuf&&!ed.rendering`));i++)await wait(100); r.oneStep=Date.now()-t;
 // UI freeze: longest gap between timer ticks while a volume + maximize edit of 450 s is made
 await js(`window.__g=0;window.__l=performance.now();window.__iv=setInterval(()=>{const n=performance.now();__g=Math.max(__g,n-__l);__l=n;},10);ed.maxDb=6;renderEdit(false);0`); await wait(600); for(let i=0;i<300&&(await js(`ed.rendering||!ed.path`));i++)await wait(100); r.freezeMs=Math.round(await js('__g'));
 console.log('RESULT',JSON.stringify(r)); };
