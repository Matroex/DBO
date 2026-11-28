import test from 'node:test';
import assert from 'node:assert/strict';
import {validateWorldStep} from '../src/battle/world-movement.mjs';
const map={width:100,height:100,blocked:[[40,30,50,70]]};
test('movement enforces bounds, distance and entire path',()=>{
 assert.deepEqual(validateWorldStep(map,{x:10,y:10},{x:20,y:20},20),{x:20,y:20});
 assert.throws(()=>validateWorldStep(map,{x:10,y:10},{x:100,y:10},200),/invalid_world_position/);
 assert.throws(()=>validateWorldStep(map,{x:10,y:10},{x:30,y:10},19),/world_step_too_far/);
 assert.throws(()=>validateWorldStep(map,{x:30,y:50},{x:60,y:50},40),/world_path_blocked/);
 assert.throws(()=>validateWorldStep(map,{x:30,y:30},{x:60,y:30},40),/world_path_blocked/);
 assert.throws(()=>validateWorldStep(map,{x:45,y:50},{x:45,y:50},40),/world_path_blocked/);
 assert.throws(()=>validateWorldStep(map,{x:NaN,y:0},{x:0,y:0},40),/invalid_world_position/);
});
test('invalid geometry fails closed',()=>{
 assert.throws(()=>validateWorldStep({...map,blocked:[[50,30,40,70]]},{x:10,y:10},{x:20,y:20},20),/invalid_world_geometry/);
 assert.throws(()=>validateWorldStep({...map,blocked:null},{x:10,y:10},{x:20,y:20},20),/invalid_world_geometry/);
});
