import test from 'node:test';import assert from 'node:assert/strict';import {handle} from './worker.mjs';
import {linkPart,extractVideo} from './link-input.mjs';
const req=(path,opts={})=>new Request('https://app.test'+path,opts);
test('configuration endpoint never exposes secret',async()=>{const r=await handle(req('/api/status'),{GEMINI_API_KEY:'secret'});assert.deepEqual(await r.json(),{configured:true,linkConfigured:false})});
test('missing key reports unavailable, no fabricated analysis',async()=>{const r=await handle(req('/api/analyze',{method:'POST',headers:{origin:'https://app.test'}}),{});assert.equal(r.status,503)});
test('cross origin calls blocked before model invocation',async()=>{const r=await handle(req('/api/analyze',{method:'POST',headers:{origin:'https://evil.test'}}),{GEMINI_API_KEY:'x'});assert.equal(r.status,403)});
test('invalid upload rejected',async()=>{const f=new FormData();f.append('video',new Blob(['text'],{type:'text/plain'}),'x.txt');const r=await handle(req('/api/analyze',{method:'POST',headers:{origin:'https://app.test'},body:f}),{GEMINI_API_KEY:'x'});assert.equal(r.status,400)});
const uploadRequest=()=>{const f=new FormData();f.append('video',new Blob(['fixture'],{type:'video/mp4'}),'clip.mp4');return req('/api/analyze',{method:'POST',headers:{origin:'https://app.test'},body:f})};
test('video sent to generateContent with schema, structured result returned',async t=>{t.mock.method(globalThis,'fetch',async(url,opts)=>{assert.match(url,/gemini-3.5-flash-lite:generateContent$/);const body=JSON.parse(opts.body);assert.equal(body.contents[0].parts[0].inlineData.mimeType,'video/mp4');assert.equal(body.generationConfig.responseMimeType,'application/json');return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({title:'学習',summary:'要約',goal:'TOEIC',tasks:[{title:'単語を学ぶ',minutes:10,evidence:'動画由来',timestamp:'00:00'}]})}]}}]})});const r=await handle(uploadRequest(),{GEMINI_API_KEY:'fake-test-key'});assert.equal(r.status,200);assert.equal((await r.json()).tasks[0].minutes,10)});
test('provider busy and quota errors retain actionable status without secret',async t=>{for(const status of [429,503]){const mock=t.mock.method(globalThis,'fetch',async()=>new Response('sensitive-provider-detail',{status}));const r=await handle(uploadRequest(),{GEMINI_API_KEY:'fake-test-key'});assert.equal(r.status,status);assert.doesNotMatch(await r.text(),/sensitive-provider-detail|fake-test-key/);mock.mock.restore()}});
test('malformed model result is rejected',async t=>{t.mock.method(globalThis,'fetch',async()=>Response.json({candidates:[{content:{parts:[{text:'not json'}]}}]}));assert.equal((await handle(uploadRequest(),{GEMINI_API_KEY:'fake-test-key'})).status,502)});
const linkRequest=(url,note='')=>{const f=new FormData();f.append('url',url);f.append('note',note);return req('/api/analyze',{method:'POST',headers:{origin:'https://app.test'},body:f})};
test('YouTube shorts and share links normalize without local file',async()=>{for(const u of ['https://youtu.be/9hE5-98ZeCg?si=test','https://www.youtube.com/shorts/9hE5-98ZeCg'])assert.equal((await linkPart(u)).fileData.fileUri,'https://www.youtube.com/watch?v=9hE5-98ZeCg')});
test('link and optional intent reach Gemini without inventing file bytes',async t=>{t.mock.method(globalThis,'fetch',async(url,opts)=>{const parts=JSON.parse(opts.body).contents[0].parts;assert.ok(parts[0].fileData);assert.match(parts[1].text,/初心者、5分/);assert.equal(parts[0].inlineData,undefined);return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({title:'テスト',summary:'動画',goal:'',tasks:[]})}]}}]})});assert.equal((await handle(linkRequest('https://youtu.be/9hE5-98ZeCg','初心者、5分'),{GEMINI_API_KEY:'fake'})).status,200)});
test('empty optional note is accepted',async t=>{t.mock.method(globalThis,'fetch',async()=>Response.json({candidates:[{content:{parts:[{text:JSON.stringify({title:'テスト',summary:'動画',goal:'',tasks:[]})}]}}]}));assert.equal((await handle(linkRequest('https://youtu.be/9hE5-98ZeCg'),{GEMINI_API_KEY:'fake'})).status,200)});
test('invalid and private URLs fail before any fetch',async t=>{t.mock.method(globalThis,'fetch',()=>{assert.fail('must not fetch')});for(const u of ['http://localhost/a.mp4','https://127.0.0.1/a.mp4','https://[::1]/a.mp4','https://user:pass@example.com/a.mp4','https://youtube.com.evil.test/watch?v=9hE5-98ZeCg','https://www.youtube.com/playlist?list=123'])assert.ok((await handle(linkRequest(u),{GEMINI_API_KEY:'fake'})).status>=400)});
test('Instagram public media bytes are fetched without forwarding Gemini credentials',async t=>{t.mock.method(globalThis,'fetch',async(url,opts)=>{assert.equal(opts.redirect,'manual');assert.equal(opts.headers?.['x-goog-api-key'],undefined);if(url==='https://www.instagram.com/reel/abc/embed/')return new Response('<meta content="https://x.cdninstagram.com/video.mp4?a=1&amp;b=2" property="og:video">');assert.equal(url,'https://x.cdninstagram.com/video.mp4?a=1&b=2');return new Response('video bytes',{headers:{'content-type':'video/mp4'}})});assert.equal((await linkPart('https://instagram.com/reel/abc/?igsh=tracking',{GEMINI_API_KEY:'fake'})).inlineData.data,btoa('video bytes'))});
test('Instagram login page or unexpected media host never becomes a fabricated analysis',async t=>{for(const html of ['<html>Log in</html>','<meta property="og:video" content="https://evil.example/a.mp4">']){const m=t.mock.method(globalThis,'fetch',async()=>new Response(html));await assert.rejects(()=>linkPart('https://instagram.com/reel/abc/'),e=>e.status===422);m.mock.restore()}});
test('oversize memo is rejected',async()=>assert.equal((await handle(linkRequest('https://youtu.be/9hE5-98ZeCg','a'.repeat(1001)),{GEMINI_API_KEY:'fake'})).status,400));

