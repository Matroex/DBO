import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {DailyActivityService} from '../src/character/daily-activities.mjs';
import {openUsableItem} from '../src/inventory/usable-items.mjs';
test('shop and chest receipts preserve exact rewards and debit once',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const account=await new AuthService(pool).register('usable_'+randomUUID().slice(0,8),'test-password');
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,1,0,$3) RETURNING id",[account.id,'Usable '+randomUUID().slice(0,8),rev.id]);
  const daily=new DailyActivityService(pool),operationId=randomUUID();
  await assert.rejects(daily.buy(account.id,hero.id,operationId),/Insufficient funds/);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'dragon_coin',2)",[hero.id]);
  const [a,b]=await Promise.all([daily.buy(account.id,hero.id,operationId),daily.buy(account.id,hero.id,operationId)]);
  assert.equal(a.coins,'1');assert.equal(b.coins,'1');assert.equal([a,b].filter(x=>x.receipt.replayed).length,1);
  const {rows:[bag]}=await pool.query("SELECT id,quantity FROM inventory_items WHERE character_id=$1 AND definition_id='senzu-bean-bag'",[hero.id]);assert.equal(bag.quantity,'1');
  const openId=randomUUID(),open=async(itemId,operationId)=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await openUsableItem(c,{characterId:hero.id,itemId,operationId});await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
  assert.equal((await open(bag.id,openId)).replayed,false);assert.equal((await open(bag.id,openId)).replayed,true);
  const {rows}=await pool.query("SELECT definition_id,sum(quantity)::text AS quantity FROM inventory_items WHERE character_id=$1 GROUP BY definition_id ORDER BY definition_id",[hero.id]);
  assert.deepEqual(Object.fromEntries(rows.map(x=>[x.definition_id,x.quantity])),{'zen-bean-red':'600','zen-bean-blue':'100','zen-bean-purple':'50','zen-bean-green':'50'});
  await assert.rejects(open(bag.id,randomUUID()),/Item not available/);
  await assert.rejects(open(bag.id,operationId),/item_operation_conflict/);
 }finally{await pool.end();}
});
