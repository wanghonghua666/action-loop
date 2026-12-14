import {InputError} from './link-input.mjs';
import {observationSchema,observationPrompt,validObservation} from './intent.mjs';
const supaBase='https://api.supadata.ai/v1/extract';
function supaKey(env){if(!env.SUPADATA_API_KEY)throw new InputError('リンク解析サービスが未設定です。',503);return env.SUPADATA_API_KEY}
async function supaCall(path,env,body){
 const response=await fetch(supaBase+path,{method:body?'POST':'GET',headers:{'x-api-key':supaKey(env),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw new InputError(response.status===429?'動画解析の利用上限に達しました。時間をおいて再試行してください。':response.status===402?'動画解析のクレジットが不足しています。':response.status===401?'動画解析サービスの認証を確認してください。':response.status===404?'動画または解析結果が見つかりません。':response.status===403?'この動画または解析サービスへのアクセスが制限されています。':'動画解析サービスに接続できませんでした。',[402,429].includes(response.status)?response.status:502);
 return response.json();
}
async function supaSignature(payload,env){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(supaKey(env)),{name:'HMAC',hash:'SHA-256'},false,['sign']);return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(payload))),b=>b.toString(16).padStart(2,'0')).join('')}
export async function startSupadata(link,env){
 let url;try{url=new URL(link)}catch{throw new InputError('動画リンクを確認してください。')}
 const domains=['instagram.com','youtube.com','youtu.be','tiktok.com','facebook.com','fb.watch','x.com','twitter.com'];
 if(url.protocol!=='https:'||url.username||url.password||url.port||!domains.some(d=>url.hostname===d||url.hostname.endsWith('.'+d)))throw new InputError('Instagram・YouTube・TikTok・Facebook・Xの公開リンクを入力してください。');
 if(url.hostname.endsWith('instagram.com'))url.search='';url.hash='';
 const job=await supaCall('',env,{url:url.href,prompt:observationPrompt+' ダンスの場合、足運び・重心・リズム等を具体的に観察。名前が確認できれば根拠とともにcontextに記載し、候補にすぎない場合は候補と明記。ユーザーの目的はまだ決めない。',schema:observationSchema});
 if(typeof job.jobId!=='string'||! /^[a-zA-Z0-9-]{1,100}$/.test(job.jobId))throw new Error('Invalid job');
 const payload=job.jobId+'.'+(Date.now()+3600000);return {pending:true,jobToken:payload+'.'+await supaSignature(payload,env)};
}
export async function pollSupadata(token,env){
 const parts=String(token||'').split('.'),[id,expiry,sig]=parts;
 if(parts.length!==3||!/^[a-zA-Z0-9-]{1,100}$/.test(id)||!/^\d+$/.test(expiry)||Number(expiry)<Date.now()||sig!==await supaSignature(id+'.'+expiry,env))throw new InputError('解析の有効期限が切れました。リンクを再送信してください。',400);
 const job=await supaCall('/'+encodeURIComponent(id),env);
 if(job.status==='completed')return validObservation(job.data);
 if(job.status==='failed')throw new InputError('この動画を読み取れませんでした。公開状態を確認するか、別の動画をお試しください。',422);
 if(!['queued','active'].includes(job.status))throw new Error('Invalid job status');
 return {pending:true,jobToken:token};
}
