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
