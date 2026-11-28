import test from 'node:test';
import assert from 'node:assert/strict';
import {mountainLakeGeometry,mountainTownGeometry} from '../src/battle/world-water-geometry.mjs';
import {validateWorldStep} from '../src/battle/world-movement.mjs';
const p=(x,y)=>({x,y});
const allowed=(g,a,b=a)=>assert.deepEqual(validateWorldStep(g,a,b,2000),b);
const denied=(g,a,b=a)=>assert.throws(()=>validateWorldStep(g,a,b,2000),/world_path_blocked/);
test('lake entrance and rounded shore',()=>{
 const g=mountainLakeGeometry();
 allowed(g,p(32,14.2*32));denied(g,p(32,12*32));
 allowed(g,p(13.5*32,14*32));denied(g,p(14.8*32,14*32));
 denied(g,p(12*32,18*32),p(39*32,18*32));
});
test('town river blocks crossing except bridge',()=>{
 const g=mountainTownGeometry(),q=(x,y)=>p(x*1600/1672,y*896/941);
 allowed(g,q(600,450),q(950,450));
 denied(g,q(600,350),q(950,350));
 denied(g,q(750,350));allowed(g,q(600,350));
});
