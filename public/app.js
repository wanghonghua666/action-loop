const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const shiftDay=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return dayKey(d)};
let state={goals:[],tasks:[],videos:[],events:[]};
let identity=null,revision=0,saving=false,pending=false,conflict=false;
function syncNotice(message,action,label){
 const el=$('#syncNotice');el.replaceChildren();el.hidden=!message;
 if(!message)return;
 el.textContent=message+' ';
 if(action){const b=document.createElement('button');b.textContent=label;b.onclick=action;el.append(b)}
}
async function loadAccount(){
 try{
  const r=await fetch('/api/account',{cache:'no-store'});
  if(r.status===401){
   $('#app').innerHTML='<section class="screen"><h1>Action Loop</h1><p>ログインして、目標と学習の記録を始めましょう。</p><a href="/signin-with-chatgpt?return_to=%2F" target="_top">ChatGPT でログイン</a></section>';return
  }
  if(!r.ok)throw Error();
  const data=await r.json();
  identity=data.owner;revision=data.revision;
  if(data.state)state=data.state;
  render();
  if(!data.state)editPerson();
 }catch{syncNotice('読み込めませんでした',()=>location.reload(),'再試行')}
}
function save(){
 if(!identity||conflict)return false;
 pending=true;flushChanges();return true
}
async function flushChanges(){
 if(saving||conflict||!pending)return;
 saving=true;
 try{
  while(pending){
   pending=false;
   const r=await fetch('/api/account',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({owner:identity,revision,state})});
   if([401,403,409].includes(r.status)){
    conflict=true;
    syncNotice('ログイン状態または保存内容が変わりました。未保存の変更は破棄されます。',()=>{pending=false;location.reload()},'再読み込み');return
   }
   if(!r.ok)throw Error(r.status===413?'容量を超えました':'未保存');
   revision=(await r.json()).revision;syncNotice('');
  }
 }catch(e){pending=true;syncNotice(e.message==='容量を超えました'?e.message:'未保存',flushChanges,'再試行')}
 finally{saving=false}
}
window.addEventListener('online',flushChanges);
window.addEventListener('beforeunload',e=>{if(pending||saving){e.preventDefault();e.returnValue=''}});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
let page='home',selectedGoal=null,selectedDate=dayKey(),calendarMode='week',busy=false,draft=null;
function toast(s,undo){const box=$('#toast');box.replaceChildren();const text=document.createElement('span');text.textContent=s;box.append(text);if(undo){const button=document.createElement('button');button.textContent='元に戻す';button.onclick=()=>{clearTimeout(toast.timer);box.style.display='none';undo()};box.append(button)}box.style.display='flex';softEnter(box,'step');clearTimeout(toast.timer);toast.timer=setTimeout(()=>box.style.display='none',undo?8000:3500)}

