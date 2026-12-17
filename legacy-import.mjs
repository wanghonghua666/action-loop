function showVideo(id){const v=state.videos.find(v=>v.id===id);modal(`<h2>${esc(v.title)}</h2><p>${esc(v.summary)}</p>${v.note?`<div class="notice"><strong>あなたのメモ</strong><p>${esc(v.note)}</p></div>`:''}${v.source?`<p><a href="${esc(v.source)}" target="_blank" rel="noopener noreferrer">元の動画を開く</a></p>`:''}${v.answer?sourceLinks(v.answer.sources)+sourceLinks(v.answer.searchLinks):''}${v.answer?.searchSuggestions?'<iframe id="savedSearchSuggestions" title="Google検索の候補" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer"></iframe>':''}${state.tasks.some(t=>t.videoId===id)?`<h3>実践リスト</h3>${taskList(state.tasks.filter(t=>t.videoId===id))}`:''}`);if($('#savedSearchSuggestions'))$('#savedSearchSuggestions').srcdoc=v.answer.searchSuggestions;bind()}
async function upload(){
 if(busy)return;
 modal('<h2>動画を取り込む</h2><p class="muted">まず動画を確認して、あなたの目的を聞きます。</p><form id="uploadForm"><fieldset class="import-modes"><legend>取り込み方法</legend><label><input type="radio" name="importMode" value="link" checked> リンク</label><label><input type="radio" name="importMode" value="file"> ファイル</label></fieldset><div id="linkFields"><label>動画リンク<input id="source" class="field" type="url" maxlength="2048" placeholder="https://www.youtube.com/shorts/…" required></label><details class="quiet-details"><summary>対応リンク</summary><p class="muted">Instagram / YouTube / TikTok / Facebook / X。非公開・ログインが必要な動画は読み取れません。</p></details></div><div id="fileFields" hidden><label>動画ファイル<input id="file" class="field" type="file" accept="video/mp4,video/webm,video/quicktime" disabled></label><p class="muted">MP4・MOV・WebM / 最大12MB</p></div><label>AIへのメモ（任意）<textarea id="note" class="field" rows="2" maxlength="1000" placeholder="例：初心者です。この動画の方法を使って、毎日10分で英語を勉強したい。"></textarea></label><p class="muted">リンクはSupadataで分析し、目的に合わせた回答はGoogleで作成します。</p><button class="primary" id="analyze">動画を確認する</button><p id="status" role="status"></p></form>');
 addLocalClip();
 const formNode=$('#uploadForm');
 fetch('/api/status').then(r=>r.json()).then(info=>{
  if($('#uploadForm')!==formNode)return;
  if(!info.configured&&!info.linkConfigured){
   $('#analyze').hidden=true;$('#analyze').disabled=true;
   $('#status').textContent='この環境では自動解析は未設定です。下の端末内ツールを使えます。';
   $('#note').parentElement.hidden=true;
   formNode.onsubmit=e=>e.preventDefault();
  }
 }).catch(()=>{});
 let mode='link';
 document.querySelectorAll('[name="importMode"]').forEach(el=>el.onchange=()=>{mode=el.value;$('#linkFields').hidden=mode!=='link';$('#fileFields').hidden=mode!=='file';$('#source').disabled=mode!=='link';$('#source').required=mode==='link';$('#file').disabled=mode!=='file';$('#file').required=mode==='file';if(!$('#analyze').hidden)$('#status').textContent=''});
 $('#uploadForm').onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  const source=mode==='link'?$('#source').value.trim():'',note=$('#note').value.trim(),f=$('#file').files[0];
  if(mode==='link'&&!/^https:\/\//i.test(source))return toast('HTTPSの動画リンクを入力してください');
  if(mode==='file'&&(!f||!f.size||f.size>12*1024*1024))return toast('12MB以内の動画を選んでください');
  const form=new FormData();if(mode==='link')form.append('url',source);else form.append('video',f);form.append('stage','observe');form.append('note',note);form.append('goals',JSON.stringify(state.goals.map(g=>g.title)));
  busy=true;$('#uploadForm').querySelectorAll('input,textarea,button').forEach(el=>el.disabled=true);$('#status').className='';$('#status').textContent=mode==='link'?'リンク先の動画を読み取り、メモを参考に分析しています…':'動画を送信・分析しています…';
  try{const data=await analyzeVideo(form,source);draft={observation:data,source,note,history:[],choice:null};$('#modal').close();chooseIntent()}
  catch(err){if($('#status')){$('#status').textContent=err.name==='TimeoutError'?'時間がかかりすぎています。短い動画で再試行してください。':err.message;$('#status').className='error';if(!$('#clipText').value)$('#clipText').value=note;$('#status').scrollIntoView({block:'center'})}}
  finally{busy=false;if($('#uploadForm')){$('#uploadForm').querySelectorAll('input,textarea,button').forEach(el=>el.disabled=false);$('#source').disabled=mode!=='link';$('#file').disabled=mode!=='file'}}
 }
}

