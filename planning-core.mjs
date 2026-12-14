export function planDate(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!isNaN(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value}
export function planDay(date,n){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export function planProfile(raw,start){
 if(!raw||!planDate(start))throw Error('開始日を確認してください。');
 const str=(key,max,required=false)=>{const v=raw[key];if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('目標と条件を確認してください。');return v.trim()};
 const p={title:str('title',120,true),current:str('current',400),success:str('success',400,true),deadline:str('deadline',10),dailyMinutes:raw.dailyMinutes,weekdays:raw.weekdays,time:raw.time||''};
 if(p.deadline&&(!planDate(p.deadline)||p.deadline<start))throw Error('目標日は開始日以降にしてください。');
 if(!Number.isInteger(p.dailyMinutes)||p.dailyMinutes<5||p.dailyMinutes>240)throw Error('1日の時間は5〜240分で指定してください。');
 if(!Array.isArray(p.weekdays)||!p.weekdays.length||p.weekdays.some(n=>!Number.isInteger(n)||n<0||n>6))throw Error('取り組む曜日を選んでください。');
 p.weekdays=[...new Set(p.weekdays)].sort();
 if(typeof p.time!=='string'||(p.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time)))throw Error('開始時間を確認してください。');
 return p;
}
export function replaceablePlanTask(t,goalId,start,end){return t.goalId===goalId&&t.managedBy==='planner'&&!t.done&&t.date>=start&&t.date<=end}
export function validatePlan(raw,p,start,existing=[],goalId=''){
 const end=planDay(start,6),short=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('提案の形式を確認できません。もう一度お試しください。');return v.trim()};
 if(!raw||!Array.isArray(raw.phases)||raw.phases.length<1||raw.phases.length>6||!Array.isArray(raw.tasks)||raw.tasks.length>21)throw Error('提案の形式を確認できません。');
 let previous=start;
 const phases=raw.phases.map(s=>{if(!planDate(s.targetDate)||s.targetDate<previous||(p.deadline&&s.targetDate>p.deadline))throw Error('段階の日程が条件に合いません。条件を調整して再試行してください。');previous=s.targetDate;return {title:short(s.title,120),criterion:short(s.criterion,400),targetDate:s.targetDate}});
 const totals={},seen=new Set(),clocks={};
 for(const t of existing){if(goalId&&t.goalId===goalId&&t.date>=start&&t.date<=end&&!replaceablePlanTask(t,goalId,start,end))totals[t.date]=(totals[t.date]||0)+(Number(t.minutes)||0)}
 const tasks=raw.tasks.map(t=>{
  if(!planDate(t.date)||t.date<start||t.date>end||(p.deadline&&t.date>p.deadline)||!p.weekdays.includes(new Date(t.date+'T12:00:00Z').getUTCDay()))throw Error('提案の日付が条件に合いません。再試行してください。');
  if(!Number.isInteger(t.minutes)||t.minutes<1||!Number.isInteger(t.phase)||t.phase<0||t.phase>=phases.length||t.date>phases[t.phase].targetDate)throw Error('提案の時間・段階を確認できません。');
  totals[t.date]=(totals[t.date]||0)+t.minutes;if(totals[t.date]>p.dailyMinutes)throw Error('1日の時間を超える提案です。再試行してください。');
  const title=short(t.title,160),key=t.date+'|'+title;if(seen.has(key))throw Error('重複した提案です。再試行してください。');seen.add(key);
  let time='';if(p.time){const clock=clocks[t.date]??(+p.time.slice(0,2)*60 + +p.time.slice(3));if(clock+t.minutes>1440)throw Error('日付をまたぐ予定です。開始時間を変更してください。');time=String(Math.floor(clock/60)).padStart(2,'0')+':'+String(clock%60).padStart(2,'0');clocks[t.date]=clock+t.minutes;
   if(existing.some(x=>!replaceablePlanTask(x,goalId,start,end)&&x.date===t.date&&x.time&&clock<(+x.time.slice(0,2)*60 + +x.time.slice(3))+x.minutes&&(+x.time.slice(0,2)*60 + +x.time.slice(3))<clock+t.minutes))throw Error('既存の予定と重なります。開始時間を変更してください。');
  }
  return {title,date:t.date,minutes:t.minutes,phase:t.phase,evidence:short(t.evidence,600),time};
 });
 if(!tasks.length)throw Error('この7日間に予定を作れませんでした。曜日・開始日を見直してください。');
 return {summary:short(raw.summary,1000),phases,tasks,start,end};
}
export function planStamp(state,id){const g=state.goals.find(g=>g.id===id);return JSON.stringify({goal:g?{...g,planUndo:undefined}:null,tasks:state.tasks.filter(t=>t.goalId===id)})}
export function applyPlan(state,proposal,profile,goalId,stamp,feedback='',reference=null){
 if(goalId&&planStamp(state,goalId)!==stamp)throw Error('計画が変更されています。もう一度提案を作ってください。');
 const id=goalId||crypto.randomUUID(),old=state.goals.find(g=>g.id===id),beforeGoal=old?structuredClone(old):null;if(beforeGoal)delete beforeGoal.planUndo;
 const valid=validatePlan(proposal,profile,proposal.start,state.tasks,id);
 const removed=state.tasks.filter(t=>replaceablePlanTask(t,id,valid.start,valid.end));
 const added=valid.tasks.map(t=>({...t,id:crypto.randomUUID(),goalId:id,managedBy:'planner',done:false}));
 const goal={...(old||{}),...profile,id,color:old?.color||'#5856d6',phases:valid.phases,planSummary:valid.summary,plannedThrough:valid.end,lastReview:valid.start,reviews:[...(old?.reviews||[]),{at:new Date().toISOString(),feedback,summary:valid.summary}].slice(-12)};
 const next={...state,goals:state.goals.filter(g=>g.id!==id).concat(goal),tasks:state.tasks.filter(t=>!removed.includes(t)).concat(added)};
 if(reference)next.videos=[...state.videos,{...reference,id:crypto.randomUUID(),goalId:id,createdAt:new Date().toISOString()}];
 if(old){goal.planUndo={beforeGoal,removed,addedIds:added.map(t=>t.id),afterStamp:planStamp(next,id)};}
 return next;
}
export function undoPlan(state,id){
 const g=state.goals.find(g=>g.id===id),u=g?.planUndo;if(!u)throw Error('元に戻せる調整はありません。');
 if(planStamp(state,id)!==u.afterStamp)throw Error('調整後に記録が変わったため、元に戻せません。回顧から再調整できます。');
 return {...state,goals:state.goals.map(x=>x.id===id?u.beforeGoal:x),tasks:state.tasks.filter(t=>!u.addedIds.includes(t.id)).concat(u.removed)};
}