function commit(change){const old=structuredClone(state);change();if(save())return true;state=old;return false}
function modal(html,expanded=false){prepareModal();$('#modal').scrollTop=0;const wasOpen=$('#modal').open;$('#modal').classList.toggle('expanded',expanded);$('#modal').innerHTML='<button class="close" aria-label="閉じる">×</button>'+html;$('#modal .close').onclick=()=>{if(busy)return toast('処理が終わるまでお待ちください');closeModal()};if(!$('#modal').open)$('#modal').showModal();if(!wasOpen)softEnter($('#modal'),'sheet');else softEnter($('#modal'),'step')}
function navigate(p){page=p;render();window.scrollTo(0,0)}
const glyph=name=>({home:'<rect x="4" y="4" width="16" height="16" rx="5"/><path d="m8 12 3 3 5-6"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4m10-4v4M3 11h18m-13 5h2m4 0h2"/>',goals:'<path d="M5 4h14v17l-7-4-7 4z"/>',plus:'<path d="M12 5v14M5 12h14"/>'}[name]||'');
const svg=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyph(name)}</svg>`;
function taskList(tasks){return tasks.map(t=>`<div class="agenda-item ${t.done?'is-done':''}"><span class="agenda-time">${t.time?esc(t.time):'未定'}</span><button class="agenda-copy" data-task-open="${t.id}"><strong>${esc(t.title)}</strong><small>${page==='detail'&&t.date?'<span>'+esc(t.date)+'</span>':''}<span>${t.minutes}分</span><span>${esc(skillOf(t))}</span>${t.goalId?'<span>'+esc(state.goals.find(g=>g.id===t.goalId)?.title||'プラン')+'</span>':''}</small></button><button class="check ${t.done?'checked':''}" data-complete="${t.id}" aria-label="${esc(t.title)}を${t.done?'未完了に戻す':'完了する'}">${t.done?'✓':''}</button></div>`).join('')}

function bind(){
 const tray=$('#trayToggle');
 if(tray)tray.onclick=()=>{
  const open=tray.getAttribute('aria-expanded')!=='true';
  tray.setAttribute('aria-expanded',String(open));
  $('#dailyLog').scrollTop=0;
 };
 
 if($('#wave')){
  $('#wave').onclick=()=>cheer();
  $('#gear').onclick=()=>$('#settings').click();
  $('#key0').onclick=focusEditor;
  $('#key1').onclick=editCredentials;
  $('#key2').onclick=skillSheet;
 }
 
 if($('#focusEdit'))$('#focusEdit').onclick=focusEditor;
 if($('#quickAdd'))$('#quickAdd').onclick=()=>quickTask();
 if($('#person'))$('#person').onclick=editPerson;
 if($('#suggestion'))$('#suggestion').onclick=acceptStep;
 document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>navigate(b.dataset.go));document.querySelectorAll('[data-goal]').forEach(b=>b.onclick=()=>{selectedGoal=b.dataset.goal;navigate('detail')});document.querySelectorAll('[data-task-open]').forEach(b=>b.onclick=()=>taskModal(state.tasks.find(t=>t.id===b.dataset.taskOpen)));document.querySelectorAll('[data-complete]').forEach(b=>b.onclick=()=>{const t=state.tasks.find(t=>t.id===b.dataset.complete);toggle(t.id,!t.done)});document.querySelectorAll('[data-video]').forEach(b=>b.onclick=()=>showVideo(b.dataset.video));document.querySelectorAll('[data-date]').forEach(b=>b.onclick=()=>{selectedDate=b.dataset.date;if(page==='home')navigate('calendar');else render()});document.querySelectorAll('[data-new]').forEach(b=>b.onclick=addMenu)}
function render(){clearCompletionMotion();let html='';const today=dayKey(),date=page==='calendar'?selectedDate:today;
 if(page==='home'||page==='calendar'){
  const tasks=state.tasks.filter(t=>t.date===date).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
  if(page==='home')tasks.sort((a,b)=>Number(!!a.done)-Number(!!b.done));
  html=page==="home"?lifeHome(tasks):`<div class="eyebrow">${new Date(date+'T12:00:00').toLocaleDateString('ja-JP',{month:'long',day:'numeric',weekday:'long'})}</div><div class="heading"><h1>${page==='home'?'今日':'カレンダー'}</h1>${page==='calendar'&&tasks.length?progressOrbit(tasks):''}</div>`;
  if(page==='calendar')html+=calendarHtml();
  html+=tasks.length?`<div class="agenda">${taskList(tasks)}</div>`:`<div class="empty-state"><div class="empty-symbol">${svg(page==='home'?'home':'calendar')}</div><h2>${date===today?'今日は予定がありません':'この日の予定はありません'}</h2><p>やってみたいことを予定にしましょう。</p><button class="primary" data-new>予定をつくる</button></div>`;
  if(page==='home')html+=nextStep(tasks);
  const backlog=state.tasks.filter(t=>!t.done&&(!t.date||t.date<today));
  if(page==='home'&&backlog.length)html+=`<details class="backlog"><summary>未予定・日程の確認 <span>${backlog.length}</span></summary>${taskList(backlog)}</details>`;
 }
 if(page==='home')html+='</section>';
 if(page==='goals'){html=`<div class="pageTitle"><h1>プラン</h1><button id="focusEdit">＋ 目標</button></div>${state.goals.length?state.goals.map((g,i)=>{const ts=state.tasks.filter(t=>t.goalId===g.id),done=ts.filter(t=>t.done).length,next=ts.find(t=>!t.done);return `<button class="plan-card" data-goal="${g.id}"><span class="plan-accent">${g===focusGoal()?"★ MAIN":"PLAN "+String(i+1).padStart(2,"0")}</span><strong>${esc(g.title)}</strong><small>${g.deadline?esc(g.deadline)+' まで':'自分のペースで'}${ts.length?' · '+done+'/'+ts.length+' アクション完了':''}</small>${planMeter(ts)}<span class="plan-next">${next?esc(next.title):ts.length?'予定した行動を完了しました':'次の一歩を決めましょう'}</span></button>`}).join(''):'<div class="empty-state"><h2>やってみたいことは？</h2><p>今夜の料理も、続けたい挑戦も。</p><button class="primary" data-new>最初のプランをつくる</button></div>'}<button class="text-action" data-go="library">保存した参考資料</button>`}
 if(page==='detail'){const g=state.goals.find(g=>g.id===selectedGoal);if(!g){page='goals';return render()}const ts=state.tasks.filter(t=>t.goalId===g.id);html=`<button class="back" data-go="goals">プランに戻る</button><h1>${esc(g.title)}</h1><p class="muted">${g.deadline?esc(g.deadline)+' まで':'期限なし'}${g.current?' · 現状：'+esc(g.current):''}</p><div class="plan-status"><strong>${ts.filter(t=>t.done).length}<span> / ${ts.length}</span></strong><small>アクション完了</small>${planMeter(ts)}</div>${planningDetail(g)}<h2>これからの一歩</h2>${ts.filter(t=>!t.done).length?taskList(ts.filter(t=>!t.done).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'))):'<p class="muted">まだ行動がありません。</p>'}${ts.some(t=>t.done)?'<details class="quiet-details"><summary>完了した記録</summary>'+taskList(ts.filter(t=>t.done))+'</details>':''}<button id="manualTask" class="text-action">行動を追加</button><details class="quiet-details"><summary>プランの設定</summary><button id="editPlan" class="text-action">名前・現状・期限を編集</button></details><details class="quiet-details"><summary>参考資料</summary>${videosHtml(state.videos.filter(v=>v.goalId===g.id))}</details>`}
 if(page==='library')html=`<button class="back" data-go="goals">プランに戻る</button><h1>参考資料</h1>${videosHtml(state.videos)}`;
 if(page!=='home')html='<section class="screen '+page+'">'+html+'</section>';
 $('#app').innerHTML=html;
 const nav=$('#nav');
 if(!nav.innerHTML)nav.innerHTML=[['home','今日'],['calendar','カレンダー'],['goals','プラン']].map(([p,l])=>`<button data-go="${p}">${svg(p)}<span>${l}</span></button>`).join('')+`<button class="nav-add" data-new aria-label="新しい予定">${svg('plus')}</button>`;
 const tab=['detail','library'].includes(page)?'goals':page;
 document.querySelectorAll('#nav [data-go]').forEach(button=>{
  const active=button.dataset.go===tab;
  button.classList.toggle('active',active);
  if(active)button.setAttribute('aria-current','page');
  else button.removeAttribute('aria-current');
 });
 bind();
 if($('#weekPrev'))$('#weekPrev').onclick=()=>moveCalendar(-1);if($('#weekNext'))$('#weekNext').onclick=()=>moveCalendar(1);if($('#calendarToday'))$('#calendarToday').onclick=()=>{selectedDate=today;render()};if($('#calendarMode'))$('#calendarMode').onclick=()=>{calendarMode=calendarMode==='week'?'month':'week';render()};
 if($('#reviewPlan'))$('#reviewPlan').onclick=reviewPlan;if($('#undoRoadmap'))$('#undoRoadmap').onclick=undoRoadmap;animateView();if($('#manualTask'))$('#manualTask').onclick=manualTask;if($('#editPlan'))$('#editPlan').onclick=editPlan;
}
function calendarHtml(){const d=new Date(selectedDate+'T12:00:00');let dates=[];if(calendarMode==='week'){const offset=(d.getDay()+6)%7;dates=Array.from({length:7},(_,i)=>shiftDay(selectedDate,i-offset))}else{const first=dayKey(new Date(d.getFullYear(),d.getMonth(),1)),offset=(new Date(first+'T12:00:00').getDay()+6)%7;dates=Array.from({length:42},(_,i)=>shiftDay(first,i-offset))}return `<div class="calendar-toolbar"><button id="weekPrev" aria-label="前の期間">‹</button><strong>${d.getFullYear()}年 ${d.getMonth()+1}月</strong><button id="weekNext" aria-label="次の期間">›</button><button id="calendarMode">${calendarMode==='week'?'月表示':'週表示'}</button></div><div class="calendar-grid">${['月','火','水','木','金','土','日'].map(x=>'<small>'+x+'</small>').join('')}${dates.map(s=>`<button data-date="${s}" aria-label="${s}" aria-pressed="${selectedDate===s}" class="${s===dayKey()?'today':''} ${new Date(s+'T12:00:00').getMonth()!==d.getMonth()?'outside':''}"><span>${+s.slice(-2)}</span>${dateMark(s)}</button>`).join('')}</div><button id="calendarToday" class="text-action">今日に戻る</button>`}
function moveCalendar(n){if(calendarMode==='week')selectedDate=shiftDay(selectedDate,n*7);else{const d=new Date(selectedDate+'T12:00:00');selectedDate=dayKey(new Date(d.getFullYear(),d.getMonth()+n,1))}render()}
function toggle(id,done){const decision=completionDecision(state.tasks,id,done,dayKey(),state.celebratedDays||[]);if(!decision.changed)return;const task=state.tasks.find(t=>t.id===id),button=[...document.querySelectorAll('[data-complete]')].find(el=>el.dataset.complete===id),origin=button?.getBoundingClientRect(),color=state.goals.find(g=>g.id===task.goalId)?.color||'#5262df';if(!commit(()=>{task.done=done;task.completedAt=done?new Date().toISOString():null;state.events=state.events.filter(e=>e.taskId!==id);if(done)state.events.push({taskId:id,title:task.title,at:task.completedAt});if(decision.celebrate)state.celebratedDays=[...(state.celebratedDays||[]),dayKey()].slice(-90)}))return;render();if(page==='home'&&done)cheer(decision.celebrate?'ALL CLEAR!':'+'+effort(task)+' XP');else animateCompletion(id,decision,origin,color,done);
 if(done)toast(skillOf(task)+' +'+effort(task)+' XP',()=>toggle(id,false))}

function taskModal(t){if(!t)return;modal(`<small>${esc(state.goals.find(g=>g.id===t.goalId)?.title||'今日の予定')}</small><h2>${esc(t.title)}</h2><label>スキル<input class="field" id="taskSkill" maxlength="32" value="${esc(skillOf(t))}"></label><label>時間（分）<input type="number" class="field" id="taskDuration" min="1" max="1440" required value="${effort(t)}"></label>${t.evidence?`<details class="quiet-details"><summary>手順・参考</summary><p>${esc(t.evidence)}</p>${t.videoId?'<button id="taskSource">参考資料を見る</button>':''}</details>`:''}<label>日付<input id="taskDate" class="field" type="date" value="${esc(t.date||'')}"></label><label>時間（任意）<input id="taskTime" class="field" type="time" value="${esc(t.time||'')}"></label><button id="taskReflection" class="text-action">振り返りを残す（任意）</button><button id="reschedule" class="text-action">変更を保存</button><button id="complete" class="primary">${t.done?'未完了に戻す':'完了する'}</button>`,true);$('#taskReflection').onclick=()=>feedbackModal(t);function updateEffort(){t.skill=$('#taskSkill').value.trim();t.minutes=Number($('#taskDuration').value)}
 $('#reschedule').onclick=()=>{if(!$('#taskDuration').reportValidity())return;const date=$('#taskDate').value,time=$('#taskTime').value;if(time&&!date)return toast('日付を選んでください');if(commit(()=>{updateEffort();t.date=date;t.time=time})){closeModal();render();toast('日程を更新しました')}};$('#complete').onclick=()=>{if(!$('#taskDuration').reportValidity()||!commit(updateEffort))return;closeModal();toggle(t.id,!t.done)};if($('#taskSource'))$('#taskSource').onclick=()=>showVideo(t.videoId)}
function videosHtml(vs){return vs.length?vs.map(v=>`<button class="reference" data-video="${v.id}"><strong>${esc(v.title)}</strong><small>${new Date(v.createdAt).toLocaleDateString('ja-JP')}</small></button>`).join(''):'<p class="muted">参考資料はまだありません。</p>'}
function manualTask(){modal('<h2>行動を追加</h2><form id="manualForm"><label>やること<input id="manualTitle" class="field" maxlength="160" required></label><label>目安（分）<input id="manualMinutes" class="field" type="number" min="1" max="240" value="15" required></label><label>日付（任意）<input id="manualDate" class="field" type="date"></label><button class="primary">追加する</button></form>');$('#manualForm').onsubmit=e=>{e.preventDefault();const title=$('#manualTitle').value.trim(),minutes=+$('#manualMinutes').value,date=$('#manualDate').value;if(!title)return;if(commit(()=>state.tasks.push({id:crypto.randomUUID(),title,minutes,date,goalId:selectedGoal,done:false}))){closeModal();render()}}}
function editPlan(){const g=state.goals.find(g=>g.id===selectedGoal);modal(`<h2>プランの設定</h2><form id="planForm"><label>名前<input id="planName" class="field" maxlength="120" value="${esc(g.title)}" required></label><label>今の状態（任意）<input id="planCurrent" class="field" maxlength="200" value="${esc(g.current||'')}"></label><label>目標日（任意）<input id="planDeadline" class="field" type="date" value="${esc(g.deadline||'')}"></label><button class="primary">保存する</button></form>`);$('#planForm').onsubmit=e=>{e.preventDefault();const title=$('#planName').value.trim(),current=$('#planCurrent').value,deadline=$('#planDeadline').value;if(!title)return;if(commit(()=>Object.assign(g,{title,current,deadline}))){closeModal();render()}}}
function newIdea(){if(busy)return;modal(`<h2>何をしてみたい？</h2><form id="ideaForm"><textarea id="ideaText" class="idea-input" rows="4" maxlength="1000" placeholder="今夜はパスタを作りたい。\n100日かけて、英語を続けたい。" aria-label="やってみたいこと"></textarea><div class="attachments"><button type="button" id="attachLink">リンク・動画</button><button type="button" id="attachImage">画像</button><button type="button" id="voiceIdea">音声</button><input id="ideaImage" type="file" accept="image/jpeg,image/png,image/webp" hidden></div><p id="attachmentName" class="muted"></p><button class="primary">プランを考える</button><p id="intentStatus" role="status"></p><small>入力はAIによる提案の作成に使用します。</small></form>`);$('#attachLink').onclick=()=>{const note=$('#ideaText').value;upload();$('#note').value=note};$('#attachImage').onclick=()=>$('#ideaImage').click();$('#ideaImage').onchange=()=>{$('#attachmentName').textContent=$('#ideaImage').files[0]?.name||''};$('#voiceIdea').onclick=()=>{const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Speech)return toast('このブラウザでは音声入力を利用できません。キーボードのマイクをご利用ください。');const rec=new Speech();rec.lang='ja-JP';rec.onresult=e=>{if($('#ideaText'))$('#ideaText').value+=e.results[0][0].transcript};rec.onerror=()=>toast('音声を聞き取れませんでした。文字でも入力できます。');rec.start();toast('お話しください')};$('#ideaForm').onsubmit=async e=>{e.preventDefault();const text=$('#ideaText').value.trim(),file=$('#ideaImage').files[0];if(!text&&!file)return toast('やってみたいことを入力してください');if(file){if(file.size>8*1024*1024)return toast('画像は8MB以内にしてください');busy=true;$('#intentStatus').textContent='画像を確認しています…';$('#ideaForm').querySelectorAll('button,textarea').forEach(x=>x.disabled=true);try{const f=new FormData();f.append('image',file);f.append('note',text);f.append('stage','observe');const r=await fetch('/api/analyze',{method:'POST',body:f});const data=await r.json();if(!r.ok)throw Error(data.error);draft={observation:data,note:text,source:'',history:[],choice:null};busy=false;chooseIntent()}catch(err){$('#intentStatus').textContent=err.message;busy=false;$('#ideaForm').querySelectorAll('button,textarea').forEach(x=>x.disabled=false)}return}draft={observation:{title:'やってみたいこと',summary:text,context:'ユーザー自身の希望です。動画の観察ではありません。'+text,uncertainty:'',choices:[{label:'実行できるプランにする',kind:'plan'},{label:'まず詳しく知る',kind:'info'}]},note:text,source:'',history:[],choice:0};requestIntent(text,'plan')}}
$('#settings').onclick=()=>modal('<h2>設定</h2><p class="muted">プロフィールと予定はアカウントに保存されます。別の端末での変更は再読み込みで反映されます。</p><p><a href="/signout-with-chatgpt?return_to=%2F" target="_top">ログアウト</a></p><details class="quiet-details"><summary>AIについて</summary><p>リンク解析にはSupadata、提案の作成にはGoogleを使用します。提案は内容を確認してから予定に追加してください。</p></details>');
$('#modal').addEventListener('cancel',e=>{e.preventDefault();if(!busy)closeModal()});loadAccount();
document.fonts.ready.then(()=>document.documentElement.dataset.fontsLoaded=String(document.fonts.check('16px "Noto Sans JP"','今日')));

