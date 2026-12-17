import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source=readFileSync('public/app.js','utf8');
function fixture(tasks){
 const state={tasks,person:{name:'<test>',birth:'2000-01-02'}};
 const ctx=vm.createContext({state,dayKey:()=>'2026-01-01',esc:s=>String(s).replaceAll('<','&lt;')});
 vm.runInContext(source.slice(source.indexOf('function skillOf(')),ctx);
 return ctx;
}
test('completed effort counts once and undo removes XP',()=>{
 const list=[{title:'楽曲制作',minutes:60,done:true},{title:'料理',minutes:10,done:false}];
 const app=fixture(list);
 assert.equal(app.growth().xp,60);
 assert.equal(app.growth().skills[0][0],'音楽制作');
 assert.equal(app.growth().level,25);
 assert.match(app.lifeHome(list),/&lt;test/);
 list[0].minutes=30000;
 assert.equal(app.growth().level,26);
 list[0].done=false;
 assert.equal(app.growth().xp,0);
});
test('recommend a related task before suggesting a new one',()=>{
 const tasks=[{title:'英語',done:true,goalId:'a'},{id:'b'},{id:'c',goalId:'a'}];
 const app=fixture(tasks);
 assert.match(app.nextStep(tasks),/data-task-open="c"/);
 assert.match(app.nextStep(tasks.slice(0,1)),/例文/);
 assert.equal(app.nextStep([]),'');
});
test('manual skill takes priority over inferred category',()=>{
 const app=fixture([]);
 assert.equal(app.skillOf({title:'友達と料理',skill:'交流'}),'交流');
 assert.equal(app.skillOf({title:'自転車'}),'自転車');
});
test('general XP cannot buy clothes, try-on does not spend, undo hides locked items',()=>{
 const t={title:'コーデを考える',minutes:10,done:false};
 const app=fixture([{title:'英語',minutes:60000,done:true},t]);
 app.commit=change=>{change();return true};
 assert.equal(app.choosePiece('blue'),false);
 assert.equal(app.styleStats().level,0);
 t.done=true;
 assert.equal(app.styleStats().level,1);
 assert.equal(app.choosePiece('blue'),true);
 assert.equal(app.styleStats().balance,60000);
 app.choosePiece('plain');app.choosePiece('blue');
 assert.equal(app.styleStats().balance,60000);
 t.done=false;
 assert.equal(app.styleStats().worn.id,'plain');
 assert.equal(app.choosePiece('blue'),false);
});
test('only deliberate fashion activity earns fashion XP',()=>{
 const app=fixture([]);
 assert.equal(app.skillOf({title:'服を買う'}),'日常生活');
 assert.equal(app.skillOf({title:'古着の着こなし研究'}),'ファッション');
});
