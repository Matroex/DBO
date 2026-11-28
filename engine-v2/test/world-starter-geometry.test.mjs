import test from 'node:test';
import assert from 'node:assert/strict';
import {lagoonGeometry,islandGeometry} from '../src/battle/world-starter-geometry.mjs';
import {validateWorldStep} from '../src/battle/world-movement.mjs';
test('lagoon spawn, lake and NPC collision',()=>{
 const g=lagoonGeometry(),p={x:720,y:550.4};
 assert.deepEqual(validateWorldStep(g,p,p,1),p);
 assert.throws(()=>validateWorldStep(g,{x:700,y:250},{x:700,y:250},1),/world_path_blocked/);
 assert.throws(()=>validateWorldStep(g,{x:800,y:550.4},{x:880,y:550.4},100),/world_path_blocked/);
});
test('island geometry applies four foot offsets to sampled water and edges',()=>{
 const rgba=Array(900).fill(0);rgba[(7*15+7)*4+2]=200;
 const g=islandGeometry(rgba);
 assert.throws(()=>validateWorldStep(g,{x:220,y:240},{x:220,y:240},1),/world_path_blocked/);
 assert.throws(()=>validateWorldStep(g,{x:35,y:240},{x:35,y:240},1),/world_path_blocked/);
 assert.deepEqual(validateWorldStep(g,{x:100,y:100},{x:110,y:100},20),{x:110,y:100});
 assert.equal(g.complete,false);
 assert.throws(()=>islandGeometry([]),/invalid_island_raster/);
});
