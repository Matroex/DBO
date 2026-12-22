import test from 'node:test';
import assert from 'node:assert/strict';
import {rollAttempts,expectedMinutes} from '../src/character/fishing-rolls.mjs';
import {defaultFishingRules,validateFishingRules,fishEffectKey,parseFishEffect} from '../src/content/fishing-rules.mjs';
import {parseFishing} from '../src/character/fishing.mjs';
import {effectsAt} from '../src/character/dragon-shop.mjs';
import {allocateBagCells,bagOccupancy,fitsBag,isTallItem} from '../src/client/inventory-view.mjs';

const session={catchPct:5,rarePct:1,fish:[{rawId:'ryba-karp',weight:1}],shellId:'malz'};
const state=baits=>({processed:0,luck:0,baits,loot:{}});
const bait=(itemId,count,catchPct=0,rarePct=0)=>({itemId,count,catchPct,rarePct});

test('failures add luck and spend baits from best to worst, a catch resets it',()=>{
 const miss=rollAttempts(session,state([bait('a',2),bait('b',5)]),4,()=>0.999);
 assert.deepEqual(miss.state.baits.map(b=>b.count),[0,3]);
 assert.equal(miss.state.luck,4);assert.equal(miss.state.processed,4);assert.equal(miss.caught,0);
 // 8% < 5% + 4% szczęścia; drugi rzut 0.5 to zwykła ryba.
 const rolls=[0.08,0.5,0];
 const hit=rollAttempts(session,miss.state,5,()=>rolls.shift());
 assert.equal(hit.caught,1);assert.equal(hit.state.luck,0);assert.deepEqual(hit.state.loot,{'ryba-karp':1});
});
test('fishing stops when baits run out and never repeats processed minutes',()=>{
 const done=rollAttempts(session,state([bait('a',3)]),720,()=>0);
 assert.equal(done.state.processed,3);assert.deepEqual(done.state.loot,{malz:3});
 assert.equal(rollAttempts(session,done.state,720,()=>0).caught,0);
});
test('average time shortens with growing luck',()=>{
 assert.equal(expectedMinutes(100),1);
 assert.ok(expectedMinutes(5)<20&&expectedMinutes(5)>1);
});
test('default rules are valid and broken ones are refused',()=>{
 assert.doesNotThrow(()=>validateFishingRules(defaultFishingRules()));
 for(const change of [r=>r.catchPct.pop(),r=>r.baits=[],r=>r.fish[0].stat='hp',r=>r.kill={fish:0,bones:0,shell:0},r=>r.rodPrice=0]){
  const rules=defaultFishingRules();change(rules);assert.throws(()=>validateFishingRules(rules),/invalid_content_definition/);
 }
});
test('request bodies are exact',()=>{
 const operationId='11111111-1111-4111-8111-111111111111';
 assert.ok(parseFishing('kill',{itemId:null,operationId}));
 assert.equal(parseFishing('buy',{itemId:'x',quantity:-1,price:1,operationId}),null);
 assert.equal(parseFishing('start',{minutes:720}),null);
});
test('eaten fish adds to shop bonuses while it lasts',()=>{
 const rules=defaultFishingRules(),key=fishEffectKey(rules.fish[0]),row=item_id=>({item_id,starts_at:new Date(0),ends_at:new Date(10000)});
 assert.deepEqual(parseFishEffect(key),{stat:'xp',value:5,itemId:'smazona-karp'});
 assert.equal(effectsAt([row('esencja-zenkai'),row(key)],5000).xp,25);
 assert.equal(effectsAt([row(key)],20000).xp,0);
});
test('the rod takes three cells in one column and does not cross bag pages',()=>{
 assert.equal(isTallItem('wedka'),3);
 assert.deepEqual([...bagOccupancy([{id:'r',bag_slot:0,definition:{slot:'wedka'}}],120).used],[0,6,12]);
 assert.equal(fitsBag(new Set(),48,3,120),false);
 assert.equal(fitsBag(new Set(),42,3,120),true);
 assert.deepEqual(allocateBagCells(new Set([6]),3,1,120),[1]);
});
