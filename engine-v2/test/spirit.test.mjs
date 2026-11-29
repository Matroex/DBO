import test from 'node:test';
import assert from 'node:assert/strict';
import {spiritProgressView,spiritBonuses,spiritRewardModifiers,spiritMinute,spiritRequirements,legacySpiritRules,validateSpiritRules} from '../src/character/spirit.mjs';
test('spirit ranks and legacy multipliers',()=>{
 assert.equal(spiritBonuses({stats:9}).stats,5);
 assert.equal(spiritBonuses({stats:-1}).stats,0);
 assert.deepEqual(spiritRewardModifiers({exp:2,gold:3,attack:5,stats:1}),{expPct:40,goldPct:60,dropPct:0,bossRespawnMinutes:0,trainingPct:0,upgradePct:0,attackPct:2.5,statPct:1});
});

test('spirit progression preserves legacy thresholds and first guaranteed bonus',()=>{
 assert.equal(spiritRequirements.length,35);
 assert.equal(spiritRequirements[34],170);
 const initial={level:1,points:4,bonuses:{}};
 const result=spiritMinute(initial,{random:()=>0});
 assert.equal(result.state.level,2);
 assert.equal(result.state.points,0);
 assert.equal(result.state.bonuses.stats,1);
 assert.deepEqual(result.advances,[{level:2,bonus:'stats'}]);
 assert.equal(initial.points,4);
});
test('spirit progression applies point bonus and extra point roll',()=>{
 const {state}=spiritMinute({level:3,points:0,bonuses:{progress:2}},{extraPointChancePct:100,random:()=>0});
 assert.equal(state.points,3);
});
test('failed rolls and maximum level do not grant points',()=>{
 assert.equal(spiritMinute({level:20,points:2},{random:()=>.99}).state.points,2);
 assert.equal(spiritMinute({level:36,points:0},{random:()=>{throw Error('unexpected roll')}}).state.points,0);
});
test('level 36 clears remaining points',()=>{
 const result=spiritMinute({level:35,points:169,bonuses:{}},{random:()=>0});
 assert.equal(result.state.level,36);
 assert.equal(result.state.points,0);
});

test('published spirit settings can change chance and point gain without changing rank thresholds',()=>{
 const state={level:3,points:0,bonuses:{progress:2}};
 const rules={...legacySpiritRules,initialChancePct:50,chanceLossPerLevelPct:0,minimumChancePct:20,basePoints:2,progressRankPoints:1};
 assert.equal(spiritMinute(state,{rules,random:()=>.49}).state.points,4);
 assert.equal(spiritMinute(state,{rules,random:()=>.5}).state.points,0);
 assert.throws(()=>validateSpiritRules({...rules,minimumChancePct:60}),/invalid_content_definition/);
});

test('all 35 spirit thresholds are editable and previous sessions retain legacy defaults',()=>{
 const requirements=[...spiritRequirements];requirements[0]=2;
 const rules=validateSpiritRules({...legacySpiritRules,requirements});
 const initial={level:1,points:1,bonuses:{}};
 assert.equal(spiritMinute(initial,{rules,random:()=>0}).state.level,2);
 const old={...legacySpiritRules};delete old.requirements;
 assert.equal(spiritMinute(initial,{rules:old,random:()=>0}).state.level,1);
 assert.throws(()=>validateSpiritRules({...rules,requirements:[1]}),/invalid_content_definition/);
 assert.throws(()=>validateSpiritRules({...rules,requirements:Array(35).fill(0)}),/invalid_content_definition/);
 assert.throws(()=>validateSpiritRules({...rules,requirements:null}),/invalid_content_definition/);
});

test('spirit progress view follows published thresholds and handles maximum level',()=>{
 const requirements=[...spiritRequirements];requirements[0]=20;
 assert.deepEqual(spiritProgressView({level:1,points:3},{...legacySpiritRules,requirements}),{required:20,remaining:17,maxLevel:36});
 assert.deepEqual(spiritProgressView({level:36,points:0}),{required:null,remaining:0,maxLevel:36});
 assert.equal(spiritProgressView({level:1,points:30}).remaining,0);
});
