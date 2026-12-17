function chooseIntent(){
 const o=draft.observation;
 modal(`<small>内容を確認しました</small><h2>${esc(o.title)}</h2><p>${esc(o.summary)}</p>${o.uncertainty?`<details class="quiet-details"><summary>補足</summary><p class="muted">${esc(o.uncertainty)}</p></details>`:''}<h3>何をしたいですか？</h3><div class="intent-choices">${o.choices.map((c,i)=>`<button type="button" data-intent="${i}" aria-pressed="${draft.choice===i}">${esc(c.label)}</button>`).join('')}</div><label class="intent-label">補足・訂正（任意）<textarea id="intentNote" class="field" rows="2" maxlength="1000" placeholder="例：この動きを真似するより、舞の名前と初心者向けの教程を知りたい。">${esc(draft.intentNote??draft.note)}</textarea></label><button id="intentContinue" class="primary">つづける</button><p id="intentStatus" role="status"></p>`);
 $('#modal').querySelectorAll('[data-intent]').forEach(el=>el.onclick=()=>{draft.choice=+el.dataset.intent;$('#modal').querySelectorAll('[data-intent]').forEach(x=>x.setAttribute('aria-pressed',String(x===el)))});
 $('#intentContinue').onclick=()=>{draft.intentNote=$('#intentNote').value.trim();const c=o.choices[draft.choice];const intent=[c?.label,draft.intentNote].filter(Boolean).join('。');if(!intent)return toast('目的を選ぶか、入力してください');requestIntent(intent,c?.kind||'')};
}
async function requestIntent(intent,kind){
 if(busy)return;
 if(kind==='plan'&&!draft.planningApproved)return beginPlanning(intent);
 const history=(draft.history||[]).join('\n');if(history.length+intent.length>9000)return toast('調整が長くなりました。「目的を変える」から希望をまとめてください。');
 busy=true;const box=$('#intentStatus');if(box){box.className='muted';box.textContent='希望に合わせて考えています…'}$('#modal').querySelectorAll('button,input,textarea,select').forEach(el=>el.disabled=true);
 try{
  const previous=draft.result?{title:draft.result.title,summary:draft.result.summary,tasks:draft.result.tasks}:null;
  const r=await fetch('/api/resolve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({observation:draft.observation,intent,kind,history,previous,goals:state.goals.map(g=>g.title)}),signal:AbortSignal.timeout(230000)});const data=await r.json();if(!r.ok)throw Error(data.error||'回答を作れませんでした');
  draft.history=[...(draft.history||[]),intent];draft.result=data;draft.chosen=null;busy=false;review();
 }catch(e){if(box){box.className='error';box.textContent=e.name==='TimeoutError'?'時間がかかっています。入力を残したまま再試行できます。':e.message;
 if(!$('#localClip')&&draft?.observation?.summary){
  addLocalClip(draft.observation.summary);
  $('#frames').hidden=true;
  $('#clipText').scrollIntoView({block:'nearest'})
 }
 }}
 finally{busy=false;$('#modal').querySelectorAll('button,input,textarea,select').forEach(el=>el.disabled=false);if($('#planMode'))$('#planMode').onchange()}
}
const sourceLinks=sources=>sources?.length?`<div class="sources">${sources.slice(0,3).map(s=>`<p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></p>`).join('')}${sources.length>3?`<details><summary>ほかの出典</summary>${sources.slice(3).map(s=>`<p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></p>`).join('')}</details>`:''}</div>`:'';
