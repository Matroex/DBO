import test from 'node:test';
import assert from 'node:assert/strict';
import {skillTree,spendSkill,validateSkillRules} from '../src/character/skill-tree.mjs';
test('legacy unlock graph and point budget',()=>{
 assert.equal(skillTree(4,{}).points,0);
 const state=skillTree(20,{medytacja:1,trening:1,ogluszenie:1});
 assert.equal(state.points,1);assert.equal(state.nodes.find(n=>n.id==='ki').available,false);
 assert.equal(state.nodes.find(n=>n.id==='kowalstwo').available,true);
 assert.equal(skillTree(100,{medytacja:10}).nodes[0].available,false);
});
test('stale rank rejects repeated spend under character lock',async()=>{
 let writes=0,rank=0;
 const c={query:async(sql,args)=>{if(sql.startsWith('SELECT d.data'))return {rows:[]};if(sql.startsWith('SELECT level'))return {rows:[{level:10}]};if(sql.startsWith('SELECT skill_id'))return {rows:rank?[{skill_id:'medytacja',level:rank}]:[]};if(sql.startsWith('INSERT')){writes++;rank=args[2];}return {};},release(){}};
 const pool={connect:async()=>c};
 await spendSkill(pool,'owner','hero','medytacja',0);
 await assert.rejects(spendSkill(pool,'owner','hero','medytacja',0),/skill_rank_conflict/);
 assert.equal(writes,1);
});

test('editable point rate preserves learned skills even if budget shrinks',()=>{
 const ranks={medytacja:4};
 assert.equal(skillTree(20,ranks,{levelsPerPoint:10}).points,0);
 assert.equal(skillTree(20,ranks,{levelsPerPoint:10}).nodes[0].rank,4);
 assert.equal(skillTree(20,ranks,{levelsPerPoint:2}).points,6);
 assert.throws(()=>validateSkillRules({levelsPerPoint:0}),/invalid_content_definition/);
});
