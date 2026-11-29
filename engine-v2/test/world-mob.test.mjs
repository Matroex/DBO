import test from 'node:test';
import assert from 'node:assert/strict';
import {worldMobStats,validateWorldMobRules} from '../dist/domain/world-mob.js';
const r={strengthPerLevel:4,lagunaStrengthPerLevel:0,speedPerLevel:2,endurancePerLevel:3,attackPerStrength:.5,defensePerEndurance:.1,hpPerLevel:5,hpBonusThreshold:100,hpBonus:5000,goldPerLevel:5};
test('legacy world mob stats and HP threshold',()=>{
 assert.equal(worldMobStats(r,'laguna',1).attack,0);
 assert.equal(worldMobStats(r,'forest',99).hp,495);
 assert.equal(worldMobStats(r,'armyBase',100).hp,5500);
 assert.equal(worldMobStats(r,'armyBase',100).attack,200);
 assert.equal(worldMobStats(r,'armyBase',100).gold,500);
});

test('editable mob rules reject incomplete or zero HP definitions and preserve map exception',()=>{
 assert.throws(()=>validateWorldMobRules({...r,hpPerLevel:0}),/invalid_content_definition/);
 assert.throws(()=>validateWorldMobRules({...r,hpBonusThreshold:1.5}),/invalid_content_definition/);
 assert.throws(()=>validateWorldMobRules({strengthPerLevel:4}),/invalid_content_definition/);
 const edited=validateWorldMobRules({...r,strengthPerLevel:8,goldPerLevel:10});
 assert.equal(worldMobStats(edited,'forest',10).attack,40);
 assert.equal(worldMobStats(edited,'laguna',10).attack,0);
 assert.equal(worldMobStats(edited,'forest',10).gold,100);
});
