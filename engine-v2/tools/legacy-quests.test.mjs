import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyQuests,questKeys as k,persistLegacyQuests} from '../tools/legacy-quests.mjs';
const def=(id,requirements)=>({kind:'quest',id,data:{steps:requirements.map(([requirement,count=1])=>({requirement,count}))}});
const defs=[def('lagoon-training-dummies',[['none'],['kill',10]]),def('lagoon-white-belt',[['none'],['white-belt'],['none'],['none']]),def('island-krillin',[['story'],['none']]),def('island-master-training',[['none'],['kill',20],['none'],['quest-victory'],['none'],['level',5]]),def('mountain-roshi',[['level',20],['none'],['none'],['level',25]]),def('stadium-first-tournament',[['none'],['story'],['story'],['story'],['none'],['item']])];
const progress={techniques:[{id:'fala_uderzeniowa'}]},json=JSON.stringify;
test('starter quest stages and pending belt reward migrate without granting rewards',async()=>{
 const q=legacyQuests({[k.lagoon]:json({state:'completed',kills:10}),[k.belt]:json({state:'dialog'})},defs,progress);
 assert.deepEqual(q,[{id:'lagoon-training-dummies',stepIndex:2,completed:true,counters:{1:10}},{id:'lagoon-white-belt',stepIndex:2,completed:false,counters:{}}]);
 const calls=[];await persistLegacyQuests({query:async(...a)=>calls.push(a)},'hero','rev',q);
 assert.equal(calls.filter(([sql])=>sql.includes('step_claims')).length,4);
 assert.ok(calls.every(([sql])=>sql.startsWith('INSERT INTO character_quest_')));
});
test('combined master chain retains Krillin victory before his reward and partial student counters',()=>{
 const q=legacyQuests({[k.krillin]:json({state:'won'}),[k.students]:json({state:'completed',kills:20}),[k.master]:'completed',[k.camp]:'accepted'},defs,progress);
 assert.equal(q[0].stepIndex,1);assert.deepEqual(q[0].counters,{0:1});assert.equal(q[1].stepIndex,5);
});
test('stadium pending wins stay claimable and incomplete or conflicting states are rejected',()=>{
 const q=legacyQuests({[k.stadium]:json({stage:2,wins:{Giran:true,Nam:true}})},defs,progress);
 assert.deepEqual(q[0].counters,{1:1,2:1});assert.equal(q[0].stepIndex,2);
 for(const save of [{[k.stadium]:json({stage:3,wins:{Giran:true}})},{[k.lagoon]:json({state:'completed',kills:2})},{[k.belt]:json({state:'completed'})},{[k.mountain]:json({stage:5})}])assert.throws(()=>legacyQuests(save,defs,progress),/legacy_quest_mapping_invalid/);
});
