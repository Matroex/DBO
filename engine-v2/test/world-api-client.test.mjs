import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldApi} from '../src/client/world-api.mjs';
test('browser transport sends only command inputs and propagates errors',async()=>{
 const id='11111111-1111-4111-8111-111111111111';let calls=[];
 const api=createWorldApi({baseUrl:'https://example.test/',getToken:()=> 'token',fetchImpl:async(url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>({battle:null})};}});
 await api.status(id);await api.start(id,'forest:group:0,3');await api.settle(id,id);await api.claim(id,id,[0]);
 assert.equal(calls[0].opts.method,'GET');assert.equal(calls[0].opts.body,undefined);
 assert.deepEqual(JSON.parse(calls[1].opts.body),{encounterId:'forest:group:0,3'});
 assert.deepEqual(JSON.parse(calls[3].opts.body),{battleId:id,sell:[0]});
 assert.equal(calls[2].opts.headers.Authorization,'Bearer token');
 await assert.rejects(api.status('bad'),/invalid_character/);
 const fail=createWorldApi({getToken:()=> 'token',fetchImpl:async()=>({ok:false,status:403,json:async()=>({error:'encounter_access_denied'})})});
 await assert.rejects(fail.status(id),/encounter_access_denied/);
});

test('client stop sends no timestamp or reward inputs',async()=>{
 const id='11111111-1111-4111-8111-111111111111';
 const api=createWorldApi({getToken:()=> 'token',fetchImpl:async(url,opts)=>{
  assert.ok(url.endsWith('/world-battle/stop'));
  assert.equal(opts.method,'POST');
  assert.deepEqual(JSON.parse(opts.body),{battleId:id});
  return {ok:true,json:async()=>({battle:{outcome:'stopped'}})};
 }});
 assert.equal((await api.stop(id,id)).battle.outcome,'stopped');
});