function skillOf(t){
 if(t.skill)return /^(fashion|时尚|時尚|ファッション)$/i.test(t.skill)?'ファッション':t.skill;
 if(/コーデ|着こなし|古着|服作り|服を作|服飾|ファッション|服のデザイン|穿搭|服装设计|fashion|outfit/i.test(t.title))return 'ファッション';
 const groups=[
  [/作曲|楽曲|音楽|ギター|音乐|beat/i,'音楽制作'],
  [/料理|ご飯|朝食|夕食|做饭|cook/i,'料理'],
  [/英語|英単語|toeic|toefl|英语/i,'英語'],
  [/コード|開発|プログラム|编程|coding/i,'プログラミング'],
  [/自転車|サイクリング|单车|骑行/,'自転車'],
  [/友達|友人|パーティ|交流|朋友|party/i,'コミュニケーション'],
  [/運転|驾驶/,'運転'],[/デザイン|絵を|イラスト|画画/,'デザイン'],
  [/執筆|論文|文章|写作/,'文章力'],[/運動|筋トレ|ランニング/,'運動']
 ];
 return groups.find(([re])=>re.test(t.title))?.[1]||'日常生活';
}
function effort(t){return Math.max(0,Math.round(Number(t.minutes)||0))}
function growth(){
 const skills=new Map();let xp=0;
 for(const t of state.tasks.filter(t=>t.done)){
  const name=skillOf(t);xp+=effort(t);
  skills.set(name,(skills.get(name)||0)+effort(t));
 }
 const p=state.person||{},now=dayKey();
 const age=p.birth?Number(now.slice(0,4))-Number(p.birth.slice(0,4))-Number(now.slice(5)<p.birth.slice(5)):1;
 return {p,skills:[...skills].sort((a,b)=>b[1]-a[1]),xp,level:age+Math.floor(xp/30000)};
}
function lifeHome(tasks){
 const {p,xp,level}=growth();
 const date=new Date().toLocaleDateString('ja-JP',{month:'numeric',day:'numeric',weekday:'short'});
 const icons=[
  '<path fill="#ffe260" d="M5 3h14v7a7 7 0 0 1-14 0z"/><path d="M5 5H1q0 8 6 8m12-8h4q0 8-6 8M12 17v4m-5 0h10"/>',
  '<path fill="#fd75ac" d="M3 2h18v16H3z"/><path d="M6 6h12M6 10h6"/><path fill="#ffd948" d="M13 14h6v9l-3-2-3 2z"/>',
  '<path fill="#70ecbe" d="M2 21V11h5v10zm8 0V6h5v15zm8 0V2h5v19z"/>'
 ];
 return `<section class="fieldScene">
 <div class="air" aria-hidden="true">${Array.from({length:10},(_,i)=>`<i style="left:${i*11}%;animation-delay:-${1.7*i}s;animation-duration:${7+i%5}s"></i>`).join('')}</div>
 <div class="heads"><button id="person"><b>Lv.${level}</b><strong>${esc(p.name||'プロフィール')}</strong></button><button id="gear" aria-label="設定">☰</button></div>
 ${focusCard()}
 <div class="actor"><i></i><button id="wave" aria-label="キャラクターにタッチ">
 <svg class="buddy" viewBox="0 0 20 22" fill="white" aria-hidden="true">
 <path class="footL" d="M6 17h3v4H6z"/><path class="footR" d="M11 17h3v4h-3z"/>
 <g class="torso"><path d="M6 12h8v6H6z"/><path class="armL" d="M4 13h2v1H5v3H3v-3h1Z"/><path class="armR" d="M16 13h-2v1h1v3h2v-3h-1Z"/>
 <path class="face" d="M7 1h6v1h2v2h1v5h-1v1h-2v1H7v-1H5V9H4V4h1V2h2Z"/></g></svg></button></div>
 <div class="sideKeys">${['目標','資格','スキル'].map((s,i)=>`<button id="key${i}"><svg viewBox="0 0 24 24" stroke="#694929" stroke-width="1.5" fill="none" stroke-linejoin="round">${icons[i]}</svg>${s}</button>`).join('')}</div>
 </section>
 <div class="dayTitle"><button id="trayToggle" aria-expanded="false" aria-controls="dailyLog"><strong>今日の予定</strong><span>${date}</span><b>${tasks.filter(t=>t.done).length} / ${tasks.length}</b><em>一覧</em></button><button id="quickAdd" aria-label="今日の予定を追加">＋</button></div><section id="dailyLog" class="logbook">`;
}
function cheer(reward=''){
 const actor=$('.actor');if(!actor)return;
 actor.classList.remove('hooray');void actor.offsetWidth;actor.classList.add('hooray');
 actor.querySelector('.reward')?.remove();
 if(!reward)return;
 const el=document.createElement('strong');el.className='reward';el.textContent=reward;
 for(let i=0;i<12;i++){
  const star=document.createElement('i'),a=i*Math.PI/6;
  star.style.cssText='--x:'+Math.round(105*Math.cos(a))+'px;--y:'+Math.round(87*Math.sin(a))+'px;--n:'+i;
  el.append(star)
 }
 actor.append(el);setTimeout(()=>el.remove(),1550)
}
function skillSheet(){
 const {skills}=growth();
 modal('<h2>スキル</h2>'+skills.map(([s,n])=>`<div class="statRow"><b>${esc(s)}</b><span>Lv. ${s==='ファッション'?Math.floor(Math.sqrt(n/10)):1+Math.floor(Math.sqrt(n/60))}　${n} XP</span></div>`).join('')+'<p class="muted">予定を完了すると、1分につき1 XP が加わります。</p>')
}
function editCredentials(){
 const {p}=growth();
 modal(`<h2>資格</h2><form id="certs"><h3>取得済みの資格・学歴</h3>
  <label>学歴・取得資格（最大3つ）${[0,1,2].map(i=>`<input class="field" name="badge" aria-label="実績 ${i+1}" maxlength="22" placeholder="${['例：TOEIC 820','例：大学卒業','例：普通自動車免許'][i]}" value="${esc(p.badges?.[i])}">`).join('')}</label>
 <button class="primary">保存</button></form>`);
 $('#certs').onsubmit=e=>{
  e.preventDefault();
  const badges=new FormData(e.target).getAll('badge').map(s=>s.trim()).filter(Boolean);
  if(commit(()=>state.person={...p,badges})){closeModal();render()}
 };
}
function editPerson(){
 const {p}=growth();
 modal(`<h2>プロフィール</h2><p>Lv. ${growth().level}　★ ${growth().xp} XP</p><form id="editPerson">
 <label>名前<input class="field" name="nickname" maxlength="20" value="${esc(p.name)}"></label>
 <label>生年月日（任意）<input class="field" name="birth" type="date" min="1900-01-01" max="${dayKey()}" value="${esc(p.birth)}"></label>
 <p class="muted">年齢を初期レベルとし、500時間ごとに1レベル上がります。未設定の場合はLv.1から始まります。</p>

 <p class="muted">このアカウントに保存されます。</p><button class="primary">保存</button></form>`,true);
 $('#editPerson').onsubmit=e=>{
  e.preventDefault();const f=new FormData(e.target);
  if(commit(()=>{state.person={name:f.get('nickname').trim(),birth:f.get('birth'),badges:p.badges||[]}})){closeModal();render()}
 };
}
function nextStep(tasks){
 const last=tasks.filter(t=>t.done).sort((a,b)=>String(b.completedAt).localeCompare(String(a.completedAt)))[0];
 if(!last)return '';
 const next=tasks.find(t=>!t.done&&last.goalId&&t.goalId===last.goalId)||tasks.find(t=>!t.done);
 const ideas={__proto__:null,'ファッション':'手持ちの服で新しいコーデを試す','音楽制作':'好きな曲のリズムを8小節まねる','料理':'今日のレシピに一工夫加える','英語':'覚えた単語で例文を3つ作る','プログラミング':'小さな機能にテストを1つ書く','自転車':'新しいルートを走る','コミュニケーション':'友達にお礼のメッセージを送る'};
 const title=next?.title||ideas[skillOf(last)]||skillOf(last)+'で学んだことをメモする';
 return `<button class="nextStep" ${next?'data-task-open="'+esc(next.id)+'"':'id="suggestion"'}><small>次の一歩${next?'':' · 明日の提案'}</small><strong>${esc(title)}</strong></button>`;
}
function acceptStep(){
 const title=$('#suggestion strong').textContent;
 modal(`<h2>${esc(title)}</h2><p>明日 · 10分</p><button id="acceptStep" class="primary">予定に追加</button>`);
 $('#acceptStep').onclick=()=>{
  const date=shiftDay(dayKey(),1);
  if(state.tasks.some(t=>t.date===date&&t.title===title))return toast('すでに追加されています');
  if(commit(()=>state.tasks.push({id:crypto.randomUUID(),title,date,time:'',done:false,minutes:10,skill:skillOf(state.tasks.filter(t=>t.done&&t.date===dayKey()).sort((a,b)=>String(b.completedAt).localeCompare(String(a.completedAt)))[0])}))){
   closeModal();selectedDate=date;navigate('calendar')
  }
 };
}

