import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyQuests,questKeys as k,persistLegacyQuests,legacyQuestBonuses,legacyPickupClaims,persistLegacyPickupClaims,legacyEditorPickupClaims} from '../tools/legacy-quests.mjs';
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

test('forest chapters retain spiritual unlock, partial mob kills and pending item exchange',()=>{
 const extra=[...defs,def('forest-roshi',[['item'],['spirit-point'],['kill',30],['level',10]]),def('forest-bulma',[['none'],['item',7],['none']])];
 const q=legacyQuests({[k.forestRoshi]:json({stage:2,kills:17}),[k.forestBulma]:json({stage:2})},extra,{...progress,spirit:{level:2,points:0}});
 assert.deepEqual(q.map(x=>[x.id,x.stepIndex,x.counters]),[['forest-roshi',2,{2:17}],['forest-bulma',2,{}]]);
 assert.throws(()=>legacyQuests({[k.forestRoshi]:json({stage:2,kills:17})},extra,progress),/legacy_quest_mapping_invalid/);
});
test('wanderer permanent defense is preserved once; woodcutter keeps unclaimed victory',()=>{
 const extra=[...defs,def('mountain-wanderer',[['none'],['kill',50],['none'],['item']]),def('central-forest-woodcutter',[['none'],['story'],['none'],['none']])];
 const q=legacyQuests({[k.wanderer]:json({state:'bean-completed',kills:50}),[k.woodcutter]:json({stage:1,won:true,rewarded:false})},extra,progress);
 assert.deepEqual(q.map(x=>[x.id,x.stepIndex,x.counters]),[['mountain-wanderer',4,{1:50}],['central-forest-woodcutter',1,{1:1}]]);
 const character={stats:{questDefenseBonus:50},questRewards:{'mountain-wanderer-stats-v1':true,'mountain-wanderer-defense-v1':true}};
 assert.deepEqual(legacyQuestBonuses(character,q),{questDefenseBonus:50});
 assert.throws(()=>legacyQuestBonuses({...character,stats:{questDefenseBonus:51}},q),/legacy_quest_mapping_invalid/);
 assert.throws(()=>legacyQuestBonuses({...character,questRewards:{unknown:true}},q),/legacy_quest_mapping_invalid/);
});

test('advanced chapters restore completed fights and climbs without repeating rewards',()=>{
 const extra=[...defs,def('central-forest-woodcutter',[['none'],['story'],['none'],['none']]),def('high-tower-journey',[['none'],['story'],['none'],['none'],['none'],['story'],['none'],['none'],['none'],['none'],['climb'],['none'],['none'],['climb'],['none'],['climb'],['none'],['item'],['level',35],['story'],['none']]),def('north-journey',[['none'],['none'],['none'],['item'],['none'],['none'],['kill',200],['none'],['story'],['none'],['story'],['story'],['none'],['item'],['none'],['level',50]]),def('mountain-town-journey',[['story'],['none'],['none'],['level',60],['none']])];
 const save={[k.woodcutter]:json({stage:4,won:true,rewarded:true}),[k.tower]:json({stage:13,cleared:true,version:3})};
 const q=legacyQuests(save,extra,progress);
 assert.deepEqual(q.at(-1).counters,{1:1,5:1,10:1,13:1});
 assert.deepEqual(legacyQuestBonuses({stats:{questMaxHp:-20,questAttackSpeedPct:10}},q),{questMaxHp:-20,questAttackSpeedPct:10});
 save[k.tower]=json({stage:21,cleared:false,version:3});save[k.north]=json({stage:16,kills:0,won:false});save[k.town]=json({stage:0,won:true});
 const all=legacyQuests(save,extra,progress);assert.equal(all.at(-1).stepIndex,0);assert.deepEqual(all.at(-1).counters,{0:1});
 assert.deepEqual(legacyQuestBonuses({stats:{questMaxHp:30,questAttackSpeedPct:10,questDefenseBonus:100}},all),{questDefenseBonus:100,questMaxHp:30,questAttackSpeedPct:10});
});
test('side quests retain boss victory and completed kill counters',()=>{
 const extra=[...defs,def('central-forest-fisherman',[['none'],['kill',100],['boss'],['item']]),def('north-forester',[['none'],['kill',100],['kill',200],['kill',500],['none']])];
 const q=legacyQuests({[k.fisherman]:json({stage:2,kills:100,bossKills:1}),[k.hunt]:json({stage:3,kills:125,won:false})},extra,progress);
 assert.deepEqual(q.map(x=>x.counters),[{1:100,2:1},{1:100,2:200,3:125}]);
});

