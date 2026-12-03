import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyWorldStatusRules,validateWorldStatusRules,legacyBeanRules,validateBeanRules,regeneration,legacyRegenRules,validateRegenRules,applyRegeneration,startBleed,tickBleed,autoBeans} from '../dist/domain/world-effects.js';
test('regeneration scales at level 100 and caps vitals',()=>{assert.deepEqual(regeneration(100,1,0,0),{hp:3,ki:1});const v={hp:99,ki:49.5,maxHp:100,maxKi:50};applyRegeneration(v,regeneration(100,1,0,0));assert.deepEqual(v,{hp:100,ki:50,maxHp:100,maxKi:50});});
test('bleed snapshots current HP and lasts ten ticks without refreshing',()=>{const e={hp:1000,bleedTicks:0,bleedDamage:0,nextBleedAt:null};assert.equal(startBleed(e,0),true);assert.equal(startBleed(e,500),false);for(let i=1;i<=10;i++)assert.equal(tickBleed(e,i*1000),10);assert.equal(e.hp,900);assert.equal(e.nextBleedAt,null);});
test('beans consume in green red blue order and do not revive',()=>{const v={hp:70,ki:20,maxHp:100,maxKi:100,nextGreenAt:0,greenUntil:0};assert.deepEqual(autoBeans(v,0,{green:true},()=>true),['green','red','blue']);assert.equal(v.hp,80);assert.equal(v.ki,100);assert.equal(v.greenUntil,600000);v.hp=0;assert.deepEqual(autoBeans(v,1000,{},()=>{throw Error('must not consume')}),[]);});

test('versioned regeneration coefficients keep guild and equipment bonuses independent',()=>{
 const rules={...legacyRegenRules,regenBase:2,regenLevelStep:50,hpRegenFactor:2,kiRegenFactor:1};
 assert.deepEqual(regeneration(100,1,100,25,rules),{hp:18,ki:5});
 assert.throws(()=>validateRegenRules({...rules,regenLevelStep:0}),/invalid_content_definition/);
});

test('published bean rules alter restore amounts and green duration without bypassing consumption',()=>{
 const rules=validateBeanRules({...legacyBeanRules,redRestorePct:25,blueRestorePct:30,greenDurationMs:120000});
 const v={hp:50,ki:10,maxHp:100,maxKi:100,nextGreenAt:0,greenUntil:0};
 assert.deepEqual(autoBeans(v,0,{green:true},()=>false,rules),[]);
 assert.deepEqual(autoBeans(v,10000,{green:true},()=>true,rules),['green','red','blue']);
 assert.equal(v.hp,75);assert.equal(v.ki,40);assert.equal(v.greenUntil,130000);
 assert.throws(()=>validateBeanRules({...rules,blueRestorePct:101}),/invalid_content_definition/);
});

test('published world status effects preserve the initial HP snapshot and do not refresh active bleed',()=>{
 const rules=validateWorldStatusRules({...legacyWorldStatusRules,bleedTicks:3,bleedDamagePct:2,bleedIntervalMs:500});
 const e={hp:1000,bleedTicks:0,bleedDamage:0,nextBleedAt:null};
 assert.equal(startBleed(e,0,rules),true);assert.equal(startBleed(e,100,rules),false);
 assert.equal(tickBleed(e,499,rules),0);
 for(let i=1;i<=3;i++)assert.equal(tickBleed(e,i*500,rules),20);
 assert.equal(e.hp,940);assert.equal(e.nextBleedAt,null);
 assert.throws(()=>validateWorldStatusRules({...rules,bleedIntervalMs:0}),/invalid_content_definition/);
});