test('nested Instagram embed JSON resolves without evaluating scripts',()=>{const video='https://x.cdninstagram.com/a.mp4?a=1&b=2';const nested=JSON.stringify(JSON.stringify(JSON.stringify({video_url:video})));assert.equal(extractVideo('<script>f('+nested+')</script>'),video)});
test('large Instagram video uses Files API and deletes temporary file after model failure',async t=>{let deleted=false;t.mock.method(globalThis,'fetch',async(url,opts)=>{
 if(url.includes('instagram.com/reel/'))return new Response('<meta property="og:video" content="https://x.cdninstagram.com/clip.mp4">');
 if(url.includes('cdninstagram.com'))return new Response(new Uint8Array(13*1024*1024),{headers:{'content-type':'video/mp4'}});
 if(url==='https://generativelanguage.googleapis.com/upload/v1beta/files')return new Response('',{headers:{'x-goog-upload-url':'https://generativelanguage.googleapis.com/upload/session'}});
 if(url.endsWith('/upload/session'))return Response.json({file:{name:'files/test123',uri:'https://generativelanguage.googleapis.com/v1beta/files/test123',state:'ACTIVE'}});
 if(url.endsWith(':generateContent')){assert.ok(JSON.parse(opts.body).contents[0].parts[0].fileData);assert.equal(JSON.parse(opts.body).contents[0].parts[0]._uploadedFileName,undefined);return new Response('',{status:503})}
 if(opts.method==='DELETE'&&url.endsWith('/files/test123')){deleted=true;return new Response('',{status:200})}assert.fail('unexpected request');
 });const r=await handle(linkRequest('https://instagram.com/reel/abc/'),{GEMINI_API_KEY:'fake'});assert.equal(r.status,503);assert.equal(deleted,true)});
const observation={title:'ダンス',summary:'子供たちが踊る展示映像。',uncertainty:'舞種は未確定。',context:'00:00 子供たちが順番に足のステップを披露。教学ではない。',choices:[{label:'舞種を知りたい',kind:'info'},{label:'入門教程を探す',kind:'search'},{label:'動きを練習する',kind:'plan'}]};
test('Shorts observation without Supadata uses Gemini directly',async t=>{
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.match(url,/generativelanguage/);
  assert.match(options.body,/dQw4w9WgXcQ/);
  return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(observation)}]}}]});
 });
 const f=new FormData();f.append('url','https://www.youtube.com/shorts/dQw4w9WgXcQ');f.append('stage','observe');
 const r=await handle(req('/api/analyze',{method:'POST',headers:{origin:'https://app.test'},body:f}),{GEMINI_API_KEY:'example'});
 assert.equal(r.status,200);assert.equal((await r.json()).title,observation.title);
});
test('optional SocialKit retrieves clips without exposing keys to media host',async t=>{
 let calls=0;
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(++calls%2){
   assert.match(url,/^https:\/\/api\.socialkit\.dev\/(instagram|tiktok)\/download$/);
   assert.equal(opts.headers['x-access-key'],'fixture');
   assert.ok(!opts.body.includes('tracking'));
   return Response.json({success:true,data:{downloadUrl:'https://socialkit-downloads.s3.amazonaws.com/video.mp4?sig=abc'}});
  }
  assert.equal(opts.headers,undefined);assert.equal(opts.redirect,'manual');
  return new Response('clip',{headers:{'content-type':'video/mp4'}});
 });
 for(const url of ['https://www.instagram.com/reel/abc/?tracking=1','https://vm.tiktok.com/abc/']){
  const r=await linkPart(url,{SOCIALKIT_API_KEY:'fixture'});assert.equal(r.inlineData.data,btoa('clip'));
 }
 assert.equal(calls,4);
});
