import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewWorldDependencies} from '../src/battle/world-publication-audit.mjs';
const map={id:'a',name:'A',sizeX:10,sizeY:10,spawn:{x:20,y:20},portals:[],geometry:{width:320,height:320,blocked:[]}};
test('valid occupied map and published quest pass candidate review',()=>{
 const result=reviewWorldDependencies({version:2,maps:[map]},[{map_id:'a',position_x:20,position_y:20}],[{id:'q',kind:'quest',data:{mapId:'a',steps:[{mapId:'a',point:{x:30,y:30}}]}}]);
 assert.equal(result.ok,true);assert.equal(result.publicationBlocked,false);
});
test('removed maps and blocked coordinates prevent publication without exposing player IDs',()=>{
 const blocked={...map,geometry:{...map.geometry,blocked:[[30,30,40,40]]}};
 const result=reviewWorldDependencies({version:2,maps:[blocked]},[{map_id:'missing',character_id:'private',position_x:1,position_y:1},{map_id:'a',position_x:35,position_y:35},{map_id:'a',position_x:35,position_y:35}],[]);
 assert.equal(result.publicationBlocked,true);assert.equal(result.issues.find(i=>i.code==='occupied_position_blocked').affected,2);assert.ok(!JSON.stringify(result).includes('private'));
});
test('draft review flags dangling content without inventing geometry approval',()=>{
 const result=reviewWorldDependencies({version:2,maps:[{...map,npc:[{questId:'missing'}]}]},[],[{id:'pickup',kind:'pickup',data:{mapId:'a',x:320,y:1}},{id:'enemy',kind:'enemy',data:{mode:'mob',mapId:'b'}}]);
 assert.equal(result.ok,false);assert.equal(result.publicationBlocked,false);assert.deepEqual(result.issues.map(i=>i.code).sort(),['content_map_missing','content_point_outside','npc_quest_missing']);
});

test('future character spawn and remaining pinned quest stages must survive world edits',()=>{
 const result=reviewWorldDependencies({version:2,maps:[map]},[],[],{starter:{mapId:'a',x:320,y:20},pendingQuests:[{id:'old',stepIndex:1,steps:[{mapId:'completed-map'},{mapId:'missing-map'},{mapId:'a',teleport:{mapId:'missing-arrival'}}]}]});
 assert.equal(result.publicationBlocked,true);assert.deepEqual(result.issues.map(i=>i.code).sort(),['active_quest_arrival_blocked','active_quest_map_missing','starter_position_blocked']);
 const valid=reviewWorldDependencies({version:2,maps:[map]},[],[],{starter:{mapId:'a',x:20,y:20},pendingQuests:[{id:'old',stepIndex:1,steps:[{mapId:'removed-completed-map'},{mapId:'a',teleport:{mapId:'a'}}]}]});
 assert.equal(valid.publicationBlocked,false);
});
