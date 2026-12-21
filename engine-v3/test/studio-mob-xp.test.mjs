import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
import {auditStudioContent} from '../src/content/studio-audit.mjs';
import {mobRewardXp} from '../dist/domain/mob-rewards.js';
const rules={qualityBase:[10,20,30],highDifference:10,highMultiplier:2,positiveMultiplier:1.5,equalMultiplier:1,lowDifference:-10,lowMultiplier:.1,negativeStep:.05,spiritFactor:20,doubleMultiplier:2};
const b={guildEducation:0,gearExpPct:0,spiritExp:0,skillMobPct:0,gearMobPct:0,skillDoublePct:0,gearDoublePct:0,chipDoublePct:0};
test('GM mob experience edits use the published runtime schema',()=>{
 const edited=validateStudioDefinition('combat_rules',rules,'mob_xp');
 assert.deepEqual(edited,rules);
 assert.equal(mobRewardXp(edited,10,10,2,b,()=>0),30n);
 assert.equal(mobRewardXp({...edited,equalMultiplier:2},10,10,2,b,()=>0),60n);
 assert.throws(()=>validateStudioDefinition('combat_rules',{...rules,lowDifference:0},'mob_xp'),/invalid_content_definition/);
 assert.equal(validateStudioDefinition('combat_rules',{...rules,goldPct:25},'mob_xp').goldPct,25);
 assert.throws(()=>validateStudioDefinition('combat_rules',{...rules,goldPct:-1},'mob_xp'),/invalid_content_definition/);
 assert.equal(auditStudioContent([{kind:'combat_rules',id:'mob_xp',data:{...rules,qualityBase:[1]}}],[]).ok,false);
});
