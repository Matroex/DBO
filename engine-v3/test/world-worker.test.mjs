import test from 'node:test';
import assert from 'node:assert/strict';
import {settleStaleWorldBattles} from '../src/battle/world-worker.mjs';

test('stale battles get one batch each and one failure does not stop the others',async()=>{
 const rows=[{id:'broken',character_id:'c0',account_id:'a'},{id:'long',character_id:'c1',account_id:'a'},{id:'done',character_id:'c2',account_id:'a'},{id:'fresh',character_id:'c3',account_id:'a'}];
 const settled=[],errors=[];let cutoff;
 const pool={query:async(sql,[value])=>{cutoff=value;return {rows};}};
 const service={settle:async(account,character,id)=>{
  settled.push(id);
  if(id==='broken')throw Error('boom');
  if(id==='long')return {status:'running',state:{processedThrough:1000}};
  return id==='done'?{status:'finished',state:{processedThrough:1000}}:{status:'running',state:{processedThrough:100000}};
 }};
 const behind=await settleStaleWorldBattles(pool,service,{now:()=>100000,onError:(e,row)=>errors.push(row.id)});
 assert.equal(cutoff,90000);
 assert.deepEqual(settled,['broken','long','done','fresh']);
 assert.deepEqual(errors,['broken']);
 assert.equal(behind,1);
});
