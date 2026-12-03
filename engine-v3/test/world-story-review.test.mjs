import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewStoryProgression} from '../src/battle/world-story-review.mjs';
const m=(id,portals=[])=>({id,spawn:{x:10,y:10},portals});
const q=(id,mapId,steps,legacyPrerequisite)=>({id,kind:'quest',data:{id,mapId,steps,...(legacyPrerequisite?{legacyPrerequisite}:{})}});
const step=(mapId,extra={})=>({mapId,requirement:'none',...extra});
test('partial quest progress unlocks portal without requiring completion',()=>{
 const maps=[m('laguna',[{to:'forest',requiredQuestId:'journey',requiredQuestStep:1}]),m('forest')];
 const report=reviewStoryProgression(maps,[q('journey','laguna',[step('laguna'),step('forest')])]);
 assert.equal(report.completedQuests,1);assert.deepEqual(report.reachableMaps,['forest','laguna']);assert.equal(report.warningCount,0);
});
test('portal requiring completion of quest behind itself is detected',()=>{
 const maps=[m('laguna',[{portalId:'gate',to:'forest',requiredQuestId:'journey'}]),m('forest')];
 const report=reviewStoryProgression(maps,[q('journey','laguna',[step('laguna'),step('forest')])]);
 assert.equal(report.completedQuests,0);
 assert.ok(report.warnings.some(w=>w.code==='quest_step_map_unreachable'&&w.step===1));
 assert.ok(report.warnings.some(w=>w.code==='portal_required_quest_completion'));
});
test('quest victory is distinct from completion; teleport unlocks a map without portal',()=>{
 const maps=[m('laguna'),m('tower')];
 const report=reviewStoryProgression(maps,[q('first','laguna',[step('laguna',{requirement:'story'}),step('tower')]),q('second','laguna',[step('laguna',{requirement:'quest-victory',requiredQuestId:'first',requiredStepIndex:0,teleport:{mapId:'tower',mode:'spawn'}})])]);
 assert.equal(report.completedQuests,2);assert.equal(report.warningCount,0);
});
test('step zero portal still requires a started quest; wrong legacy stage stays blocked',()=>{
 const maps=[m('laguna',[{to:'forest',requiredQuestId:'hidden',requiredQuestStep:0}]),m('forest')];
 const report=reviewStoryProgression(maps,[q('hidden','forest',[step('forest')]),q('first','laguna',[step('laguna')]),q('second','laguna',[step('laguna')],{kind:'first',stage:2})]);
 assert.equal(report.completedQuests,1);assert.ok(report.warnings.some(w=>w.id==='hidden'&&w.code==='quest_start_map_unreachable'));assert.ok(report.warnings.some(w=>w.id==='second'&&w.code==='quest_prerequisite_unreachable'));
});
test('unsupported legacy gate, missing teleport and explicit level cap are reported',()=>{
 const maps=[m('laguna',[{to:'a',gate:'old'},{to:'b',requiredLevel:200}]),m('a'),m('b')];
 const report=reviewStoryProgression(maps,[q('teleport','laguna',[step('laguna',{teleport:{mapId:'missing',mode:'spawn'}})])],{maxLevel:100});
 for(const code of ['portal_unsupported_legacy_gate','portal_required_level','quest_teleport_unavailable'])assert.ok(report.warnings.some(w=>w.code===code),code);
});
test('missing start is inconclusive, not a successful audit',()=>{
 assert.equal(reviewStoryProgression([m('other')],[]).status,'inconclusive');
});

test('editor quest start follows the first stage map even when the associated map is unreachable',()=>{
 const report=reviewStoryProgression([m('laguna'),m('later')],[q('collector','later',[step('laguna')])]);
 assert.equal(report.completedQuests,1);
 assert.ok(!report.warnings.some(w=>w.id==='collector'));
});
