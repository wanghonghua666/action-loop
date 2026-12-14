import test from 'node:test';import assert from 'node:assert/strict';
import {planProfile,validatePlan,applyPlan,undoPlan,planStamp} from './planning-core.mjs';import {handle} from './worker.mjs';
const p={title:'TOEIC 650',current:'560点、聞き取りが苦手',success:'模試で650点',deadline:'2027-03-31',dailyMinutes:20,weekdays:[1,3,5],time:'20:00'};
const r={summary:'今週は診断と聞き取りを中心にします。',phases:[{title:'基礎を確認',criterion:'弱点を3つ説明できる',targetDate:'2026-12-31'},{title:'模試で確認',criterion:'650点を目指す',targetDate:'2027-03-31'}],tasks:[{title:'聞き取りの診断',date:'2026-12-14',minutes:20,phase:0,evidence:'短い音声を聞いて、聞き取れない語を記録する'}]};
const base=()=>({goals:[{...p,id:'g'}],tasks:[{id:'done',goalId:'g',date:'2026-12-13',minutes:10,done:true,managedBy:'planner'}, {id:'replace',goalId:'g',date:'2026-12-14',minutes:10,done:false,managedBy:'planner'}, {id:'manual',goalId:'g',date:'2026-12-15',minutes:10,done:false},{id:'later',goalId:'g',date:'2026-12-25',minutes:10,done:false,managedBy:'planner'},{id:'past',goalId:'g',date:'2026-12-10',minutes:10,done:false,managedBy:'planner'}],videos:[],events:[]});
test('rejects invalid dates, no weekdays, daily overflow and dates outside seven days',()=>{
 assert.throws(()=>planProfile({...p,deadline:'2027-02-30'},'2026-12-13'));assert.throws(()=>planProfile({...p,weekdays:[]},'2026-12-13'));
 assert.throws(()=>validatePlan({...r,tasks:[{...r.tasks[0],minutes:21}]},p,'2026-12-13'));
 assert.throws(()=>validatePlan({...r,tasks:[{...r.tasks[0],date:'2026-12-21'}]},p,'2026-12-13'));
 assert.throws(()=>validatePlan({...r,tasks:[{...r.tasks[0],date:'2026-12-15'}]},p,'2026-12-13'));
});
test('time conflicts across plans rejected; superseded unfinished planner task allowed',()=>{
 const t={goalId:'other',date:'2026-12-14',minutes:20,time:'20:10'};assert.throws(()=>validatePlan(r,p,'2026-12-13',[t],'g'));
 assert.equal(validatePlan(r,p,'2026-12-13',[{...t,goalId:'g',done:false,managedBy:'planner'}],'g').tasks[0].time,'20:00');
});
test('proposal does not mutate records; applying replaces only eligible tasks and undo restores',()=>{
 const s=base(),saved=structuredClone(s),proposal=validatePlan(r,p,'2026-12-13',s.tasks,'g');assert.deepEqual(s,saved);
 const next=applyPlan(s,proposal,p,'g',planStamp(s,'g'),'今週は少なめに');assert.deepEqual(s,saved);
 for(const id of ['done','manual','later','past'])assert.ok(next.tasks.some(t=>t.id===id));assert.ok(!next.tasks.some(t=>t.id==='replace'));
 const restored=undoPlan(JSON.parse(JSON.stringify(next)),'g');assert.deepEqual(restored.goals,s.goals);assert.deepEqual(restored.tasks.sort((a,b)=>a.id.localeCompare(b.id)),s.tasks.sort((a,b)=>a.id.localeCompare(b.id)));
});
test('stale proposal and undo after new completion cannot overwrite progress',()=>{
 const s=base(),stamp=planStamp(s,'g'),proposal=validatePlan(r,p,'2026-12-13',s.tasks,'g');s.tasks[1].feedback={note:'new feedback'};assert.throws(()=>applyPlan(s,proposal,p,'g',stamp));
 const next=applyPlan(s,proposal,p,'g',planStamp(s,'g'));next.tasks.at(-1).done=true;assert.throws(()=>undoPlan(next,'g'));
});
const req=body=>new Request('https://app.test/api/planner',{method:'POST',headers:{origin:'https://app.test','Content-Type':'application/json'},body:JSON.stringify(body)});
test('planner forwards profile, completion, feedback and prior phases to Gemini',async t=>{
 t.mock.method(globalThis,'fetch',async(url,opts)=>{const payload=JSON.parse(opts.body).contents[0].parts[0].text;for(const str of ['560点','650点','難しかった','基礎を確認'])assert.ok(payload.includes(str));return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(r)}]}}]})});
 const response=await handle(req({action:'generate',start:'2026-12-13',profile:p,existing:[{title:'小テスト',done:true,feedback:{note:'難しかった'}}],previous:{phases:r.phases},feedback:'難しかった'}),{GEMINI_API_KEY:'fake'});assert.equal(response.status,200);assert.equal((await response.json()).tasks[0].time,'20:00');
});
test('invalid constraints are rejected before model; origin and missing key enforced',async t=>{
 t.mock.method(globalThis,'fetch',()=>assert.fail('model must not run'));const body={action:'generate',start:'2026-12-13',profile:{...p,dailyMinutes:0},existing:[],feedback:''};
 assert.equal((await handle(req(body),{GEMINI_API_KEY:'fake'})).status,400);assert.equal((await handle(req(body),{})).status,503);
 const bad=req(body);bad.headers.set('origin','https://evil.test');assert.equal((await handle(bad,{GEMINI_API_KEY:'fake'})).status,403);
});
test('retained completed and manual work count towards daily budget',()=>{
 assert.throws(()=>validatePlan(r,p,'2026-12-13',[{goalId:'g',date:'2026-12-14',minutes:10,done:true}],'g'));
 assert.throws(()=>validatePlan(r,p,'2026-12-13',[{goalId:'g',date:'2026-12-14',minutes:10,done:false}],'g'));
});
test('single action classification remains available and preserves explicit conditions',async t=>{
 t.mock.method(globalThis,'fetch',async()=>Response.json({candidates:[{content:{parts:[{text:JSON.stringify({...p,mode:'once'})}]}}]}));
 const response=await handle(req({action:'profile',start:'2026-12-13',intent:'今夜料理する'}),{GEMINI_API_KEY:'fake'});assert.equal(response.status,200);assert.equal((await response.json()).mode,'once');
});
