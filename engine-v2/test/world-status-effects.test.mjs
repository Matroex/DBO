import test from 'node:test';
import assert from 'node:assert/strict';
import {publicWorldStatus} from '../src/battle/world-status-http.mjs';
test('remaining effect durations use processed battle time',()=>{
 const row={id:'battle',encounter_id:'laguna:mob:0',status:'running',version:1,state:{started:1000,processedThrough:5000,status:'running',kills:0,hero:{hp:200,ki:100,maxHp:300,maxKi:500,greenUntil:9000},enemies:[{id:'mob',hp:50,max:100,stunnedUntil:6500,bleedTicks:3},{id:'mob2',hp:100,max:100,stunnedUntil:4000,bleedTicks:0}]}};
 const state=publicWorldStatus(row);
 assert.equal(state.hero.greenRemainingMs,4000);
 assert.equal(state.enemies[0].stunRemainingMs,1500);
 assert.equal(state.enemies[0].bleedTicks,3);
 assert.equal(state.enemies[1].stunRemainingMs,0);
});
