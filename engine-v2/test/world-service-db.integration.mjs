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
 await assert.rejects(service.start(owner,id,'forest:mob:0'));
 await assert.rejects(service.settle(other,id,battle.id),/not_found/);
 let row=await service.settle(owner,id,battle.id);
 assert.ok(row.state.kills>0);
 assert.ok(BigInt(row.state.earnedXp)>0n);
 assert.ok(BigInt(row.state.earnedGold)>0n);
 assert.equal((await pool.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[id])).rows[0].balance,row.state.earnedGold);
 // Finish this test battle through the persisted state to exercise claim replay, not the expiry clock.
 await pool.query("UPDATE active_world_battles SET status='finished',state=jsonb_set(state,'{status}','\"finished\"') WHERE id=$1",[battle.id]);
 const claims=await Promise.all([service.claim(owner,id,battle.id),service.claim(owner,id,battle.id)]);
 assert.equal(claims.filter(x=>x.replayed).length,1);
 assert.deepEqual(claims[0].items,claims[1].items);
 }finally{await pool.end();}
});
