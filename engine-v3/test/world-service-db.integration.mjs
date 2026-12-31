import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {WorldService} from '../src/battle/world-service.mjs';
import {buildWorldStart,buildWorldContext} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';
test('world battle settles server-derived rewards and claims once',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
 const account=async()=>(await pool.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['world_'+randomUUID(),'test'])).rows[0].id;
 const owner=await account(),other=await account();
 const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,'World Test','saiyan',0) RETURNING id",[owner])).rows[0].id;
 for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,100000)',[id,stat]);
 // Backdate the start by 30 seconds to exercise a bounded settlement without sleeping.
 const service=new WorldService(pool,{buildStart:(c,args)=>buildWorldStart(c,args,Date.now()-30000),buildContext:(c,s,r)=>buildWorldContext(c,s,r,()=>.99),calculateKill:(c,r,k)=>calculateWorldKill(c,r,k,()=>.99)});
 await assert.rejects(service.start(other,id,'forest:mob:0'),/not_found/);
 const battle=await service.start(owner,id,'forest:mob:0');
 await assert.rejects(service.start(owner,id,'forest:mob:0'),/world_battle_busy/);
 await assert.rejects(service.settle(other,id,battle.id),/not_found/);
 let row=await service.settle(owner,id,battle.id);
 assert.ok(row.state.kills>0);
 assert.ok(BigInt(row.state.earnedXp)>0n);
 assert.ok(BigInt(row.state.earnedGold)>0n);
 assert.equal((await pool.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[id])).rows[0].balance,row.state.earnedGold);
 const {rows:[green]}=await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'zen-bean-green','common',2,0) RETURNING id",[id]);
 const manual={color:'green',operationId:randomUUID()};
 await assert.rejects(service.useBean(other,id,battle.id,manual),/not_found/);
 const results=await Promise.all([service.useBean(owner,id,battle.id,manual),service.useBean(owner,id,battle.id,manual)]);
 assert.deepEqual(results[0].receipt,results[1].receipt);assert.equal(results[0].receipt.color,'green');
 assert.equal((await pool.query('SELECT quantity FROM inventory_items WHERE id=$1',[green.id])).rows[0].quantity,'1');
 assert.equal((await pool.query("SELECT expires_at FROM character_zen_effects WHERE character_id=$1 AND color='green'",[id])).rows[0].expires_at.getTime(),results[0].receipt.at+600000);
 await assert.rejects(service.useBean(owner,id,battle.id,{...manual,color:'blue'}),/item_operation_conflict/);
 await assert.rejects(service.stop(other,id,battle.id),/not_found/);
 row=await service.stop(owner,id,battle.id);
 assert.equal(row.status,'finished');
 assert.equal(row.state.outcome,'stopped');
 assert.ok(row.state.stopRequestedAt>=row.state.started);
 const replay=await service.useBean(owner,id,battle.id,manual);assert.deepEqual(replay.receipt,results[0].receipt);
 const stopped=await service.settle(owner,id,battle.id);
 assert.deepEqual(stopped.state,row.state);
 assert.equal(String(stopped.version),String(row.version));
 // Deterministic fixture: guarantee outstanding loot even if random drop rolls yielded none.
 await pool.query("UPDATE active_world_battles SET state=jsonb_set(state,'{pendingLoot}', '[{\"definitionId\":\"fixture\",\"qualityId\":\"fixture\",\"quantity\":1}]'::jsonb) WHERE id=$1",[battle.id]);
 await assert.rejects(service.start(owner,id,'forest:mob:0'),/world_loot_pending/);
 await pool.query('UPDATE active_world_battles SET state=$2::jsonb WHERE id=$1',[battle.id,JSON.stringify(row.state)]);
 // Failed preflight must leave both inventory and pending loot untouched.
 const originalInventory=(await pool.query('SELECT id,quantity FROM inventory_items WHERE character_id=$1 ORDER BY id',[id])).rows;
 const originalGold=(await pool.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[id])).rows[0].balance;
 for(const [loot,error] of [
  [[{definitionId:'dragon-ball-dust',qualityId:'common',quantity:1},{definitionId:'dragon-ball-dust',qualityId:'invalid-quality',quantity:1}],/Invalid item definition or quality/],
  [[{definitionId:'dragon-ball-dust',qualityId:'common',quantity:1},{definitionId:'george',qualityId:'common',quantity:181}],/Inventory full/] // George się nie łączy w stos, a IV–VI mają 180 pól.
 ]){
  const pending={...row.state,pendingLoot:loot,lootClaimed:false};
  await pool.query('UPDATE active_world_battles SET state=$2::jsonb WHERE id=$1',[battle.id,JSON.stringify(pending)]);
  await assert.rejects(service.claim(owner,id,battle.id),error);
  assert.deepEqual((await pool.query('SELECT state FROM active_world_battles WHERE id=$1',[battle.id])).rows[0].state,pending);
  assert.deepEqual((await pool.query('SELECT id,quantity FROM inventory_items WHERE character_id=$1 ORDER BY id',[id])).rows,originalInventory);
  assert.equal((await pool.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[id])).rows[0].balance,originalGold);
 }
 await pool.query('UPDATE active_world_battles SET state=$2::jsonb WHERE id=$1',[battle.id,JSON.stringify(row.state)]);
 const claims=await Promise.all([service.claim(owner,id,battle.id),service.claim(owner,id,battle.id)]);
 assert.equal(claims.filter(x=>x.replayed).length,1);
 assert.deepEqual(claims[0].items,claims[1].items);
 }finally{await pool.end();}
});
