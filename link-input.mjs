// Public media URLs only. User URLs are not fetched by our server except for
// canonical Instagram post pages on the exact, fixed host below.
export class InputError extends Error {constructor(message,status=400){super(message);this.status=status}}
export function publicUrl(value){
 let u;try{u=new URL(value)}catch{throw new InputError('有効な動画リンクを入力してください。')}
 if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')||u.hostname.includes(':')||/^\d+(\.\d+){3}$/.test(u.hostname)||/\.(localhost|local|internal|test|invalid)$/.test(u.hostname))throw new InputError('公開されたHTTPSの動画リンクを入力してください。');
 return u;
}
const remotePart=(uri,mimeType='video/mp4')=>({fileData:{fileUri:uri,mimeType}});
export function extractVideo(html,depth=0){
 for(const tag of html.match(/<meta\b[^>]*>/gi)||[]){const attrs={};for(const m of tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs))attrs[m[1].toLowerCase()]=m[3];if(/^og:video(?::(?:url|secure_url))?$/.test(attrs.property||'')&&attrs.content)return attrs.content.replaceAll('&amp;','&').replaceAll('&#38;','&')}
 const direct=html.match(/"video_url"\s*:\s*("(?:[^"\\]|\\.)*")/);if(direct)try{return JSON.parse(direct[1])}catch{}
 if(depth<4)for(const m of html.matchAll(/"(?:[^"\\]|\\.)*"/g)){if(!m[0].includes('video_url'))continue;try{const decoded=JSON.parse(m[0]);const result=extractVideo(decoded,depth+1);if(result)return result}catch{}}
 return '';
}
export async function linkPart(value,env={}){
 const u=publicUrl(value),host=u.hostname;
 if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(host)){
  const id=host==='youtu.be'?u.pathname.slice(1):u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
  if(!/^[A-Za-z0-9_-]{11}$/.test(id||''))throw new InputError('YouTubeの動画ページまたはShortsのリンクを入力してください。');
  return remotePart('https://www.youtube.com/watch?v='+id);
 }
 if(env.SOCIALKIT_API_KEY){
  const ig=['instagram.com','www.instagram.com','m.instagram.com'].includes(host)&&/^\/(reels?|p|tv)\/[A-Za-z0-9_-]+\/?$/.test(u.pathname);
  const tt=['tiktok.com','www.tiktok.com','vm.tiktok.com','vt.tiktok.com','m.tiktok.com'].includes(host)&&u.pathname.length>1;
  if(ig||tt){
   const platform=ig?'instagram':'tiktok';
   const failure='動画を取得できませんでした。公開リンクまたは動画ファイルをお試しください。';
   const reply=await fetch('https://api.socialkit.dev/'+platform+'/download',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(45000),
    headers:{'content-type':'application/json','x-access-key':env.SOCIALKIT_API_KEY},
    body:JSON.stringify({url:u.origin+u.pathname,format:'mp4',quality:'720p'})
   });
   if(!reply.ok)throw new InputError(failure,reply.status===429?429:502);
   const result=await reply.json();
   if(!result.success||!result.data?.downloadUrl)throw new InputError(failure,422);
   const video=publicUrl(result.data.downloadUrl);
   if(!/^socialkit-downloads\.s3(?:\.[a-z0-9-]+)?\.amazonaws\.com$/.test(video.hostname))throw new InputError(failure,422);
   return readClipBytes(video,env,failure);
  }
 }
 if(['instagram.com','www.instagram.com','m.instagram.com'].includes(host)){
  const post=u.pathname.match(/^\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)\/?$/);
  if(!post)throw new InputError('Instagramのリールまたは投稿のリンクを入力してください。');
  const failure='Instagramから動画を取得できませんでした。ログイン制限などにより、この投稿はリンク解析できません。公開YouTubeリンクを使うか、動画ファイルを選んでください。';
  const r=await fetch('https://www.instagram.com/'+(post[1]==='reels'?'reel':post[1])+'/'+post[2]+'/embed/',{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{Accept:'text/html'}});
  if(!r.ok||!r.body)throw new InputError(failure,422);
  const reader=r.body.getReader();let size=0;const chunks=[];try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>2*1024*1024)throw new InputError(failure,422);chunks.push(value)}}finally{await reader.cancel()}
  const html=new TextDecoder().decode(await new Blob(chunks).arrayBuffer());const media=extractVideo(html);
  if(!media)throw new InputError(failure,422);
  let video;try{video=publicUrl(media)}catch{throw new InputError(failure,422)}
  if(!['cdninstagram.com','fbcdn.net'].some(d=>video.hostname===d||video.hostname.endsWith('.'+d)))throw new InputError(failure,422);
  // Instagram CDN URLs can be short-lived or restricted to the fetching region.
  // Read the actual video here, then send its bytes to Gemini instead of asking
  // Google to reopen that temporary URL from another region.
  return readClipBytes(video,env,failure);
 }
 const ext=u.pathname.match(/\.(mp4|webm|mov)$/i)?.[1]?.toLowerCase();
 if(ext)return remotePart(u.href,ext==='webm'?'video/webm':ext==='mov'?'video/quicktime':'video/mp4');
 throw new InputError('このサイトの共有リンクにはまだ対応していません。YouTube・Shorts、公開Instagram投稿、または動画ファイルへの直接リンクを入力してください。',422);
}
async function uploadForGemini(blob,mimeType,env){
 const fail=()=>new InputError('動画の準備が完了しませんでした。少し待って再試行してください。',502);
 const headers={'x-goog-api-key':env.GEMINI_API_KEY};
 const start=await fetch('https://generativelanguage.googleapis.com/upload/v1beta/files',{method:'POST',headers:{...headers,'Content-Type':'application/json','X-Goog-Upload-Protocol':'resumable','X-Goog-Upload-Command':'start','X-Goog-Upload-Header-Content-Length':String(blob.size),'X-Goog-Upload-Header-Content-Type':mimeType},body:JSON.stringify({file:{display_name:'Action Loop video'}}),signal:AbortSignal.timeout(20000)});
 if(!start.ok)throw fail();const uploadUrl=start.headers.get('x-goog-upload-url');let parsed;try{parsed=new URL(uploadUrl)}catch{throw fail()}
 if(parsed.protocol!=='https:'||parsed.hostname!=='generativelanguage.googleapis.com')throw fail();
 const uploaded=await fetch(uploadUrl,{method:'POST',headers:{'Content-Type':mimeType,'X-Goog-Upload-Offset':'0','X-Goog-Upload-Command':'upload, finalize'},body:blob,signal:AbortSignal.timeout(40000)});
 if(!uploaded.ok)throw fail();let file=(await uploaded.json()).file;
 if(!/^files\/[A-Za-z0-9_-]+$/.test(file?.name||''))throw fail();const name=file.name;
 try{for(let i=0;file.state==='PROCESSING'&&i<20;i++){await new Promise(resolve=>setTimeout(resolve,1500));const r=await fetch('https://generativelanguage.googleapis.com/v1beta/'+name,{headers,signal:AbortSignal.timeout(10000)});if(!r.ok)throw fail();file=await r.json()}
 if(file.state!=='ACTIVE'||!file.uri)throw fail();return {fileData:{fileUri:file.uri,mimeType},_uploadedFileName:name};
 }catch(e){await removeGeminiFile(name,env);throw e}
}
export async function removeGeminiFile(name,env){if(!/^files\/[A-Za-z0-9_-]+$/.test(name||''))return;try{await fetch('https://generativelanguage.googleapis.com/v1beta/'+name,{method:'DELETE',headers:{'x-goog-api-key':env.GEMINI_API_KEY},signal:AbortSignal.timeout(10000)})}catch{}}

async function readClipBytes(video,env,failure){
  const clip=await fetch(video.href,{redirect:'manual',signal:AbortSignal.timeout(25000)});
  if(!clip.ok||!clip.body)throw new InputError(failure,422);
  const type=(clip.headers.get('content-type')||'').split(';')[0];
  if(!['video/mp4','video/webm','video/quicktime','application/octet-stream'].includes(type))throw new InputError(failure,422);
  const cap=50*1024*1024;if(Number(clip.headers.get('content-length'))>cap)throw new InputError('リンク先の動画は50MB以内にしてください。',413);
  const stream=clip.body.getReader();let length=0;const pieces=[];try{while(true){const {value,done}=await stream.read();if(done)break;length+=value.length;if(length>cap)throw new InputError('リンク先の動画は50MB以内にしてください。',413);pieces.push(value)}}finally{await stream.cancel()}
  if(!length)throw new InputError(failure,422);
  if(length>12*1024*1024)return uploadForGemini(new Blob(pieces),type==='application/octet-stream'?'video/mp4':type,env);
  const bytes=new Uint8Array(await new Blob(pieces).arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {inlineData:{data:btoa(binary),mimeType:type==='application/octet-stream'?'video/mp4':type}};
}
