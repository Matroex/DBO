import test from 'node:test';
import assert from 'node:assert/strict';
import {validateEditableWorld} from '../src/battle/world-map-editor.mjs';

const fixture=()=>({version:2,maps:[
 {id:'a',name:'A',sizeX:10,sizeY:10,geometry:null,portals:[{portalId:'out',x:20,y:20,to:'b'}]},
 {id:'b',name:'B',sizeX:10,sizeY:10,geometry:null,portals:[{portalId:'back',x:20,y:20,to:'a'}]}
]});
function withPortal(patch){const world=fixture();Object.assign(world.maps[0].portals[0],patch);return world;}
test('legacy portals without requirements remain valid',()=>assert.deepEqual(validateEditableWorld(fixture()),fixture()));
test('portal can require a character level and quest step',()=>assert.doesNotThrow(()=>validateEditableWorld(withPortal({requiredLevel:20,requiredQuestId:'first-journey',requiredQuestStep:3}))));
test('invalid portal requirements are rejected',()=>{
 for(const patch of [{requiredLevel:0},{requiredLevel:1.5},{requiredQuestId:''},{requiredQuestStep:1},{requiredQuestId:'quest',requiredQuestStep:-1}])
  assert.throws(()=>validateEditableWorld(withPortal(patch)),/invalid_portal_requirements/);
});
test('linked portal must exist exactly once in destination map',()=>{
 assert.doesNotThrow(()=>validateEditableWorld(withPortal({arrivalMode:'portal',targetPortalId:'back'})));
 assert.throws(()=>validateEditableWorld(withPortal({arrivalMode:'portal',targetPortalId:'missing'})),/invalid_portal_destination/);
});
test('custom destination point must be inside destination map',()=>{
 assert.doesNotThrow(()=>validateEditableWorld(withPortal({destinationArrival:{x:319,y:0}})));
 for(const destinationArrival of [{x:320,y:20},{x:-1,y:20},{x:10},{x:NaN,y:0}])
  assert.throws(()=>validateEditableWorld(withPortal({destinationArrival})),/invalid_portal_destination/);
});
