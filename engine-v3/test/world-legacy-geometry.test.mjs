import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyMapDefinitions} from '../src/battle/world-legacy-maps.mjs';
import {legacyBaseGeometry} from '../src/battle/world-legacy-geometry.mjs';
import {validateWorldStep} from '../src/battle/world-movement.mjs';
const maps=new Map(legacyMapDefinitions().map(m=>[m.id,m]));
const geometry=id=>legacyBaseGeometry(maps.get(id));
const allowed=(g,x,y)=>assert.deepEqual(validateWorldStep(g,{x,y},{x,y},1),{x,y});
const denied=(g,x,y)=>assert.throws(()=>validateWorldStep(g,{x,y},{x,y},1),/world_path_blocked/);
test('legacy forest, mountain and central forest base obstacles',()=>{
 const f=geometry('forest');denied(f,400,100);allowed(f,400,160);
 const m=geometry('mountain');denied(m,400,180);allowed(m,500,180);
 const c=geometry('centralForest');denied(c,10,500);allowed(c,320,500);
});
test('stadium arena and tower outpost retain legacy bounds',()=>{
 const s=geometry('stadium');allowed(s,160,160);denied(s,110,160);denied(s,160,225);
 // Candidate spawn moved 16px inward to avoid the excluded bottom edge.
 assert.equal(maps.get('stadium').spawn.y,208);allowed(s,160,208);denied(s,160,224);
 const h=geometry('highTowerForest');denied(h,544,400);allowed(h,544,370);
});
test('explicit map rectangles take priority and support fractional dimensions',()=>{
 for(const id of ['armyBase','forestEdge','centralSector','banditLand','metropolis']){
  const m=maps.get(id),g=geometry(id);
  assert.deepEqual(g.blocked,m.blocked);assert.equal(g.width,m.sizeX*32);
  allowed(g,m.spawn.x,m.spawn.y);assert.equal(g.complete,false);
 }
 assert.equal(geometry('mountainLake'),null);
});
