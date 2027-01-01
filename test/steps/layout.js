module.exports=async(js,shot,wait)=>{ await js(`select(view.findIndex(r=>/Pad Glass/.test(r.name)),true)`); await wait(3000); await shot('1_default');
 await js(`toggleStation('clean');toggleStation('tone');setWidth(150);ed.fxRev=30;changed(false)`); await wait(2500); await shot('2_tone');
 await js(`toggleStation('clean');toggleStation('time');toggleStation('level');ed.stretch=3;ed.maxDb=3;changed(false)`); await wait(3000); await shot('3_all');
 await js(`for(const k of ['clean','time','tone','level']) if(stOpen.has(k)) toggleStation(k); showPart('side',false); showPart('spec',false)`); await wait(800); await shot('4_calm');
 await js(`showPart('side',true); showPart('spec',true); toggleStation('tone'); $('#viewBtn').click(); select(view.findIndex(r=>/Prog/.test(r.name)),false)`); await wait(2000); await shot('5_midi');
 console.log('RESULT',await js(`JSON.stringify({w:innerWidth})`)); };
