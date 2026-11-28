import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldSession} from '../src/client/world-session.mjs';
test('recovery restores server position and settles persisted battle',async()=>{
 const calls=[],api={
 position:async id=>{calls.push(['position',id]);return {position:{mapId:'forest',x:10,y:20}};},
 status:async()=>({battle:{id:'b',status:'running'}}),
 settle:async(id,b)=>{calls.push(['settle',id,b]);return {battle:{id:b,status:'running',version:'2'}};},
 stop:async()=>({battle:{id:'b',status:'finished',pendingLoot:[{quantity:2}]}}),
 move:async()=>{throw Error('unexpected');}
 };
 const s=createWorldSession(api,'hero');
 await assert.rejects(s.move(1,2),/world_recovery_required/);
 const state=await s.recover();
 assert.equal(state.position.mapId,'forest');assert.equal(state.battle.version,'2');
 state.position.x=999;assert.equal(s.snapshot().position.x,10);
 assert.deepEqual(calls,[['position','hero'],['settle','hero','b']]);
 const stopped=await s.stop();assert.equal(stopped.battle.pendingLoot[0].quantity,2);
});
test('commands serialize and uncertain writes require recovery without blind retries',async()=>{
 let x=0,attempts=0,fail=false;
 const api={position:async()=>({position:{x}}),status:async()=>({battle:null}),move:async(_id,next)=>{
  attempts++;x=next;if(fail)throw Error('network');return {position:{x}};
 }};
 const s=createWorldSession(api,'hero');await s.recover();
 const [a,b]=await Promise.all([s.move(1,0),s.move(2,0)]);
 assert.equal(a.position.x,1);assert.equal(b.position.x,2);
 fail=true;await assert.rejects(s.move(3,0),/network/);
 assert.equal(s.needsRecovery(),true);
 await assert.rejects(s.move(4,0),/world_recovery_required/);assert.equal(attempts,3);
 assert.equal((await s.recover()).position.x,3);
});
