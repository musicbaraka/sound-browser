module.exports=async(js,shot,wait)=>{ const r={}; const st=()=>js(`({pl:!player.paused,t:+player.currentTime.toFixed(2),e:!!eSrc,pos:eSrc?+editPos().toFixed(2):null})`);
 await js(`select(view.findIndex(r=>/Crowd/.test(r.name)),false)`); await wait(1500); await js(`player.currentTime=2;player.play();0`); await wait(600); r.a=await st();
 await js(`setWidth(200)`); await wait(700); r.wide=await st(); await js(`setWidth(0)`); await wait(700); r.mono=await st(); await js(`setWidth(100)`); await wait(500); r.orig=await st();
 await js(`setSpeed(0.5)`); await wait(1500); r.half=await st(); await js(`setSpeed(1)`); await wait(500); r.back=await st(); console.log('RESULT',JSON.stringify(r)); };
