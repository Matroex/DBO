import test from 'node:test';
import assert from 'node:assert/strict';
import {mobLootBonuses,rollFatherRing} from '../src/battle/world-rewards.mjs';
import {worldHitInputs,enemyStatFactor} from '../src/battle/world-hit-input.mjs';

test('mob drops use the same equipment bonus keys as main',()=>{
 assert.deepEqual(mobLootBonuses([{dropChancePct:2,doubleMobDropChance:5},{chipDropChancePct:1}],3),{gearPct:2,chipPct:1,spiritPct:3,doublePct:5});
});
test('enemy stat reduction from gear weakens world enemies',()=>{
 assert.equal(enemyStatFactor([{enemyStatsReductionPct:25}]),.75);
 assert.equal(enemyStatFactor([{enemyStatsReductionPct:500}]),0);
 const player={attack:{min:10,max:10},armor:0,attributes:{speed:1},equipment:[{enemyStatsReductionPct:50}],bonuses:{},character:{}};
 const hit=worldHitInputs(player,{stats:{attack:100,defense:40,speed:20}},()=>0);
 assert.equal(hit.outgoing(false).armor,20);
 assert.equal(hit.incoming().attack,50);
 assert.equal(hit.incoming().attackerSpeed,10);
});
test('father ring drops only for the strong warrior on the quest step, once',async()=>{
 const bonuses=mobLootBonuses([],0),enemy={mapId:'centralForest',name:'Leśny Wojownik (Silny)'};
 const db=rows=>({query:async()=>({rows})});
 const ring=[{itemId:'pierscien-ojca',quantity:1}];
 assert.deepEqual(await rollFatherRing(db([{}]),'c',enemy,bonuses,[],()=>.05),ring);
 assert.deepEqual(await rollFatherRing(db([{}]),'c',enemy,bonuses,[],()=>.5),[]);
 assert.deepEqual(await rollFatherRing(db([]),'c',enemy,bonuses,[],()=>0),[]);
 assert.deepEqual(await rollFatherRing(db([{}]),'c',enemy,bonuses,[{definitionId:'pierscien-ojca'}],()=>0),[]);
 assert.deepEqual(await rollFatherRing(db([{}]),'c',{...enemy,name:'Leśny Wojownik'},bonuses,[],()=>0),[]);
});

test('boss EXP applies gear, guild and spirit bonuses and can be doubled',async()=>{
 const {bossRewardXp}=await import('../src/battle/world-rewards.mjs');
 const player={guild:{education:5},spirit:{exp:1},skills:{doublePvmExp:0}};
 const gear=(...keys)=>keys.includes('expBonusPct')?10:keys.includes('doublePvmExpPct')?5:0;
 assert.equal(bossRewardXp({spiritFactor:20},1000,player,gear,()=>0.99),1350n);
 assert.equal(bossRewardXp({spiritFactor:20},1000,player,gear,()=>0.01),2700n);
});
