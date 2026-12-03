import test from 'node:test';
import assert from 'node:assert/strict';
import {pendingLootBattle,receiveBattleLoot} from '../src/client/loot-receipt.mjs';
test('only a finished unclaimed battle offers loot',()=>{
 const world={available:true,battle:{id:'b',status:'finished',lootClaimed:false,pendingLoot:[{}]}};
 assert.equal(pendingLootBattle(world),'b');
 for(const patch of [{status:'running'},{lootClaimed:true},{pendingLoot:[]}])assert.equal(pendingLootBattle({...world,battle:{...world.battle,...patch}}),null);
 assert.equal(pendingLootBattle({...world,available:false}),null);
});
test('receipt recovery repeats only the original battle claim, with no automatic sale',async()=>{
 const calls=[],api={claimBattle:async(...args)=>{calls.push(args);if(calls.length===1)throw Error('network');return {replayed:true,items:[],soldGold:'0'};}};
 await assert.rejects(receiveBattleLoot(api,'hero','battle'),/network/);
 const result=await receiveBattleLoot(api,'hero','battle');
 assert.deepEqual(calls,[['hero','battle',[]],['hero','battle',[]]]);
 assert.equal(result.replayed,true);
 await assert.rejects(receiveBattleLoot({claimBattle:async()=>({})},'hero','battle'),/invalid_loot_receipt/);
});
