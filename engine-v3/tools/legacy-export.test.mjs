import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {legacyQuests,questKeys} from './legacy-quests.mjs';

test('legacy client export preserves editor state per character and unknown pickup claims',async()=>{
 const source=await readFile(new URL('../../js/app.js',import.meta.url),'utf8');
 const start=source.indexOf('const DBI_TEST_SAVE_PREFIXES = [');
 const end=source.indexOf('function dbiDownloadTestExport()',start);
 assert.ok(start>=0&&end>start,'legacy export source boundaries');
 const raw=JSON.stringify({stage:1,kills:312});
 const data=new Map([
  ['dboidle_characters_v1_old',JSON.stringify([{id:'hero-a',name:'Aaa'},{id:'hero-b',name:'Bbb'}])],
  ['dboidle_gm_quest_v1_hero-a_nowy-quest-2',raw],
  ['dboidle_gm_quest_v1_hero-b_nowy-quest-2',JSON.stringify({stage:2,kills:0,won:true})],
  ['dboidle_gm_pickup_v1_hero-a_custom-pickup','1'],
  ['dboidle_gold_v1_hero-a','42'],
  ['dboidle_gm_quest_v1_other_nowy-quest-2',raw]
 ]);
 const localStorage={get length(){return data.size;},key:i=>[...data.keys()][i]??null,getItem:k=>data.get(k)??null};
 const result=runInNewContext(source.slice(start,end)+'\ndbiBuildTestExport()',{
  localStorage,catalog:[],dbiRankRead:(key,fallback)=>JSON.parse(data.get(key)??JSON.stringify(fallback))
 });
 const [a,b]=result.accounts[0].characters;
 assert.deepEqual(JSON.parse(a.save.dboidle_gm_quest_v1_),{'nowy-quest-2':raw});
 assert.deepEqual(JSON.parse(b.save.dboidle_gm_quest_v1_),{'nowy-quest-2':JSON.stringify({stage:2,kills:0,won:true})});
 assert.deepEqual(JSON.parse(a.save.dboidle_gm_pickup_v1_),{'custom-pickup':'1'});
 assert.equal(b.save.dboidle_gm_pickup_v1_,undefined);
 assert.equal(a.save.dboidle_gold_v1_,'42');
});

test('all four editor quest mappings use actual repository definitions and retain pending victories',async()=>{
 const pack=JSON.parse(await readFile(new URL('../../data/gm-world-published.json',import.meta.url),'utf8'));
 const defs=pack.quests.map(q=>({kind:'quest',id:q.id,data:q}));
 const json=JSON.stringify,k=questKeys;
 const shape=(id,requirements)=>({kind:'quest',id,data:{steps:requirements.map(([requirement,count=1])=>({requirement,count}))}});
 defs.push(shape('central-forest-woodcutter',[['none'],['story'],['none'],['none']]),shape('high-tower-journey',[['none'],['story'],['none'],['none'],['none'],['story'],['none'],['none'],['none'],['none'],['climb'],['none'],['none'],['climb'],['none'],['climb'],['none'],['item'],['level',35],['story'],['none']]),shape('north-journey',[['none'],['none'],['none'],['item'],['none'],['none'],['kill',200],['none'],['story'],['none'],['story'],['story'],['none'],['item'],['none'],['level',50]]),shape('mountain-town-journey',[['story'],['none'],['none'],['level',60],['none']]));
 const save={[k.woodcutter]:json({stage:4,won:true,rewarded:true}),[k.tower]:json({stage:21,cleared:false,version:3}),[k.north]:json({stage:16,kills:0,won:false}),[k.town]:json({stage:5,won:true}),[k.editor]:json({
  'pierwsza-podroz-kontynuacja':json({stage:14,kills:0}),
  'nowy-quest-2':json({stage:1,kills:312}),
  'nowy-quest-3':json({stage:5,kills:0}),
  'nowy-quest-4':json({stage:7,kills:0,won:true})
 })};
 const result=legacyQuests(save,defs,{techniques:[]}).slice(-4);
 assert.deepEqual(result.map(q=>[q.id,q.stepIndex,q.completed]),[['pierwsza-podroz-kontynuacja',14,true],['nowy-quest-2',1,false],['nowy-quest-3',5,false],['nowy-quest-4',7,false]]);
 assert.equal(result[0].counters[9],1000);
 assert.equal(result[1].counters[1],312);
 assert.deepEqual(result[3].counters,{5:1,6:1,7:1});
});
