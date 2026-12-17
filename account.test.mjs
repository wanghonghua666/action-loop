import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from './worker.mjs';
test('anonymous, cross-origin and wrong account writes fail closed',async()=>{
 const call=(headers)=>handle(new Request('https://app.test/api/account',{method:'PUT',headers:{'content-type':'application/json',...headers},body:JSON.stringify({owner:'b'})}),{DB:{}});
 assert.equal((await call({})).status,401);
 assert.equal((await call({'oai-authenticated-user-id':'a',origin:'https://other.test'})).status,403);
 assert.equal((await call({'oai-authenticated-user-id':'a',origin:'https://app.test'})).status,403);
});
