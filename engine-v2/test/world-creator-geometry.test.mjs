import test from 'node:test';
import assert from 'node:assert/strict';
import {creatorRectangleGeometry} from '../src/battle/world-creator-geometry.mjs';
import {validateWorldStep} from '../src/battle/world-movement.mjs';
test('creator geometry uses pixel dimensions and blocking edges only',()=>{
 const map={sizeX:10,sizeY:20,blocked:[[40,50,60,70]],scenery:[{x:100,y:100,width:32,height:32,edgeTile:true,edgeBlock:true},{x:10,y:10,width:32,height:32,edgeTile:true,edgeBlock:false}]};
 const g=creatorRectangleGeometry(map);
 assert.deepEqual(g,{width:320,height:640,blocked:[[40,50,60,70],[100,100,132,132]],complete:false});
 assert.throws(()=>validateWorldStep(g,{x:90,y:110},{x:140,y:110},60),/world_path_blocked/);
 assert.deepEqual(validateWorldStep(g,{x:10,y:20},{x:30,y:20},30),{x:30,y:20});
 assert.throws(()=>creatorRectangleGeometry({...map,blocked:[[60,50,40,70]]}),/invalid_creator_rectangle/);
 assert.throws(()=>creatorRectangleGeometry({...map,scenery:[{edgeTile:true,edgeBlock:true,x:0,y:0,width:NaN,height:32}]}),/invalid_creator_edge/);
});
