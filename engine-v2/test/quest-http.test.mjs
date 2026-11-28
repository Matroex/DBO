import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {questHandler} from '../src/content/quest-http.mjs';

const id='11111111-1111-4111-8111-111111111111';
const base='/api/v1/characters/'+id+'/quests';
const token='a'.repeat(43);
function request(method,body,authorized=true){
 const req=Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]);
 req.method=method;
 req.headers={'content-type':'application/json',authorization:authorized?'Bearer '+token:''};
 return req;
}
function fixture(){
 const calls=[];
 const auth={authenticate:async t=>t===token?{id:'account'}:null};
 const service={};
 for(const action of ['list','start','claim','fight'])service[action]=async(...args)=>{calls.push([action,...args]);return {step_index:0};};
 return {calls,service,handle:questHandler(auth,service)};
}
test('quest endpoints require authentication before accessing progress',async()=>{
 const {handle,calls}=fixture();
 for(const [method,path,body] of [['GET',base],['POST',base+'/start',{questId:'first'}],['POST',base+'/claim',{questId:'first',expectedStep:0}]]){
  assert.equal((await handle(request(method,body,false),path)).status,401);
 }
 assert.deepEqual(calls,[]);
});
test('quest claims reject client supplied rewards, counters and invalid step numbers',async()=>{
 const {handle,calls}=fixture();
 for(const body of [{questId:'first',expectedStep:0,rewards:[]},{questId:'first',expectedStep:0,counter:10},{questId:'first',expectedStep:-1},{questId:'first',expectedStep:500},{questId:'first',expectedStep:0.5},{questId:'first'},{questId:'../first',expectedStep:0}]){
  assert.equal((await handle(request('POST',body),base+'/claim')).status,400);
 }
 assert.deepEqual(calls,[]);
});
test('valid claims forward authenticated account, character and expected step only',async()=>{
 const {handle,calls}=fixture();
 const result=await handle(request('POST',{questId:'first',expectedStep:2}),base+'/claim');
 assert.equal(result.status,200);
 assert.deepEqual(calls,[['claim','account',id,'first',2]]);
});
test('quest conflicts and unsupported legacy mechanics return explicit errors',async()=>{
 const {handle,service}=fixture();
 for(const [error,status] of [['quest_step_conflict',409],['quest_requirement_unmet',409],['quest_busy',409],['quest_wrong_map',409],['quest_step_unsupported',503],['quest_reward_unsupported',503],['quest_requirement_unsupported',503],['character_missing',404]]){
  service.claim=async()=>{throw Error(error);};
  assert.deepEqual(await handle(request('POST',{questId:'first',expectedStep:0}),base+'/claim'),{status,body:{error}});
 }
});

test('story fight accepts only quest identity and expected step',async()=>{
 const {handle,calls}=fixture();
 for(const body of [{questId:'first',expectedStep:0,outcome:'win'},{questId:'first',expectedStep:0,player:{}},{questId:'first'},{questId:'first',expectedStep:-1}])assert.equal((await handle(request('POST',body),base+'/fight')).status,400);
 assert.equal((await handle(request('POST',{questId:'first',expectedStep:0},false),base+'/fight')).status,401);
 assert.deepEqual(calls,[]);
 assert.deepEqual(await handle(request('POST',{questId:'first',expectedStep:0}),base+'/fight'),{status:200,body:{battle:{step_index:0}}});
 assert.deepEqual(calls,[['fight','account',id,'first',0]]);
});
