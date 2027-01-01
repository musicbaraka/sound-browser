module.exports=async(js,shot,wait,win)=>{ const r=[];
 win.setMinimumSize(300,300);
 const m=async(n,w,h)=>{ win.setSize(w,h); await wait(700); await shot(n); r.push(n+' '+JSON.stringify(await js(`(()=>{const W=innerWidth,H=innerHeight,bad=[];for(const e of document.querySelectorAll('header *,#filters *,.trow *,#viz *,#edit *,#result *,#sidewrap>*,#midiPanel *')){if(!e.offsetParent||e.closest('select,datalist,#viewMenu,svg,video'))continue;const b=e.getBoundingClientRect();if(b.width&&b.height&&(b.right>W+1||b.bottom>H+1||b.left<-1))bad.push((e.id||e.className||e.tagName)+'@'+Math.round(b.right)+','+Math.round(b.bottom));}
  const cv=q=>{const c=$(q),d=devicePixelRatio;return Math.abs(c.width-c.clientWidth*d)<2&&Math.abs(c.height-c.clientHeight*d)<2};
  const row=document.querySelector('#cols').scrollWidth,l=$('#list');return {W,H,list:[l.clientWidth,l.clientHeight],rowW:parseInt(getComputedStyle(document.documentElement).getPropertyValue('--row-w')),foot:$('footer').offsetHeight,wave:canvas.clientHeight,canv:[cv('#wave'),cv('#spec'),cv('#rwave')],bad:bad.slice(0,8),nbad:bad.length}})()`))); };
 await js(`$('#autoplay').checked=false;select(view.findIndex(r=>/Pad Glass/.test(r.name)),false)`); await wait(1200);
 await m('a_mid',1440,900); await m('b_max',1920,1160); await m('c_small',820,500); await m('d_narrow',900,900); await m('e_back',1440,900);
 await js(`stOpen=new Set(ST_KEYS);syncLayout()`); await m('f_open_mid',1440,900); await m('g_open_max',1920,1160); await m('h_open_small',1000,640); await m('i_back',1440,900);
 console.log('RESULT\n'+r.join('\n')); };
