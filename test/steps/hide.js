// Hide and bring back sections, tools and columns; reset and undo; sizes survive maximize and restore, and a drag in between
module.exports=async(js,shot,wait,win)=>{ const r={}; const wc=win.webContents;
 const at=async s=>js(`(()=>{const e=document.querySelector(${JSON.stringify(s)});const b=e.getBoundingClientRect();return {x:Math.round(b.left+b.width/2),y:Math.round(b.top+b.height/2)}})()`);
 const click=async s=>{const p=await at(s);for(const t of ['mouseMove','mouseDown','mouseUp'])wc.sendInputEvent({type:t,...p,button:'left',clickCount:1});await wait(250);};
 const key=async c=>{wc.sendInputEvent({type:'keyDown',keyCode:c});wc.sendInputEvent({type:'keyUp',keyCode:c});await wait(200);};
 const st=()=>js(`({hidden:[...hidden],open:[...stOpen],waves:showWaves,side:$('#sidewrap').offsetWidth,wave:canvas.clientHeight,spec:$('#specbox').offsetWidth,cols:visibleCols().join(),fits:document.querySelector('#cols').offsetWidth<=$('#list').clientWidth+1,list:$('#list').clientHeight})`);
 await js(`$('#autoplay').checked=false;select(view.findIndex(r=>/Pad Glass/.test(r.name)),false)`); await wait(1000); r.start=await st();
 await click('#specbox>.hx'); r.noSpec=await st(); await shot('1_nospec'); await click('#toast button'); r.undo=(await st()).spec;
 await click('#viewBtn'); await shot('2_menu'); await click('#vwArrange'); await shot('3_arrange');
 for(const s of ['.cols [data-k=fmt]','.cols [data-k=size]','.ctl:has(>#mpCho)','#phase','#st-level','#genBtn','.dcl','#sclegend .hx','.ctl:has(>#reverse)']) await click(s);
 r.nothingRan=await js(`({edited:isEdited(),rev:ed.reverse,gen:$('#gen').classList.contains('show'),sort:sortKey})`);
 await click('.ctl:has(>#reverse)'); await shot('4_picked'); await click('.cols [data-k=size]'); r.sizeBack=await js(`!hidden.has('col-size')`); await click('.cols [data-k=size]'); await click('#arrDone'); r.picked=await st(); await js(`$('#st-tone').click()`); await wait(300); await shot('5_done');
 await key('4'); r.toast=await js(`$('#toast').innerText`);
 if(process.env.KEEP){ await wait(900); console.log('RESULT',JSON.stringify(r.picked)); return; }
 await click('#viewBtn'); await click('#vwReset'); await wait(300); r.reset=await st(); await shot('6_reset'); await click('#toast button'); await wait(300); r.undone=await st(); await js(`resetLook()`);
 // drag the wave taller and the folders wider in a maximized window, then restore and maximize again
 const drag=async(s,dx,dy)=>{const p=await at(s);wc.sendInputEvent({type:'mouseMove',...p});wc.sendInputEvent({type:'mouseDown',...p,button:'left',clickCount:1});for(let i=1;i<=5;i++){wc.sendInputEvent({type:'mouseMove',x:p.x+Math.round(dx*i/5),y:p.y+Math.round(dy*i/5),button:'left',modifiers:['leftButtonDown']});await wait(30);}wc.sendInputEvent({type:'mouseUp',x:p.x+dx,y:p.y+dy,button:'left',clickCount:1});await wait(300);};
 win.setSize(1900,1150); await wait(500); await drag('#sideGrip',80,0); await drag('#footGrip',0,-60); r.dragMax=await st(); win.setSize(1200,760); await wait(500); r.restored=await st(); win.setSize(1900,1150); await wait(500); r.maxAgain=await st();
 await drag('.cols [data-k=name] .cr',-200,0); r.colNarrow=await js(`({name:eff.cols.name,slack:lay.slack})`); win.setSize(1200,760); await wait(400); r.colSmall=(await st()).fits; win.setSize(1900,1150); await wait(400); r.colBack=await js(`eff.cols.name`);
 for(let i=0;i<12;i++){win.setSize(i%2?1900:900,i%2?1150:560);await wait(60);} await wait(500); r.after12=await st();
 console.log('RESULT\n'+Object.entries(r).map(([k,v])=>k+' '+JSON.stringify(v)).join('\n')); };
