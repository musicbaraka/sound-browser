module.exports=async(js,shot,wait)=>{ const r={};
 await js(`$('#autoplay').checked=false; window.M=(o)=>{const L=o[0],R=o[1]||o[0],n=L.length;let ab=0,aa=0,bb=0,mm=0,pk=0;for(let i=0;i<n;i++){ab+=L[i]*R[i];aa+=L[i]**2;bb+=R[i]**2;mm+=((L[i]+R[i])/2)**2;pk=Math.max(pk,Math.abs(L[i]),Math.abs(R[i]));}return {ch:o.length,corr:+(ab/Math.sqrt(aa*bb)).toFixed(2),lvl:+(10*Math.log10((aa+bb)/2/n)).toFixed(1),monoSum:+(10*Math.log10(mm/n)).toFixed(1),pk:+pk.toFixed(2)}};0`);
 const done=async()=>{for(let i=0;i<200;i++){await wait(60);if(await js(`!!ed.outBuf&&!ed.rendering&&!!ed.path`))return;}};
 for(const [n,re] of [['monoVoice','Voice Hey'],['stereoRain','Rain'],['pad','Pad Glass']]){ await js(`select(view.findIndex(r=>r.name.includes('${re}')),false)`); for(let i=0;i<60&&!(await js('!!ed.buf'));i++)await wait(100);
  r[n]={src:await js(`M([0,1].filter(c=>c<ed.buf.numberOfChannels).map(c=>ed.buf.getChannelData(c)))`)};
  for(const w of [0,50,150,200]){ await js(`ed.path=null;ed.outBuf=null;setWidth(${w});0`); await wait(250); await done(); r[n][w]=await js(`({...M(ed.out),name:ed.name.match(/\\[(.*)\\]/)[1]})`);} 
  await js(`setWidth(100)`); await wait(400); r[n].back=await js(`isEdited()||!!ed.outBuf`); }
 // lows stay centred: side level under 120 Hz at surround
 await js(`select(view.findIndex(r=>r.name.includes('Kick')),false)`); await wait(900); await js(`ed.path=null;ed.outBuf=null;setWidth(200);0`); await wait(250); await done(); r.kick=await js(`M(ed.out)`);
 // saved mono file is really one channel
 await js(`setWidth(0)`); await wait(300); await done(); const p=await js('ed.path'); const b=require('fs').readFileSync(p); r.monoFile={channels:b.readUInt16LE(22),bits:b.readUInt16LE(34),path:require('path').basename(p)};
 // MIDI render, mono and surround
 await js(`select(view.findIndex(r=>/Prog/.test(r.name)),false)`); await wait(2000);
 for(const w of [0,100,200]) { await js(`setWidth(${w})`); r['midi'+w]=await js(`renderMidiAudio(current).then(a=>M([a.getChannelData(0),a.getChannelData(1)]))`); }
 console.log('RESULT',JSON.stringify(r).replace(/"(\w+)":\{/g,'\n"$1":{')); };
