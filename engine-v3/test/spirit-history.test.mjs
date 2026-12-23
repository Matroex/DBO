import test from 'node:test';
import assert from 'node:assert/strict';
import {settleSpiritJob,SpiritService} from '../src/character/spirit-session.mjs';
const id='11111111-1111-4111-8111-111111111111';
const account='22222222-2222-4222-8222-222222222222';
test('settlement records advancement once and does not repeat completed jobs',async()=>{
 const calls=[];let completed=false;
 const c={query:async(sql,args)=>{
  calls.push({sql,args});
  if(sql.startsWith('SELECT id,revision_id,parameters'))return {rows:completed?[]:[{id,parameters:{processed:0},starts_at:new Date(0),ends_at:new Date(60000),cutoff:new Date(60000)}]};
  if(sql.startsWith('SELECT level,points,bonuses'))return {rows:[{level:1,points:'4',bonuses:{}}]};
  if(sql.startsWith('UPDATE training_jobs'))completed=true;
  return {rows:[]};
 }};
 const result=await settleSpiritJob(c,id,{loadModifiers:async()=>({}),random:()=>0});
 assert.equal(result.status,'completed');
 assert.deepEqual(result.advances,[{level:2,bonus:'stats'}]);
 assert.equal(await settleSpiritJob(c,id,{loadModifiers:async()=>({}),random:()=>0}),null);
 assert.deepEqual(calls.filter(x=>x.sql.startsWith('INSERT INTO character_spirit_advancements')).map(x=>x.args),[[id,2,'stats']]);
});
test('owned spirit status returns durable and imported history',async()=>{
 const calls=[];
 const c={release(){},query:async(sql,args)=>{
  calls.push({sql,args});
  if(sql.startsWith('SELECT id FROM characters'))return {rows:[{id}]};
  if(sql.startsWith('SELECT level,points,bonuses'))return {rows:[{level:3,points:'0',bonuses:{stats:1,attack:1}}]};
  if(sql.includes('FROM legacy_test_spirit_history'))return {rows:[{entries:['LV 2: Wszystkie statystyki +1']}]};
  if(sql.includes('FROM character_spirit_advancements'))return {rows:[{level:3,bonus:'attack'}]};
  return {rows:[]};
 }};
 const service=new SpiritService({connect:async()=>c});
 const result=await service.status(account,id);
 assert.deepEqual(result.history,[{level:3,bonus:'attack'}]);
 assert.deepEqual(result.legacyHistory,['LV 2: Wszystkie statystyki +1']);
 assert.deepEqual(calls.find(x=>x.sql.startsWith('SELECT id FROM characters')).args,[id,account]);
 assert.equal(calls.at(-1).sql,'COMMIT');
});
test('unowned spirit status never reads history',async()=>{
 const calls=[];
 const c={release(){},query:async(sql)=>{calls.push(sql);return {rows:[]};}};
 await assert.rejects(new SpiritService({connect:async()=>c}).status(account,id),/character_missing/);
 assert.equal(calls.some(sql=>sql.includes('history')||sql.includes('advancements')),false);
 assert.equal(calls.at(-1),'ROLLBACK');
});
