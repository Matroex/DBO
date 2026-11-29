import test from 'node:test';
import assert from 'node:assert/strict';
import {projectQuestCatalog} from '../src/content/quest-catalog.mjs';
const row={id:'q',data:{name:'Quest',mapId:'a',steps:[{mapId:'a',requirement:'kill',count:3,target:'mob'}]}};
test('catalog hides unmet prerequisites but retains started pinned quests',()=>{
 const gated={...row,data:{...row.data,legacyPrerequisite:{kind:'old',stage:2}}};
 assert.deepEqual(projectQuestCatalog([gated],'a'),[]);
 assert.deepEqual(projectQuestCatalog([{...gated,prerequisite_completed:true,prerequisite_step:1}],'a'),[]);
 assert.equal(projectQuestCatalog([{...gated,prerequisite_completed:true,prerequisite_step:2}],'a').length,1);
 assert.equal(projectQuestCatalog([{...gated,quest_id:'q',step_index:0}],'a').length,1);
});
test('catalog projects authoritative counters and hides completed or distant quests',()=>{
 const started={...row,quest_id:'q',step_index:0,counter:'2'};
 assert.equal(projectQuestCatalog([started],'a')[0].counterReady,false);
 assert.equal(projectQuestCatalog([{...started,counter:'3'}],'a')[0].counterReady,true);
 assert.deepEqual(projectQuestCatalog([{...started,completed:true}],'a'),[]);
 assert.deepEqual(projectQuestCatalog([started],'b'),[]);
});
