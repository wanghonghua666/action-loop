async function planningCall(body){const r=await fetch('/api/planner',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(125000)});const data=await r.json();if(!r.ok)throw Error(data.error||'提案を作れませんでした。');return data}
async function beginPlanning(intent){
 if(busy)return;busy=true;const status=$('#intentStatus');if(status)status.textContent='希望を整理しています…';$('#modal').querySelectorAll('button,input,textarea,select').forEach(el=>el.disabled=true);
 try{const profile=await planningCall({action:'profile',start:dayKey(),intent,observation:draft?.observation});busy=false;planningForm({profile,intent,sourceDraft:draft,mode:profile.mode})}
 catch(e){if(status)status.textContent=e.message;else toast(e.message)}finally{busy=false;$('#modal').querySelectorAll('button,input,textarea,select').forEach(el=>el.disabled=false);if($('#planMode'))$('#planMode').onchange()}
}
function goalContext(g){return {id:g.id,title:g.title,current:g.current||'',success:g.success||g.title,deadline:g.deadline||'',dailyMinutes:g.dailyMinutes||20,weekdays:g.weekdays||[1,3,5],time:g.time||''}}
function planningForm(ctx){
 const p=ctx.profile,existing=!!ctx.goalId;ctx.start=ctx.start||dayKey();
 modal(`<h2>${existing?'振り返りと調整':'目標を確認'}</h2><form id="planningForm">${!existing?`<label>取り組み方<select id="planMode" class="field"><option value="long" ${ctx.mode!=='once'?'selected':''}>続ける目標</option><option value="once" ${ctx.mode==='once'?'selected':''}>今回だけ</option></select></label><label>追加先<select id="planningGoal" class="field"><option value="">新しいプラン</option>${state.goals.map(g=>`<option value="${esc(g.id)}">${esc(g.title)}</option>`).join('')}</select></label>`:''}<div id="longFields"><label>目標<input id="pTitle" class="field" maxlength="120" required value="${esc(p.title)}"></label><label>今の状態<input id="pCurrent" class="field" maxlength="400" placeholder="例：560点。聞き取りが苦手" value="${esc(p.current||'')}"></label><label>達成の目安<input id="pSuccess" class="field" maxlength="400" required value="${esc(p.success||p.title)}"></label><div class="form-pair"><label>開始日<input id="pStart" class="field" type="date" required min="${dayKey()}" value="${ctx.start}"></label><label>目標日（任意）<input id="pDeadline" class="field" type="date" value="${esc(p.deadline||'')}"></label></div><details class="quiet-details" ${existing?'':'open'}><summary>取り組める時間</summary><label>1日あたり（分）<input id="pMinutes" class="field" type="number" min="5" max="240" required value="${p.dailyMinutes||20}"></label><fieldset class="planning-days"><legend>曜日</legend>${['日','月','火','水','木','金','土'].map((d,i)=>`<label><input type="checkbox" name="pDay" value="${i}" ${(p.weekdays||[1,3,5]).includes(i)?'checked':''}>${d}</label>`).join('')}</fieldset><label>開始時間（任意）<input id="pTime" class="field" type="time" value="${esc(p.time||'')}"></label></details>${existing?'<label>最近の様子・変えたいこと（任意）<textarea id="pFeedback" class="field" rows="3" maxlength="1500" placeholder="時間が足りなかった。小テストは60点だった。"></textarea></label>':''}<p class="muted">全体の道筋と、次の7日間を提案します。時間・曜日は変更できます。</p></div><p id="intentStatus" role="status"></p><p id="planningStatus" role="status" class="muted"></p><button class="primary">${existing?'調整案を見る':'提案を見る'}</button></form>`,true);
 if($('#pFeedback'))$('#pFeedback').value=ctx.feedback||'';
 if($('#planMode'))$('#planMode').onchange=()=>{const once=$('#planMode').value==='once';$('#longFields').hidden=once;$('#longFields').querySelectorAll('input').forEach(e=>e.disabled=once);$('#planningGoal').disabled=once};
 if($('#planningGoal'))$('#planningGoal').onchange=()=>{const g=state.goals.find(g=>g.id===$('#planningGoal').value);if(g)planningForm({...ctx,goalId:g.id,profile:goalContext(g),mode:'long'})};
 if($('#planMode'))$('#planMode').onchange();
 $('#planningForm').onsubmit=async e=>{e.preventDefault();if(busy)return;
  if($('#planMode')?.value==='once'){draft=ctx.sourceDraft;draft.planningApproved=true;return requestIntent(ctx.intent,'plan')}
  try{ctx.start=$('#pStart').value;if(ctx.start<dayKey())throw Error('開始日は今日以降にしてください。');ctx.profile=planProfile({title:$('#pTitle').value,current:$('#pCurrent').value,success:$('#pSuccess').value,deadline:$('#pDeadline').value,dailyMinutes:+$('#pMinutes').value,weekdays:[...document.querySelectorAll('[name=pDay]:checked')].map(x=>+x.value),time:$('#pTime').value},ctx.start);ctx.feedback=$('#pFeedback')?.value.trim()??ctx.feedback??'';await generateRoadmap(ctx)}catch(err){$('#planningStatus').textContent=err.message}
 };
}
async function generateRoadmap(ctx){
 busy=true;$('#planningStatus').textContent='現状と記録に合わせて考えています…';$('#planningForm').querySelectorAll('button,input,textarea,select').forEach(el=>el.disabled=true);
 try{
  ctx.stamp=ctx.goalId?planStamp(state,ctx.goalId):null;
  const goal=state.goals.find(g=>g.id===ctx.goalId),end=planDay(ctx.start,6);
  const own=state.tasks.filter(t=>ctx.goalId&&t.goalId===ctx.goalId);
  const windowTasks=own.filter(t=>t.date>=ctx.start&&t.date<=end);
  const recent=own.filter(t=>!windowTasks.includes(t)&&t.date<ctx.start).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,40);
  const relevant=[...windowTasks,...recent].map(({title,date,time,minutes,done,feedback,managedBy,goalId})=>({title,date,time,minutes,done,feedback,managedBy,goalId}));
  for(const t of state.tasks)if((!ctx.goalId||t.goalId!==ctx.goalId)&&t.time&&t.date>=ctx.start&&t.date<=end)relevant.push({date:t.date,time:t.time,minutes:t.minutes});
  if(relevant.length>1000)throw Error('記録が多すぎます。対象期間を見直してください。');
  ctx.proposal=await planningCall({action:'generate',profile:ctx.profile,start:ctx.start,goalId:ctx.goalId||'',feedback:ctx.feedback||'',existing:relevant,previous:goal?{phases:goal.phases||[],reviews:goal.reviews||[]}:null,reference:ctx.sourceDraft?{observation:ctx.sourceDraft.observation,note:ctx.sourceDraft.note,intent:ctx.intent}:state.videos.filter(v=>v.goalId===ctx.goalId).slice(-3).map(v=>({summary:v.summary,note:v.note}))});
  busy=false;roadmapPreview(ctx);
 }catch(e){$('#planningStatus').textContent=e.name==='TimeoutError'?'時間がかかっています。もう一度お試しください。':e.message}
 finally{busy=false;$('#modal').querySelectorAll('button,input,textarea,select').forEach(el=>el.disabled=false);if($('#planMode'))$('#planMode').onchange()}
}
function phaseHtml(phases){return `<div class="roadmap">${phases.map(p=>`<details><summary>${esc(p.title)}<small>${esc(p.targetDate)} 目安</small></summary><p>${esc(p.criterion)}</p></details>`).join('')}</div>`}
function roadmapPreview(ctx){
 const r=ctx.proposal,removed=state.tasks.filter(t=>replaceablePlanTask(t,ctx.goalId,r.start,r.end));
 modal(`<div class="flow-step">確認してから予定に追加</div><h2>${esc(ctx.profile.title)}</h2><p>${esc(r.summary)}</p>${phaseHtml(r.phases)}<h3>${r.start} 〜 ${r.end}</h3><div class="planned-actions">${r.tasks.map(t=>`<div><small>${esc(t.date)}${t.time?' · '+esc(t.time):''} · ${t.minutes}分</small><strong>${esc(t.title)}</strong><details><summary>やり方</summary><p>${esc(t.evidence)}</p></details></div>`).join('')}</div><p class="muted">${ctx.goalId?`この期間のAI予定（未完了 ${removed.length}件）を、上の${r.tasks.length}件に更新します。目標条件と段階も更新します。完了済み・手動の予定・期間外の予定は残ります。`:'上の予定をカレンダーに追加します。達成時期は目安です。'}</p><p id="applyStatus" role="status"></p><button id="applyRoadmap" class="primary">${ctx.goalId?'この調整を適用':'この計画で始める'}</button><button id="backPlanning" class="text-action">条件を調整</button><button id="keepPlan" class="text-action">${ctx.goalId?'元の計画を保つ':'今は追加しない'}</button>`,true);
 $('#backPlanning').onclick=()=>planningForm(ctx);$('#keepPlan').onclick=()=>closeModal();
 $('#applyRoadmap').onclick=()=>{if(ctx.applied)return;try{if(ctx.start<dayKey())throw Error('日付が変わりました。開始日を確認してください。');const reference=ctx.sourceDraft?{title:ctx.sourceDraft.observation.title,summary:ctx.sourceDraft.observation.summary,source:ctx.sourceDraft.source||'',note:ctx.sourceDraft.note||'',observation:ctx.sourceDraft.observation}:null;const next=applyPlan(state,r,ctx.profile,ctx.goalId,ctx.stamp,ctx.feedback,reference);if(commit(()=>state=next)){ctx.applied=true;selectedGoal=ctx.goalId||next.goals.at(-1).id;draft=null;closeModal();navigate('detail');toast('計画を保存しました')}}catch(e){$('#applyStatus').textContent=e.message}};
}
function reviewPlan(){const g=state.goals.find(g=>g.id===selectedGoal);planningForm({goalId:g.id,profile:goalContext(g),mode:'long'})}
function undoRoadmap(){try{const next=undoPlan(state,selectedGoal);if(commit(()=>state=next)){render();toast('前の計画に戻しました')}}catch(e){toast(e.message)}}
function planningDetail(g){return `${g.phases?.length?phaseHtml(g.phases):''}<button id="reviewPlan" class="text-action">${g.phases?.length?'振り返り・次の7日間を考える':'段階と7日間の計画をつくる'}</button>${g.planUndo?'<button id="undoRoadmap" class="text-action">前の計画に戻す</button>':''}`}
function feedbackModal(t){
 modal(`<h2>取り組んでみて、どうでしたか？</h2><form id="feedbackForm"><label>感触<select id="taskFeeling" class="field"><option value="">選ばない</option><option value="hard">難しかった</option><option value="right">ちょうどよかった</option><option value="easy">簡単だった</option></select></label><label>ひとこと（任意）<textarea id="taskFeedback" class="field" rows="3" maxlength="500" placeholder="実際にかかった時間や、できたこと">${esc(t.feedback?.note||'')}</textarea></label><button class="primary">保存する</button></form>`);$('#taskFeeling').value=t.feedback?.feeling||'';$('#feedbackForm').onsubmit=e=>{e.preventDefault();const feeling=$('#taskFeeling').value,note=$('#taskFeedback').value.trim();if(commit(()=>{t.feedback={feeling,note,at:new Date().toISOString()}})){closeModal();toast('振り返りを保存しました')}};
}
