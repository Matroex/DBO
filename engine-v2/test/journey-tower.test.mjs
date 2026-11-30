import test from 'node:test';import assert from 'node:assert/strict';
import {findTowerInputs} from './helpers/journey-tower.mjs';
import {initialTowerState,advanceTower,TOWER_SUMMIT} from '../src/battle/tower-climb.mjs';
test('journey tower planner clears real collision physics without editing state',()=>{
 const inputs=findTowerInputs();assert.ok(inputs);assert.equal(inputs.length,334);
 let state=initialTowerState();
 for(const input of inputs){const next=advanceTower(state,input);assert.ok(next.height>state.height);state=next;}
 assert.equal(state.height,TOWER_SUMMIT);assert.equal(state.cleared,true);
});
