import test from 'node:test';
import assert from 'node:assert/strict';
import {auditStudioContent} from '../src/content/studio-audit.mjs';
const maps=[{id:'laguna'}];
const quest=(id,step={})=>({kind:'quest',id,data:{id,name:id,mapId:'laguna',steps:[{mapId:'laguna',dialog:'Test',button:'Dalej',requirement:'none',count:1,rewards:[],...step}]}});
test('valid quest audit',()=>assert.equal(auditStudioContent([quest('a')],maps).ok,true));
test('missing references and cyclic quest dependencies are flagged',()=>{
 const result=auditStudioContent([quest('a',{requirement:'quest',requiredQuestId:'b',rewards:[{type:'item',item:'absent',amount:1}]}),quest('b',{requirement:'quest',requiredQuestId:'a',teleport:{mapId:'unknown',mode:'spawn',x:0,y:0}})],maps);
 assert.equal(result.ok,false);
 for(const code of ['dependency_cycle','missing_reward_item','missing_teleport_map'])assert.ok(result.issues.some(i=>i.code===code),code);
});
test('victory dependency must point to a story battle',()=>{
 const result=auditStudioContent([quest('a',{requirement:'quest-victory',requiredQuestId:'b',requiredStepIndex:0}),quest('b')],maps);
 assert.ok(result.issues.some(i=>i.code==='missing_story_step'));
});

test('only the intentionally unreleased fisherman requirement is exempt from missing item checks',()=>{
 const q=quest('central-forest-fisherman');
 q.data.steps=[...q.data.steps,...q.data.steps,...q.data.steps,{...q.data.steps[0],requirement:'item',target:'stara-pamiatka-rodzinna'}];
 const unrelated=quest('other',{requirement:'item',target:'stara-pamiatka-rodzinna'});
 const result=auditStudioContent([q,unrelated],maps);
 assert.ok(!result.issues.some(i=>i.id===q.id&&i.step===3&&i.code==='missing_item'));
 assert.ok(result.issues.some(i=>i.id==='other'&&i.code==='missing_item'));
 q.data.steps[3].target='another-missing-item';
 assert.ok(auditStudioContent([q],maps).issues.some(i=>i.id===q.id&&i.step===3&&i.code==='missing_item'));
});
