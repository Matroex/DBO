import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWorldCommand,worldCommandHandler} from '../src/battle/world-command-http.mjs';
const id='11111111-1111-4111-8111-111111111111';
test('command contract rejects client reward and damage fields',()=>{
 assert.deepEqual(parseWorldCommand('start',{encounterId:'forest:group:0,3,14'}),{encounterId:'forest:group:0,3,14'});
 for(const x of [{encounterId:'forest:mob:0',gold:100},{encounterId:'forest:mob:0',hp:100}])assert.throws(()=>parseWorldCommand('start',x));
 assert.throws(()=>parseWorldCommand('claim',{battleId:id,sell:[1,1]}));
 assert.throws(()=>parseWorldCommand('settle',{battleId:id,xp:100}));
});
test('command endpoint authenticates and passes only validated inputs',async()=>{
 const path='/api/v1/characters/'+id+'/world-battle/claim';
 const req={method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify({battleId:id,sell:[0]}));}};
 const handler=worldCommandHandler({authenticate:async()=>({id:'owner'})},{claim:async(...args)=>{assert.deepEqual(args,['owner',id,id,[0]]);return {replayed:false,items:[]};}});
 assert.equal((await handler({...req,headers:{}},path)).status,401);
 assert.equal((await handler(req,path)).status,200);
});

test('stop command authenticates and accepts only the battle ID',async()=>{
 assert.deepEqual(parseWorldCommand('stop',{battleId:id}),{battleId:id});
 assert.throws(()=>parseWorldCommand('stop',{battleId:id,stopRequestedAt:0}));
 const path='/api/v1/characters/'+id+'/world-battle/stop';
 const req={method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify({battleId:id}));}};
 const handler=worldCommandHandler({authenticate:async()=>({id:'owner'})},{stop:async(...args)=>{
  assert.deepEqual(args,['owner',id,id]);
  return {id,status:'finished',version:1,state:{status:'finished',outcome:'stopped',hero:{hp:1,ki:2},enemies:[]}};
 }});
 const result=await handler(req,path);
 assert.equal(result.status,200);
 assert.equal(result.body.battle.outcome,'stopped');
});

test('manual bean command accepts only color and operation id, not supplied effects',()=>{
 const input={battleId:id,color:'red',operationId:id};assert.deepEqual(parseWorldCommand('bean',input),input);
 for(const x of [{...input,hp:999},{...input,color:'gold'},{...input,operationId:'invalid'}])assert.throws(()=>parseWorldCommand('bean',x));
});
