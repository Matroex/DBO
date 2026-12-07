import test from 'node:test';
import assert from 'node:assert/strict';
import {towerFrame} from '../src/client/tower-session.mjs';
test('tower view interpolates between physics ticks but never through a knock-down',()=>{
 const a={x:160,height:100,recoveryUntil:0},b={x:170,height:104,recoveryUntil:0};
 assert.deepEqual(towerFrame(a,b,.5),{x:165,height:102});
 assert.deepEqual(towerFrame(a,b,9),{x:170,height:104});
 assert.deepEqual(towerFrame(a,{x:160,height:0,recoveryUntil:30},.5),{x:160,height:0});
 assert.deepEqual(towerFrame(null,b,.5),{x:170,height:104});
});
