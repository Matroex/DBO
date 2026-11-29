import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
import {auditStudioContent} from '../src/content/studio-audit.mjs';
const vitals={baseHp:300,baseKi:500,hpPerEndurance:.1,kiPerIntelligence:1};
const attributes={attackPerStrength:1,defensePerEndurance:1,spiritAttackFactor:1};
test('core rule edits use runtime validators without replacing current values',()=>{
 assert.deepEqual(validateStudioDefinition('combat_rules',vitals,'vitals'),vitals);
 assert.deepEqual(validateStudioDefinition('combat_rules',attributes,'attributes'),attributes);
 assert.throws(()=>validateStudioDefinition('combat_rules',{...vitals,baseHp:0},'vitals'),/invalid_content_definition/);
 assert.throws(()=>validateStudioDefinition('combat_rules',{...attributes,attackPerStrength:-1},'attributes'),/invalid_content_definition/);
});
test('publication audit rejects invalid core parameters',()=>{
 assert.equal(auditStudioContent([{kind:'combat_rules',id:'vitals',data:vitals}],[]).ok,true);
 assert.equal(auditStudioContent([{kind:'combat_rules',id:'attributes',data:{...attributes,defensePerEndurance:null}}],[]).ok,false);
});

test('GM combat rule edits respect runtime bounds and preserve legacy critical multipliers',()=>{
 const hit={normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:50,minimumDamagePct:10,armorDivisor:2};
 assert.deepEqual(validateStudioDefinition('combat_rules',hit,'hit'),hit);
 assert.throws(()=>validateStudioDefinition('combat_rules',{...hit,speedPerDodgePct:0},'hit'),/invalid_content_definition/);
 const techniques={kiAttackFactor:1,intelligenceReductionFactor:.001,maxIntelligenceReduction:.5,cooldownRounds:13};
 assert.deepEqual(validateStudioDefinition('combat_rules',techniques,'techniques'),techniques);
 assert.throws(()=>validateStudioDefinition('combat_rules',{...techniques,cooldownRounds:1.5},'techniques'),/invalid_content_definition/);
 assert.equal(auditStudioContent([{kind:'combat_rules',id:'duel',data:{maxRounds:0}}],[]).ok,false);
 assert.equal(auditStudioContent([{kind:'combat_rules',id:'duel',data:{maxRounds:21}}],[]).ok,true);
});

test('starter rules validate all five integer attributes and starting level',()=>{
 const starter={stats:{strength:4,speed:5,endurance:6,intelligence:2,ki:2},level:1,slots:5,maxSlots:10,slotCost:50};
 assert.deepEqual(validateStudioDefinition('starter_rules',starter,'default'),starter);
 assert.throws(()=>validateStudioDefinition('starter_rules',{...starter,stats:{...starter.stats,ki:-1}},'default'),/invalid_content_definition/);
 assert.throws(()=>validateStudioDefinition('starter_rules',{...starter,level:0},'default'),/invalid_content_definition/);
 assert.equal(auditStudioContent([{kind:'starter_rules',id:'default',data:starter}],[]).ok,true);
});

test('experience curve editing rejects invalid order and overflowing thresholds',()=>{
 const curve={maxLevel:500,firstEnd:50,secondEnd:100,thirdEnd:200,firstStep:1000,secondBase:50000,secondStep:2000,thirdBase:150000,thirdStep:5000,exponentialBase:650000,exponentialGrowth:1.05};
 assert.deepEqual(validateStudioDefinition('combat_rules',curve,'experience'),curve);
 assert.throws(()=>validateStudioDefinition('combat_rules',{...curve,firstEnd:101},'experience'),/invalid_content_definition/);
 assert.equal(auditStudioContent([{kind:'combat_rules',id:'experience',data:{...curve,exponentialGrowth:10}}],[]).ok,false);
});

test('equipment scaling editor validates all five quality tiers and enhancement parameters',()=>{
 const scaling={qualityMultipliers:[1,1.1,1.2,1.3,1.5],flatGrowth:1.1,percentTarget:10,percentTargetLevel:10,maxUpgrade:10};
 assert.deepEqual(validateStudioDefinition('combat_rules',scaling,'item_scaling'),scaling);
 assert.throws(()=>validateStudioDefinition('combat_rules',{...scaling,qualityMultipliers:[1,2]},'item_scaling'),/invalid_content_definition/);
 assert.throws(()=>validateStudioDefinition('combat_rules',{...scaling,flatGrowth:0},'item_scaling'),/invalid_content_definition/);
 assert.equal(auditStudioContent([{kind:'combat_rules',id:'item_scaling',data:scaling}],[]).ok,true);
});
