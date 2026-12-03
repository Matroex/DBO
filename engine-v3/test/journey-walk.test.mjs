import test from 'node:test';import assert from 'node:assert/strict';
import {findTestWalk} from './helpers/journey-walk.mjs';
import {validateWorldStep} from '../src/battle/world-movement.mjs';
test('journey test planner avoids wall instead of teleporting across it',()=>{
 const geometry={width:100,height:100,blocked:[[40,0,50,65]]},start={x:20,y:20};
 const path=findTestWalk(geometry,start,p=>p.x>=80&&p.y<=25);
 assert.ok(path?.length);let previous=start;
 for(const p of path){validateWorldStep(geometry,previous,p,10);previous=p;}
 assert.ok(path.some(p=>p.y>65));assert.ok(previous.x>=80);
 assert.equal(findTestWalk({...geometry,blocked:[[40,0,50,100]]},start,p=>p.x>=80),null);
});
