import http from 'node:http';import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {loadEnvFile} from 'node:process';
try{loadEnvFile('.env.local')}catch(e){if(e.code!=='ENOENT')throw e}
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
const keys = {};
if (process.stdin.isTTY && process.stdout.isTTY) {
  const muted = new Writable({write(_chunk, _encoding, done) { done(); }});
  const rl = createInterface({input: process.stdin, output: muted, terminal: true, historySize: 0});
  rl.on('SIGINT', () => rl.close());
  try {
    for (const name of ['GEMINI_API_KEY', 'SOCIALKIT_API_KEY']) {
      if (process.env[name] && !process.argv.includes('--prompt')) continue;
      process.stdout.write(name + ' (hidden, Enter to skip): ');
      const value = (await rl.question('')).trim();
      process.stdout.write('\n');
      if (value) keys[name] = value;
    }
  } finally {
    rl.close();
    muted.end();
  }
}
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(await readFile('drizzle/0000_accounts.sql','utf8'));
const DB={prepare(sql){return {bind(...args){const stmt=sqlite.prepare(sql);return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}}}}};
const {default:worker}=await import('./dist/server/index.js');
http.createServer(async(req,res)=>{try{if(!['127.0.0.1:4173','localhost:4173'].includes(req.headers.host)){res.writeHead(403);res.end();return}
const chunks=[];for await(const c of req)chunks.push(c);const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:{...req.headers,"oai-authenticated-user-id":"local-dev"},...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});const r=await worker.fetch(request,{...process.env,...keys,DB});res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch{res.writeHead(500);res.end('Server error')}}).listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173'));
