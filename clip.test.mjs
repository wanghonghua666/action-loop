import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({});
vm.runInContext(readFileSync('legacy-import.mjs','utf8'),ctx);
test('captions, timestamps, repeated lines and AI output',()=>{
 const rows=ctx.clipSteps('WEBVTT\n1\n00:00:01.000 --> 00:00:03.000\n練習｜15分\n練習｜15分\n2. 発音 (5分)');
 assert.equal(rows.length,2);
 assert.equal(rows[0].minutes,15);
 assert.equal(rows[1].title,'発音');
 assert.equal(rows[1].minutes,5);
});
test('bounds, blank input and formatting',()=>{
 assert.equal(ctx.clipSteps('  ').length,0);
 assert.equal(ctx.clipSteps('試す｜900分')[0].minutes,240);
 assert.equal(ctx.clipSteps('<i>読む</i>')[0].title,'読む');
 assert.equal(ctx.clipSteps(Array.from({length:14},(_,i)=>'task'+i).join('\n')).length,12)
});
test('local sheet uses six evenly spaced frames and releases the URL',async()=>{
 let frames=0,revoked=false;
 const events={};
 const video={duration:60,videoWidth:1080,videoHeight:1920,addEventListener(k,f){events[k]=f},removeEventListener(){},set src(v){events.loadedmetadata()},set currentTime(t){assert.equal(t,5+10*frames);events.seeked()},load(){},removeAttribute(){}};
 Object.assign(ctx,{setTimeout,clearTimeout,URL:{createObjectURL:()=>'blob:test',revokeObjectURL(){revoked=true}},document:{createElement:n=>n==='video'?video:{getContext:()=>({fillRect(){},fillText(){},drawImage(){frames++}}),toDataURL:()=> 'jpeg'}}});
 assert.equal(await ctx.extractSheet({}),'jpeg');assert.equal(frames,6);assert.ok(revoked);
});
