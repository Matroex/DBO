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

test('session starts battles and refreshes authoritative loot state after claim',async()=>{
 let battle=null;const calls=[];
 const api={position:async()=>({position:{x:10,y:20}}),status:async()=>({battle}),
 start:async(id,encounter)=>{calls.push(['start',id,encounter]);battle={id:'b',status:'running'};return {battle};},
 stop:async()=>{battle={id:'b',status:'finished',lootClaimed:false,pendingLoot:[{quantity:2}]};return {battle};},
 claim:async(id,b,sell)=>{calls.push(['claim',id,b,sell]);battle={...battle,lootClaimed:true,pendingLoot:[]};return {items:[],soldGold:'10'};}
 };
 const s=createWorldSession(api,'hero');await s.recover();
 assert.equal((await s.start('forest:mob:0')).battle.status,'running');
 await s.stop();
 await assert.rejects(s.start('forest:mob:0'),/world_loot_pending/);
 await s.recover();
 const selection=[0];const pending=s.claim(selection);selection.push(1);
 const result=await pending;
 assert.equal(result.battle.lootClaimed,true);
 assert.deepEqual(result.battle.pendingLoot,[]);
 assert.equal(result.lastClaim.soldGold,'10');
 assert.deepEqual(calls,[['start','hero','forest:mob:0'],['claim','hero','b',[0]]]);
});
test('lost claim response is reconciled without resending sale command',async()=>{
 let battle={id:'b',status:'finished',lootClaimed:false,pendingLoot:[{quantity:1}]},attempts=0;
 const api={position:async()=>({position:null}),status:async()=>({battle}),claim:async()=>{attempts++;battle={...battle,lootClaimed:true,pendingLoot:[]};throw Error('network');}};
 const s=createWorldSession(api,'hero');await s.recover();
 await assert.rejects(s.claim([0]),/network/);
 await assert.rejects(s.claim([0]),/world_recovery_required/);
 assert.equal((await s.recover()).battle.lootClaimed,true);
 assert.equal(attempts,1);
});
