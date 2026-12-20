import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {trainingReward,trainingAttributes,trainingKeyValue,legacyTrainingRules,validateTrainingRules} from '../src/character/training.mjs';
import {trainingHandler} from '../src/character/training-http.mjs';
test('base value is 5 × level plus 50 for every full 25 levels',()=>{
 for(const attr of trainingAttributes){
  assert.deepEqual([1,24,25,49,50,99,100,199,200,500].map(level=>trainingReward(attr,1,level)),[5,120,175,295,350,645,700,1345,1400,3500]);
 }
 assert.deepEqual([0,24,25,49,50,99,100,500].map(trainingKeyValue),[0,0,50,50,100,150,200,1000]);
});
test('training reward is base for 1 h and base × hours^1.2 for longer sessions',()=>{
 // Bazowa 10 (ki, poziom 2): 1 h = 10, 2 h = ceil(10 × 2^1.2) = 23, 12 h = ceil(10 × 12^1.2) = 198.
 assert.deepEqual([1,2,3,4,5,6,12].map(h=>trainingReward('ki',h,2)),[10,23,38,53,69,86,198]);
 assert.equal(trainingReward('ki',6,1),43);
 assert.equal(trainingReward('strength',3,100,{skillBase:5,smithBase:5,spirit:2,gearBase:3,chipBase:1,guild:5,skillResult:2,smithResult:5,gearResult:3}),3508);
 // Premia z butów PvP liczy się od już zaokrąglonej nagrody.
 assert.equal(trainingReward('ki',6,2,{bootResult:10}),94);
});
test('invalid training inputs fail closed',()=>{
 for(const args of [['gold',1,1],['ki',0,1],['ki',13,1],['ki',1,0],['ki',1,1.5],['ki',1,1,{gearBase:Infinity}]])assert.throws(()=>trainingReward(...args));
});
const id='11111111-1111-4111-8111-111111111111',jobId='22222222-2222-4222-8222-222222222222',base='/api/v1/characters/'+id+'/training';
function req(method,body,authorized=true){
 const stream=Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]);
 stream.method=method;stream.headers={'content-type':'application/json',authorization:authorized?'Bearer '+'a'.repeat(43):''};return stream;
}
function fixture(){
 const calls=[],service={};
 for(const method of ['start','status','finish'])service[method]=async(...args)=>{calls.push([method,...args]);return {id:jobId};};
 return {calls,service,handle:trainingHandler({authenticate:async()=>({id:'account'})},service)};
}
test('training API rejects forged reward, time and ownership fields',async()=>{
 const {handle,calls}=fixture();
 for(const body of [{attribute:'ki',hours:1,reward:9999},{attribute:'ki',hours:1,accountId:'other'},{attribute:'ki',hours:1,endsAt:0},{attribute:'ki',hours:'1'},{attribute:'gold',hours:1}]){
  assert.equal((await handle(req('POST',body),base+'/start')).status,400);
 }
 assert.equal((await handle(req('POST',{jobId,reward:9999}),base+'/claim')).status,400);
 assert.equal((await handle(req('POST',{attribute:'ki',hours:1},false),base+'/start')).status,401);
 assert.deepEqual(calls,[]);
});
test('training API forwards only server authorized identity and permitted inputs',async()=>{
 const {handle,calls}=fixture();
 assert.equal((await handle(req('GET'),base)).status,200);
 assert.equal((await handle(req('POST',{attribute:'ki',hours:6}),base+'/start')).status,200);
 assert.equal((await handle(req('POST',{jobId}),base+'/claim')).status,200);
 assert.equal((await handle(req('POST',{jobId}),base+'/cancel')).status,200);
 assert.deepEqual(calls,[['status','account',id],['start','account',id,'ki',6],['finish','account',id,jobId,{cancel:false}],['finish','account',id,jobId,{cancel:true}]]);
});
test('premature claim and completed cancellation report conflicts',async()=>{
 const {handle,service}=fixture();
 for(const error of ['training_not_ready','training_ready','training_busy']){
  service.finish=async()=>{throw Error(error);};
  assert.deepEqual(await handle(req('POST',{jobId}),base+'/claim'),{status:409,body:{error}});
 }
});

test('training rules preserve defaults and allow independently edited base and hourly growth',()=>{
 assert.equal(trainingReward('strength',3,100,{},legacyTrainingRules),2617);
 assert.equal(trainingReward('strength',2,100,{}, {...legacyTrainingRules,bodyBase:10,hourMultiplier:2}),2840);
 assert.equal(trainingReward('ki',1,100,{}, {...legacyTrainingRules,levelFactor:2}),400);
 assert.throws(()=>validateTrainingRules({...legacyTrainingRules,hourMultiplier:0}),/invalid_content_definition/);
});

test('training preview accepts only the attribute and duration and forwards authenticated identity',async()=>{
 const {handle,service,calls}=fixture();
 service.preview=async(...args)=>{calls.push(args);return {reward:123};};
 assert.deepEqual(await handle(req('POST',{attribute:'ki',hours:2}),base+'/preview'),{status:200,body:{preview:{reward:123}}});
 assert.equal((await handle(req('POST',{attribute:'ki',hours:2,reward:999}),base+'/preview')).status,400);
 assert.deepEqual(calls,[['account',id,'ki',2]]);
});
