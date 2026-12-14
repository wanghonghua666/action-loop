// Navigation motion never delays state updates or blocks rapid input.
function motionAllowed(){return !matchMedia('(prefers-reduced-motion: reduce)').matches}
function softEnter(element,kind='page'){
 if(!element||!motionAllowed())return;
 element.getAnimations().forEach(a=>a.cancel());
 if(kind==='step'){
  element.animate([{opacity:.42},{opacity:1}],{duration:360,easing:'ease-out'});return
 }
 const sheet=kind==='sheet',bottomSheet=sheet&&matchMedia('(max-width:599px)').matches;
 const distance=bottomSheet?window.innerHeight-element.getBoundingClientRect().top+12:0;
 const frames=bottomSheet?[{transform:`translateY(${distance}px)`},{transform:'translateY(0)'}]:[{opacity:0},{opacity:1}];
 element.animate(frames,{duration:sheet?440:420,easing:sheet?'cubic-bezier(.22,1,.36,1)':'cubic-bezier(.25,.1,.25,1)'});
}
function animateView(){
 const key=[page,page==='calendar'?selectedDate:'',page==='calendar'?calendarMode:'',page==='detail'?selectedGoal:''].join(':');
 if(animateView.previous!==undefined&&animateView.previous!==key){
  if(page==='calendar'&&animateView.previous.startsWith('calendar:')){
   softEnter($('.agenda')||$('.empty-state'),'step');
   softEnter($('.calendar-grid button[aria-pressed=true]'),'step');
   softEnter($('.heading .daily-progress'),'step');
  }else softEnter($('#app'));
  if(motionAllowed()){
   const active=$('#nav .active');
   if(active&&animateView.tab!==active.dataset.go)softEnter(active,'step');
  }
 }
 if(animateView.previous!==key&&motionAllowed()){
  document.querySelectorAll('.meter i').forEach(el=>el.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:850,easing:'cubic-bezier(.2,.7,.25,1)'}));
  const arc=$('.scene .orbit-value');
  if(arc)arc.animate([{strokeDashoffset:100},{strokeDashoffset:arc.getAttribute('stroke-dashoffset')}],{duration:920,easing:'cubic-bezier(.2,.7,.25,1)'});
  const silk=$('.silk');
  if(silk)silk.animate([{opacity:0,transform:'scaleY(.32)'},{opacity:1,transform:'scaleY(1)'}],{duration:1100,easing:'cubic-bezier(.2,.7,.25,1)'});
 }
 animateView.tab=$('#nav .active')?.dataset.go;
 animateView.previous=key;
}
function closeModal(){
 const dialog=$('#modal');if(!dialog.open||dialog.dataset.closing)return;
 if(!motionAllowed()){dialog.close();return}
 dialog.dataset.closing='true';
 const computed=getComputedStyle(dialog),from={opacity:computed.opacity,transform:computed.transform};
 dialog.getAnimations().forEach(a=>a.cancel());
 const bottomSheet=matchMedia('(max-width:599px)').matches;
 const distance=window.innerHeight-dialog.getBoundingClientRect().top+12;
 const to=bottomSheet?{opacity:1,transform:`translateY(${distance}px)`}:{opacity:0,transform:'none'};
 const animation=dialog.animate([from,to],{duration:340,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});
 dialog.closeAnimation=animation;
 animation.finished.then(()=>{dialog.close();animation.cancel();delete dialog.dataset.closing;dialog.closeAnimation=null},()=>{});
}
function prepareModal(){
 const dialog=$('#modal');
 if(dialog.closeAnimation){dialog.closeAnimation.cancel();dialog.closeAnimation=null}
 delete dialog.dataset.closing;
}
document.addEventListener('toggle',event=>{
 const el=event.target;
 if(el instanceof HTMLDetailsElement&&el.open&&motionAllowed()){
  [...el.children].filter(child=>child.tagName!=='SUMMARY').forEach(child=>softEnter(child));
 }
},true);
