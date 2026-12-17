async function analyzeVideo(form,source){
 const key='action-loop-analysis-v2:'+JSON.stringify([identity,source,form.get('note')]);
 let cached;try{cached=JSON.parse(sessionStorage.getItem(key))}catch{}
 if(cached?.result&&Date.now()-cached.time<3600000)return cached.result;
 let data=cached?.pending&&Date.now()-cached.time<3000000?cached.pending:null;
 const remember=value=>{if(source)try{sessionStorage.setItem(key,JSON.stringify({...value,time:Date.now()}))}catch{}};
 if(!data){const r=await fetch('/api/analyze',{method:'POST',body:form,signal:AbortSignal.timeout(240000)});data=await r.json();if(!r.ok)throw Error(data.error||'解析に失敗しました');if(data.pending)remember({pending:data})}
 const deadline=Date.now()+300000;
 while(data.pending){
  if(Date.now()>deadline)throw Error('解析を続けています。同じリンクでもう一度「動画を確認する」を押すと結果を確認できます。');
  if($('#status'))$('#status').textContent='動画を確認しています…';
  await new Promise(resolve=>setTimeout(resolve,3000));
  const r=await fetch('/api/analysis-status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jobToken:data.jobToken}),signal:AbortSignal.timeout(30000)});
  const next=await r.json();if(!r.ok){if([400,422].includes(r.status))try{sessionStorage.removeItem(key)}catch{}throw Error(next.error||'解析状況を確認できませんでした。');}data=next;
 }
 remember({result:data});return data;
}
