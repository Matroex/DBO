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
