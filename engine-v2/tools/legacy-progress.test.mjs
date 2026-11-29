import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyProgress,progressKeys as k} from '../tools/legacy-progress.mjs';
const defs=[{kind:'technique',id:'wave',data:{id:'wave',name:'Wave',cost:100,baseDamage:50}}];
test('migration preserves valid skill tree, smith experience, techniques and both layouts',()=>{
 const save={[k.skills]:JSON.stringify({medytacja:1,ogluszenie:1}),[k.smith]:'4350',[k.unlocks]:'{"wave":true}',[k.techniques]:'{"wave":3}',[k.layout]:JSON.stringify({story:['tech:wave','skill:ogluszenie',...Array(19).fill(null)],pvp:Array(21).fill(null)})};
 const p=legacyProgress(save,10,defs);assert.equal(p.smith,4350);assert.equal(p.techniques[0].level,3);assert.equal(p.layouts.length,2);
 assert.throws(()=>legacyProgress(save,5,defs),/legacy_skills_invalid/);
});
test('migration rejects locked moves, missing prerequisites and invalid smith experience',()=>{
 assert.throws(()=>legacyProgress({[k.skills]:'{"ogluszenie":1}'},10,defs),/legacy_skills_invalid/);
 assert.throws(()=>legacyProgress({[k.smith]:'4351'},10,defs),/legacy_smith_invalid/);
 assert.throws(()=>legacyProgress({[k.layout]:JSON.stringify({story:['tech:wave',...Array(20).fill(null)]})},10,defs),/technique_locked/);
 assert.throws(()=>legacyProgress({[k.techniques]:'{"wave":2}'},10,defs),/legacy_techniques_invalid/);
});

test('settled spiritual progress preserves half points and original history',()=>{
 const state={level:3,points:2.5,bonuses:{stats:1,progress:1},session:null,log:['LV 3']};
 assert.deepEqual(legacyProgress({[k.spirit]:JSON.stringify(state)},10,defs).spirit,state);
 assert.throws(()=>legacyProgress({[k.spirit]:JSON.stringify({...state,session:{start:0,end:60000}})},10,defs),/legacy_spirit_session_requires_settlement/);
 assert.throws(()=>legacyProgress({[k.spirit]:JSON.stringify({...state,bonuses:{stats:5}})},10,defs),/legacy_spirit_invalid/);
 assert.throws(()=>legacyProgress({[k.spirit]:JSON.stringify({...state,points:12})},10,defs),/legacy_spirit_invalid/);
});