const editorDefs=[
 def('nowy-quest-2',[['level',65],['kill',1000],['story'],['none']]),
 def('nowy-quest-3',[['item',50],['item',20],['item',50],['item',50],['upgrade'],['none']])
];
test('editor quest import retains partially completed hunts and unclaimed victories',async()=>{
 const save={[k.editor]:json({'nowy-quest-2':json({stage:2,kills:0,won:true}),'nowy-quest-3':json({stage:4,kills:0})})};
 const q=legacyQuests(save,editorDefs,progress);
 assert.deepEqual(q,[{id:'nowy-quest-2',stepIndex:2,completed:false,counters:{1:1000,2:1}},{id:'nowy-quest-3',stepIndex:4,completed:false,counters:{}}]);
 assert.deepEqual(legacyQuestBonuses({stats:{},questRewards:{'gm-quest:nowy-quest-2:1':true}},q),{});
 const calls=[];await persistLegacyQuests({query:async(...a)=>calls.push(a)},'hero','rev',q);
 assert.equal(calls.filter(([sql])=>sql.includes('step_claims')).length,6);
 assert.ok(calls.every(([sql])=>sql.startsWith('INSERT INTO character_quest_')));
 save[k.editor]=json({'nowy-quest-2':json({stage:1,kills:321})});
 assert.deepEqual(legacyQuests(save,editorDefs,progress)[0].counters,{1:321});
});
test('editor quest import rejects unknown, altered, or unsupported state instead of resetting it',()=>{
 for(const value of [
  {'custom-quest':json({stage:1,kills:0})},
  {'nowy-quest-2':json({stage:1,kills:1001})},
  {'nowy-quest-2':json({stage:1,kills:0,won:true})},
  {'nowy-quest-2':json({stage:1,kills:0,accepted:true})},
  {'nowy-quest-2':json({stage:5,kills:0})}
 ])assert.throws(()=>legacyQuests({[k.editor]:json(value)},editorDefs,progress),/legacy_quest_mapping_invalid/);
 assert.throws(()=>legacyQuests({[k.editor]:json({'nowy-quest-2':json({stage:1,kills:0})})},[def('nowy-quest-2',[['level',65],['kill',999],['story'],['none']])],progress),/legacy_quest_mapping_invalid/);
});

test('native north pickup receipt prevents a second reward and keeps the pending hand-in',async()=>{
 const pickup={id:'north-pickup-ball',mapId:'mountainLake',itemId:'quest-three-star-ball',x:720,y:784,amount:1,when:'accepted',questId:'north-journey',stage:3};
 const definitions=[{kind:'pickup',id:pickup.id,data:pickup},{kind:'item',id:pickup.itemId,data:{}}];
 const q=stepIndex=>[{id:'north-journey',stepIndex,counters:{}}];
 const flag='high-tower-journey-north-pickup-ball';
 const hero={questRewards:{[flag]:true}};
 const save={dboidle_inventory_v1_:json([pickup.itemId])};
 assert.deepEqual(legacyPickupClaims(hero,q(3),definitions,save),[pickup.id]);
 assert.deepEqual(legacyPickupClaims({},q(3),definitions,{}),[]);
 assert.deepEqual(legacyPickupClaims({},q(4),definitions,{}),[pickup.id]);
 assert.throws(()=>legacyPickupClaims(hero,q(2),definitions,save),/legacy_quest_mapping_invalid/);
 assert.throws(()=>legacyPickupClaims(hero,q(3),definitions,{}),/legacy_quest_mapping_invalid/);
 assert.throws(()=>legacyPickupClaims({},q(3),definitions,save),/legacy_quest_mapping_invalid/);
 assert.throws(()=>legacyPickupClaims(hero,q(3),[],save),/legacy_quest_mapping_invalid/);
 assert.throws(()=>legacyPickupClaims(hero,q(3),[{...definitions[0],data:{...pickup,amount:2}},definitions[1]],save),/legacy_quest_mapping_invalid/);
 const calls=[];await persistLegacyPickupClaims({query:async(...a)=>calls.push(a)},'hero','rev',[pickup.id]);
 assert.deepEqual(calls,[['INSERT INTO character_map_pickup_claims(character_id,pickup_id,revision_id) VALUES($1,$2,$3)',['hero',pickup.id,'rev']]]);
});

test('editor pickup receipts preserve acceptance and prevent repeated collection without granting items',()=>{
 const pickup=(id,when,stage)=>({kind:'pickup',id,data:{id,mapId:'armyBase',itemId:'material',x:10,y:20,amount:2,when,...(when==='always'?{}:{questId:'nowy-quest-2',stage})}});
 const definitions=[...editorDefs,{kind:'item',id:'material',data:{}},pickup('start-pickup','accepted',0),pickup('after-pickup','after',0),pickup('always-pickup','always'),pickup('complete-pickup','complete')];
 const make=(stage,accepted,ids)=>({[k.editor]:json({'nowy-quest-2':json({stage,kills:0,accepted})}),[k.editorPickups]:json(Object.fromEntries(ids.map(id=>[id,'1'])))});
 let save=make(0,true,['start-pickup','always-pickup']);
 let quests=legacyQuests(save,definitions,progress);
 assert.equal(quests[0].stepIndex,0);
 assert.deepEqual(legacyPickupClaims({},quests,definitions,save),['always-pickup','start-pickup']);
 save=make(1,false,['start-pickup','after-pickup']);
 quests=legacyQuests(save,definitions,progress);
 assert.deepEqual(legacyPickupClaims({},quests,definitions,save),['after-pickup','start-pickup']);
 for(const [stage,accepted,ids] of [[0,false,['start-pickup']],[0,true,['after-pickup']],[1,false,['complete-pickup']],[1,false,['unknown']],[1,false,['north-pickup-ball']]]){
  save=make(stage,accepted,ids);quests=legacyQuests(save,definitions,progress);
  assert.throws(()=>legacyEditorPickupClaims(save,quests,definitions),/legacy_quest_mapping_invalid/);
 }
 save=make(4,false,['complete-pickup']);
 assert.deepEqual(legacyEditorPickupClaims(save,legacyQuests(save,definitions,progress),definitions),['complete-pickup']);
 save[k.editorPickups]=json({'always-pickup':true});
 assert.throws(()=>legacyEditorPickupClaims(save,[],definitions),/legacy_quest_mapping_invalid/);
});
