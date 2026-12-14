function progressOrbit(tasks){const done=tasks.filter(t=>t.done).length,total=tasks.length,p=total?done/total:0;return `<div class="daily-progress" aria-label="${total}件中${done}件完了"><svg class="progress-orbit" viewBox="0 0 64 64" aria-hidden="true"><circle class="orbit-track" cx="32" cy="32" r="27"/><circle class="orbit-value" cx="32" cy="32" r="27" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100-p*100}"/></svg><span class="orbit-number"><b>${done}</b><small> / ${total}</small></span></div>`}
function clearCompletionMotion(){for(const a of clearCompletionMotion.animations||[])a.cancel();clearCompletionMotion.animations=[];clearTimeout(clearCompletionMotion.timer);document.querySelectorAll('.completion-layer,.completion-note').forEach(el=>el.remove())}
function rememberAnimation(a){(clearCompletionMotion.animations||=[]).push(a);return a}
function celebrateDay(reduced){
 const note=document.createElement('div');note.className='completion-note';note.setAttribute('role','status');note.innerHTML='<span class="completion-seal" aria-hidden="true">✓</span><strong>今日の予定、できました</strong><span>ひとつずつ、積み重ねました。</span>';document.body.append(note);
 if(!reduced){rememberAnimation(note.animate([{opacity:0,transform:'translate(-50%, 0)'},{opacity:1,transform:'translate(-50%, 0) scale(1)',offset:.18},{opacity:1,transform:'translate(-50%, 0) scale(1)',offset:.8},{opacity:0,transform:'translate(-50%, 0) scale(1)'}],{duration:2300,easing:'ease',fill:'forwards'}));
 const ring=$('.daily-progress');if(ring){const r=ring.getBoundingClientRect(),layer=document.createElement('div');layer.className='completion-layer';document.body.append(layer);const halo=document.createElement('i');halo.className='completion-halo';halo.style.left=r.left+r.width/2+'px';halo.style.top=r.top+r.height/2+'px';layer.append(halo);rememberAnimation(halo.animate([{transform:'translate(-50%,-50%) scale(.4)',opacity:.7},{transform:'translate(-50%,-50%) scale(2.3)',opacity:0}],{duration:1000,easing:'cubic-bezier(.16,1,.3,1)',fill:'forwards'}));for(let i=0;i<16;i++){const spark=document.createElement('i');spark.className='completion-spark';spark.style.left=r.left+r.width/2+'px';spark.style.top=r.top+r.height/2+'px';spark.style.background=['#5262df','#a29cf2','#76bdb9','#b8c4f8'][i%4];layer.append(spark);const angle=i*Math.PI*2/16,dist=45+(i%4)*12;rememberAnimation(spark.animate([{transform:'translate(-50%,-50%) scale(0)',opacity:0},{opacity:.9,offset:.15},{transform:`translate(${Math.cos(angle)*dist}px,${Math.sin(angle)*dist+25}px) rotate(${i*31}deg) scale(.4)`,opacity:0}],{duration:1000+i%3*100,easing:'cubic-bezier(.12,.6,.3,1)',fill:'forwards'}))}}}
 clearCompletionMotion.timer=setTimeout(()=>{note.remove();document.querySelectorAll('.completion-layer').forEach(el=>el.remove())},reduced?2000:2400);
}
function animateCompletion(id,decision,origin,color,done){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const button=[...document.querySelectorAll('[data-complete]')].find(el=>el.dataset.complete===id),ring=$('.daily-progress'),arc=ring?.querySelector('.orbit-value');
 if(!reduced&&button&&done){button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12 4 4 8-9"/></svg>';rememberAnimation(button.animate([{transform:'scale(.75)'},{transform:'scale(1.2)',offset:.55},{transform:'scale(1)'}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'}));const path=button.querySelector('path');rememberAnimation(path.animate([{strokeDashoffset:24},{strokeDashoffset:0}],{duration:320,delay:80,fill:'both'}))}
 const relevant=state.tasks.find(t=>t.id===id)?.date===dayKey()&&(page==='home'||page==='calendar'&&selectedDate===dayKey());
 if(reduced){if(decision.celebrate)celebrateDay(true);return}
 if(!relevant||!arc){if(decision.celebrate)celebrateDay(false);return}
 const from=100-100*decision.before/decision.total,to=100-100*decision.after/decision.total;
 const advance=()=>{
 const light=$('.silk');
 if(light&&done)rememberAnimation(light.animate([{opacity:1},{opacity:.55,offset:.24},{opacity:1}],{duration:850}));
 rememberAnimation(arc.animate([{strokeDashoffset:from},{strokeDashoffset:to}],{duration:740,easing:'cubic-bezier(.16,1,.3,1)',fill:'both'}));rememberAnimation(ring.animate([{transform:'scale(1)'},{transform:'scale(1.035)',offset:.4},{transform:'scale(1)'}],{duration:680}));if(decision.celebrate)clearCompletionMotion.timer=setTimeout(()=>celebrateDay(false),480)};
 if(done&&origin&&origin.top>=0&&origin.top<innerHeight){const target=ring.getBoundingClientRect(),layer=document.createElement('div'),dot=document.createElement('i');layer.className='completion-layer';dot.className='completion-dot';dot.style.background=color;layer.append(dot);document.body.append(layer);const x=origin.left+origin.width/2,y=origin.top+origin.height/2,tx=target.left+target.width/2,ty=target.top+target.height/2;dot.style.left=x+'px';dot.style.top=y+'px';arc.style.strokeDashoffset=from;const flight=rememberAnimation(dot.animate([{transform:'translate(-50%,-50%) scale(.5)',opacity:0},{transform:'translate(-50%,-50%) scale(1)',opacity:1,offset:.12},{transform:`translate(${(tx-x)*.4-35}px,${(ty-y)*.5}px) scale(1)`,opacity:1,offset:.55},{transform:`translate(${tx-x}px,${ty-y}px) scale(.25)`,opacity:0}],{duration:600,easing:'cubic-bezier(.3,.1,.4,1)',fill:'forwards'}));flight.finished.then(()=>{layer.remove();arc.style.strokeDashoffset='';if(ring.isConnected)advance()}).catch(()=>{});
 }else advance();
}

function countsOn(date){
 const list=state.tasks.filter(t=>t.date===date);
 return {total:list.length,done:list.filter(t=>t.done).length};
}
function dateMark(date){
 const {done,total}=countsOn(date);
 return total?`<i style="--ratio:${done/total*100}%"></i>`:'';
}
function planMeter(tasks){
 if(!tasks.length)return '';
 const pct=100*tasks.filter(t=>t.done).length/tasks.length;
 return `<span class="meter" aria-hidden="true"><i style="width:${pct}%"></i></span>`;
}
function silk(){
 if(silk.markup)return silk.markup;
 const strands=Array.from({length:46},(_,i)=>{
  const t=i/45;
  return `<path d="M-18 ${85+90*t} C65 ${-48+240*t} 110 ${230-138*t} 224 111 S378 ${10+245*t} 498 ${115-64*t}"/>`;
 }).join('');
 return silk.markup=`<svg class="silk" viewBox="0 0 480 220" preserveAspectRatio="none" aria-hidden="true">
 <defs><linearGradient id="thread"><stop stop-color="#00bcce"/><stop offset=".3" stop-color="#3672ff"/><stop offset=".72" stop-color="#6152ff"/><stop offset="1" stop-color="#bc67fa"/></linearGradient></defs>
 <g fill="none" stroke="url(#thread)" stroke-width=".8" opacity=".51">${strands}</g></svg>`;
}
function dayScene(tasks){
 const total=tasks.length,done=tasks.filter(t=>t.done).length;
 const now=dayKey(),first=shiftDay(now,-((new Date(now+'T12:00:00').getDay()+6)%7));
 const week=Array.from({length:7},(_,i)=>{
  const date=shiftDay(first,i),{total,done}=countsOn(date);
  return `<button data-date="${date}" ${date===now?'aria-current="date"':''} aria-label="${date}、${total?done+'件完了、全'+total+'件':'予定なし'}"><small>${'月火水木金土日'[i]}</small><span>${+date.slice(-2)}<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16" stroke="${total?'#d5dcf5':'transparent'}"/>${done?`<circle cx="18" cy="18" r="16" stroke="#5362ef" pathLength="100" stroke-dasharray="${100*done/total} 100"/>`:''}</svg></span></button>`;
 }).join('');
 const number=total?`<div class="tally"><strong style="font-size:${total>99?26:40}px">${done}<span> / ${total}</span></strong><small>${done===total?'すべて完了':'アクション完了'}</small></div>`:
 `<svg class="loop-symbol" viewBox="0 0 100 60" aria-hidden="true"><path d="M50 30 C34 4 7 4 7 30 S34 56 50 30 S93 4 93 30 S66 56 50 30" fill="none" stroke="url(#thread)" stroke-width="8" stroke-linecap="round"/></svg>`;
 return `<section class="scene">${silk()}<div class="daily-progress" role="img" aria-label="${total?total+'件中'+done+'件完了':'今日は予定がありません'}">
 <svg class="progress-orbit" viewBox="0 0 200 200" aria-hidden="true">
 <circle cx="100" cy="100" r="95" fill="white" fill-opacity=".92"/>
 <circle cx="100" cy="100" r="89" fill="none" stroke="url(#thread)" stroke-width="4" stroke-dasharray="1.4 5.59"/>
 ${total?`<circle class="orbit-track" cx="100" cy="100" r="78"/><circle class="orbit-value" cx="100" cy="100" r="78" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100-100*done/total}"/>`:''}</svg>${number}</div></section>
 <div class="week-strip">${week}</div>`;
}