function addMenu(){
 modal(`<h2>追加する</h2><div class="launch">
 <button id="one"><i>✓</i><span>予定を追加<small>日付・時間・プランを選ぶ</small></span>›</button>
 <button id="clipEntry"><i>▶</i><span>動画から予定を作る<small>動画・リンク・字幕・AIの回答</small></span>›</button>
 <button id="long"><i>⚑</i><span>目標を設定<small>入試・就職・資格の準備リスト</small></span>›</button>
 ${typeof originalNewIdea==='function'?'':'<button id="assist"><i>✦</i><span>AI とプランを作る<small>動画・リンク・画像からも作成</small></span>›</button>'}
 </div>`);
 $('#clipEntry').onclick=()=>upload();
 $('#one').onclick=()=>quickTask();
 $('#long').onclick=focusEditor;
 if($('#assist'))$('#assist').onclick=newIdea;
}
function quickTask(title=''){
 const date=page==='calendar'?selectedDate:dayKey();
 const active=page==='detail'?selectedGoal:focusGoal()?.id;
 modal(`<h2>予定を追加</h2><form id="quick"><label>やること<input class="field" name="title" required maxlength="120" value="${esc(title)}" placeholder="例：英単語を20個覚える"></label><label>プラン<select name="goal" class="field"><option value="">指定なし</option>${state.goals.map(g=>`<option value="${esc(g.id)}" ${active===g.id?'selected':''}>${esc(g.title)}</option>`).join('')}</select></label>
 <label>日付<input class="field" type="date" name="date" value="${date}" required></label>
 <div class="timePair"><label>開始（任意）<input class="field" name="time" type="time"></label><label>時間（分）<input class="field" name="minutes" type="number" min="1" max="1440" value="10" required></label></div><button class="primary">追加する</button></form>`);
 $('#quick').onsubmit=e=>{
  e.preventDefault();const f=new FormData(e.target),title=f.get('title').trim();
  if(title&&commit(()=>state.tasks.push({id:crypto.randomUUID(),title,minutes:+f.get('minutes'),goalId:f.get('goal')||null,date:f.get('date'),time:f.get('time'),done:false}))){
   closeModal();selectedDate=f.get('date');
   if(page==='calendar'||selectedDate!==dayKey())navigate('calendar');else navigate('home');
   toast('予定を追加しました');
  }
 };
}
function focusGoal(){
 return state.goals.find(g=>g.id===state.focusId)||state.goals[0];
}
function focusCard(){
 const goal=focusGoal();
 if(!goal)return '<button id="focusEdit" class="focusNew">＋ 進学・就職・資格の目標を設定</button>';
 const tasks=state.tasks.filter(t=>t.goalId===goal.id);
 const done=tasks.filter(t=>t.done).length;
 const days=goal.deadline?Math.round((Date.parse(goal.deadline)-Date.parse(dayKey()))/86400000):null;
 const due=days===null?'期限なし':days===0?'今日が期限':days<0?'期限を確認':'あと'+days+'日';
 const upcoming=tasks.filter(t=>!t.done).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'))[0];
 return `<section class="focusCard"><header><span>${due}</span><button id="focusEdit">目標</button></header>
 <button class="focusDetail" data-goal="${esc(goal.id)}"><strong>${esc(goal.title)} ›</strong>
 <small>準備 ${done} / ${tasks.length}</small>
 <progress max="${tasks.length||1}" value="${done}"></progress>
 <span>${upcoming?'次は '+esc(upcoming.title):tasks.length?'準備完了 · 結果はプロフィールに記録できます':'今日の予定を追加しましょう'}</span></button></section>`;
}
function focusEditor(){
 modal(`<h2>メイン目標</h2>${state.goals.map((g,i)=>`<button class="focusNew" data-pick="${i}">${esc(g.title)}${g===focusGoal()?'　✓':''}</button>`).join('')}
 <form id="focusForm"><label>新しい目標<select class="field" name="type">${['大学院入試','就職活動','ITパスポート','基本情報技術者試験','普通自動車免許','TOEIC','大学卒業','その他'].map(x=>'<option>'+x+'</option>').join('')}</select></label>
 <label>具体的な目標（任意）<input class="field" name="name" maxlength="80" placeholder="例：大学院の入試に合格する"></label>
 <label>目標日<input class="field" type="date" name="date" min="${dayKey()}" required></label>
 <button class="primary">目標と準備リストを作る</button></form>`,true);
 document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
  if(commit(()=>state.focusId=state.goals[+b.dataset.pick].id)){closeModal();render()}
 });
 $('#focusForm').onsubmit=e=>{
  e.preventDefault();const f=new FormData(e.target),type=f.get('type'),deadline=f.get('date');
  const goal={id:crypto.randomUUID(),title:f.get('name').trim()||type,deadline,current:'',category:type};
  if(commit(()=>{
   state.focusId=goal.id;state.goals.unshift(goal);
   state.tasks.push(...prepTasks(goal));
  })){closeModal();navigate("home")}
 };
}
function prepTasks(goal){
 const steps={
 '大学院入試':['募集要項と出願条件を確認','研究計画書の構成を決める','面接の想定質問を練習'],
 '就職活動':['応募先と締切を整理','志望動機の下書き','面接で話す経験を整理'],
 '普通自動車免許':['教習の予定を確認','標識と交通ルールを復習','学科の模擬問題を解く'],
 'TOEIC':['模試で現在のスコアを確認','苦手なパートを練習','間違えた問題を復習'],
 '大学卒業':['卒業要件と単位を確認','提出物の締切を整理','必要書類を確認'],
 'その他':['必要な条件を調べる','最初の課題に取り組む','進み具合を確認']
 }[goal.category]||['試験範囲を確認','過去問を10問解く','間違えた問題を復習'];
 return steps.map((title,i)=>({title,id:crypto.randomUUID(),goalId:goal.id,skill:goal.category,minutes:[15,30,20][i],done:false,date:[shiftDay(dayKey(),i),goal.deadline].sort()[0]}));
}