function clipSteps(text){
 const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!/^(WEBVTT|NOTE |\d+$)|-->/.test(x));
 return [...new Set(lines.map(x=>x.replace(/<[^>]+>/g,'').replace(/^\s*(?:[-*•]|\d+[.、)．])\s*/,'').trim()).filter(Boolean))].slice(0,12).map(x=>{
  const m=x.match(/(?:[｜|]|\s+|[（(])\s*(\d{1,4})\s*(?:分|min(?:utes?)?)?[）)]?$/i);
  const title=m?x.slice(0,m.index).trim():x;
  return {title:(title||x).slice(0,120),minutes:m?Math.max(1,Math.min(+m[1],240)):10};
 });
}
function waitClip(video,event,action){
 return new Promise((resolve,reject)=>{
  const finish=ok=>{clearTimeout(timer);video.removeEventListener(event,yes);video.removeEventListener('error',no);ok?resolve():reject(Error('再生できません。MP4 または字幕をお試しください。'))};
  const yes=()=>finish(true),no=()=>finish(false),timer=setTimeout(no,12000);
  video.addEventListener(event,yes);video.addEventListener('error',no);action()
 });
}
async function extractSheet(file){
 const video=document.createElement('video'),url=URL.createObjectURL(file);
 video.muted=true;video.playsInline=true;video.preload='auto';
 try{
  await waitClip(video,'loadedmetadata',()=>video.src=url);
  if(!Number.isFinite(video.duration)||video.duration<=0)throw Error('動画の長さを取得できません。');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const w=480,h=Math.min(850,Math.round(w*video.videoHeight/video.videoWidth));
  canvas.width=w*2;canvas.height=(h+36)*3;
  ctx.fillStyle='#16253b';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='white';ctx.font='20px sans-serif';
  for(let i=0;i<6;i++){
   const t=video.duration*(i+.5)/6,x=i%2*w,y=Math.floor(i/2)*(h+36);
   await waitClip(video,'seeked',()=>video.currentTime=t);
   ctx.drawImage(video,x,y,w,h);ctx.fillText((i+1)+'   '+t.toFixed(1)+' s',x+12,y+h+25);
  }
  return canvas.toDataURL('image/jpeg',.87)
 }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
}
function addLocalClip(seed=''){
 const root=document.createElement('section');root.id='localClip';
 root.innerHTML=`<h3>APIを使わずに続ける</h3>
 <small>動画ファイルを選ぶと、端末内で6枚の場面を切り出せます。音声は含まれません。リンクだけの場合は字幕やメモを貼ってください。</small>
 <button class="text-action" id="frames">動画から6枚を取り出す</button><div id="sheetOut" role="status"></div>
 <details><summary>別のAIに渡す手順</summary><p>画像を保存し、必要に応じて字幕と一緒にAIに添付してください。以下の依頼文をコピーして使えます。</p><textarea readonly id="clipPrompt">添付の動画の場面・字幕・メモから今日試せる具体的な行動を最大5つ提案してください。判断できない内容は補わず、1行に1件「行動名｜10分」の形式で出力してください。</textarea><button class="text-action" id="copyClip">依頼文をコピー</button></details>
 <label>字幕・メモ・AIの回答<textarea id="clipText" maxlength="24000" placeholder="英単語を10個覚える｜15分"></textarea></label>
 <small>1行を1件として先頭12件まで。内容と時間を編集してから追加できます。</small>
 <button id="parseClip" class="text-action">予定の候補を確認</button><div id="clipRows"></div>`;
 $('#modal').append(root);
 $('#clipText').value=seed;
 $('#copyClip').onclick=async()=>{try{await navigator.clipboard.writeText($('#clipPrompt').value);$('#copyClip').textContent='コピーしました'}catch{$('#clipPrompt').select()}};
 $('#frames').onclick=async e=>{
  const f=$('#file')?.files[0],out=$('#sheetOut'),btn=e.currentTarget;
  if(!f){const input=$('[name="importMode"][value="file"]');input?.click();$('#file')?.click();out.textContent='ファイルを選択後、もう一度押してください。';return}
  btn.disabled=true;out.textContent='画像を作成中…';
  try{const data=await extractSheet(f);out.innerHTML='<img alt="動画の6つの場面"><a download="frames.jpg">画像を保存</a>';out.querySelector('img').src=out.querySelector('a').href=data}
  catch(err){out.textContent=err.message}finally{btn.disabled=false}
 };
 $('#parseClip').onclick=()=>{
  const rows=clipSteps($('#clipText').value||$('#note')?.value||''),box=$('#clipRows');
  if(!rows.length){box.textContent='字幕やメモを入力してください。';return}
  box.innerHTML=rows.map((r,i)=>`<div class="clipRow"><input type="checkbox" aria-label="候補${i+1}" checked><input type="text" class="field" aria-label="行動" maxlength="120" value="${esc(r.title)}"><input type="number" class="field" aria-label="分" min="1" max="240" required value="${r.minutes}"></div>`).join('')+'<button id="saveClip" class="primary">選んだ予定を今日に追加</button><p role="status"></p>';
  $('#saveClip').onclick=()=>{
   const items=[];
   for(const row of box.querySelectorAll('.clipRow')){
    const [check,title,time]=row.querySelectorAll('input');
    if(!check.checked||!title.value.trim())continue;
    if(!time.reportValidity())return;
    items.push({id:crypto.randomUUID(),title:title.value.trim(),minutes:+time.value,date:dayKey(),done:false})
   }
   if(!items.length){box.querySelector('p').textContent='候補を選択してください。';return}
   const raw=$('#source')?.value.trim()||'';
   let source='';try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password)source=u.href}catch{}
   const id=crypto.randomUUID();
   if(commit(()=>{
    state.videos.push({id,title:items[0].title,summary:items.map(t=>t.title).join(' / '),source,createdAt:new Date().toISOString()});
    state.tasks.push(...items.map(t=>({...t,videoId:id,evidence:t.title})))
   })){closeModal();navigate('home');toast(items.length+'件を追加しました')}
  };
  box.scrollIntoView({block:'nearest'})
 };
}
