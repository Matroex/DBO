import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
import {auditStudioContent} from '../src/content/studio-audit.mjs';
const signs={'test-sign':[{key:'dropChance',base:1,mode:'percent',threshold:0}]};
test('sign rules use runtime validation and reject duplicate or invalid bonuses',()=>{
 assert.deepEqual(validateStudioDefinition('combat_rules',signs,'sign_bonuses'),signs);
 assert.throws(()=>validateStudioDefinition('combat_rules',{'test-sign':[...signs['test-sign'],...signs['test-sign']]},'sign_bonuses'),/invalid_content_definition/);
 assert.throws(()=>validateStudioDefinition('combat_rules',{'test-sign':[{...signs['test-sign'][0],threshold:-1}]},'sign_bonuses'),/invalid_content_definition/);
});
test('audit detects sign rules pointing at missing items',()=>{
 const result=auditStudioContent([{kind:'combat_rules',id:'sign_bonuses',data:signs}],[]);
 assert.ok(result.issues.some(i=>i.code==='missing_sign_item'&&i.target==='test-sign'));
});
