import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const names=['040_studio_quest_catalog','041_legacy_quest_catalog','042_town_quest_catalog','043_north_journey_catalog','044_high_tower_quest_catalog','045_starter_legacy_quests','046_master_wanderer_quests','047_forest_mountain_quests','048_stadium_lagoon_quests'];
const quests=names.flatMap(n=>[...readFileSync(new URL('../migrations/'+n+'.sql',import.meta.url),'utf8').matchAll(/\(new_id,'quest','([^']+)',\s*'((?:[^']|'')*)'::jsonb\)/g)].map(m=>({id:m[1],data:JSON.parse(m[2].replaceAll("''","'"))})));
test('all imported quest definitions validate with stable IDs',()=>{
 assert.equal(quests.length,21);
 assert.equal(quests.reduce((n,q)=>n+q.data.steps.length,0),136);
 assert.equal(new Set(quests.map(q=>q.id)).size,quests.length);
 for(const q of quests){assert.equal(q.id,q.data.id);assert.deepEqual(validateStudioDefinition('quest',q.data),q.data);}
});
test('all explicit quest references resolve',()=>{
 const byId=new Map(quests.map(q=>[q.id,q.data]));
 for(const {data:q} of quests){
  if(q.legacyPrerequisite){const p=byId.get(q.legacyPrerequisite.kind);assert.ok(p,q.id);if(q.legacyPrerequisite.stage!==undefined)assert.equal(q.legacyPrerequisite.stage,p.steps.length);}
  for(const s of q.steps){if(s.requiredQuestId){const p=byId.get(s.requiredQuestId);assert.ok(p,q.id);if(s.requirement==='quest-victory')assert.equal(p.steps[s.requiredStepIndex]?.requirement,'story');}}
 }
});
test('invalid reward amount and empty dialog control are rejected',()=>{
 const q=structuredClone(quests[0].data);q.steps[0].rewards=[{type:'item',item:'test',amount:-1}];assert.throws(()=>validateStudioDefinition('quest',q));q.steps[0].rewards=[];q.steps[0].button='';assert.throws(()=>validateStudioDefinition('quest',q));
});
