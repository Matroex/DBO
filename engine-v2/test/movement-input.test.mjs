import test from 'node:test';
import assert from 'node:assert/strict';
import {movementTarget} from '../src/client/movement-input.mjs';
const map={id:'a',width:100,height:100,geometryApproved:true},p={mapId:'a',x:50,y:50};
test('diagonal input has the same travel distance as straight movement',()=>{
 const target=movementTarget(p,map,new Set(['right','up']));
 assert.ok(Math.abs(Math.hypot(target.x-p.x,target.y-p.y)-8)<1e-9);
 assert.deepEqual(movementTarget(p,map,new Set(['left','right'])),null);
});
test('input cannot cross map boundaries or unapproved geometry',()=>{
 assert.deepEqual(movementTarget({...p,x:1},map,new Set(['left'])),{x:0,y:50});
 assert.equal(movementTarget(p,{...map,geometryApproved:false},new Set(['left'])),null);
 assert.equal(movementTarget({...p,mapId:'b'},map,new Set(['left'])),null);
});
