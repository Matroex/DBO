import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {FishingService} from '../src/character/fishing.mjs';
import {TrainingService} from '../src/character/training-service.mjs';
import {changeWallet} from '../src/economy/wallet.mjs';
import {add,openUsableItem} from '../src/inventory/usable-items.mjs';

test('fishing from the fisherman to fried fish: server time, blocks and no duplicates',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const make=async()=>{
   const account=await new AuthService(pool).register('fish_'+randomUUID().slice(0,8),'test-password');
   const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,1,0,$3) RETURNING id",[account.id,'Fish '+randomUUID().slice(0,8),rev.id]);
   await pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'test',0,0,now())",[hero.id]);
   return {account:account.id,id:hero.id};
  };
  const me=await make(),other=await make();
  const tx=async run=>{const c=await pool.connect();try{await c.query('BEGIN');await run(c);await c.query('COMMIT');}finally{c.release();}};
  const have=async definition=>Number((await pool.query('SELECT COALESCE(sum(quantity),0) AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[me.id,definition])).rows[0].n);
  let roll=0;
  const service=new FishingService(pool,{loadMap:async()=>({npc:[{fisher:true,x:0,y:0}],fishing:[{x:10,y:0}]}),rng:()=>roll});
  await assert.rejects(service.start(me.account,me.id),/fishing_locked/);
  await assert.rejects(service.start(other.account,me.id),/not_found/);
  const [first,again]=await Promise.all([service.gift(me.account,me.id),service.gift(me.account,me.id)]);
  assert.equal([first,again].filter(r=>r.given).length,1);
  assert.equal(await have('wedka'),1);
  await assert.rejects(service.start(me.account,me.id),/fishing_no_bait/);

  await tx(c=>changeWallet(c,{characterId:me.id,currencyId:'gold',delta:100000n,operationId:randomUUID(),reason:'test'}));
  const purchase={itemId:'przyneta-kukurydza',quantity:100,price:100,operationId:randomUUID()};
  await Promise.all([service.buy(me.account,me.id,purchase),service.buy(me.account,me.id,purchase)]);
  assert.equal(await have('przyneta-kukurydza'),100);

  const started=await service.start(me.account,me.id);
  assert.equal(started.session.finished,false);
  assert.equal(await have('przyneta-kukurydza'),0);
  await assert.rejects(service.start(me.account,me.id),/fishing_active/);
  await assert.rejects(service.claim(me.account,me.id),/fishing_active/);
  await assert.rejects(new TrainingService(pool).start(me.account,me.id,'strength',1),/fishing_active/);
  await assert.rejects(pool.query('UPDATE character_world_location SET position_x=5 WHERE character_id=$1',[me.id]),/fishing_active/);
  await assert.rejects(pool.query('DELETE FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[me.id,'wedka']),/fishing_active/);

  // 40 minut później: każdy rzut udany i „rzadki”, więc 40 małży i 30 punktów na wędce (próg +0).
  await pool.query("UPDATE fishing_sessions SET starts_at=starts_at-interval '40 minutes',ends_at=ends_at-interval '40 minutes' WHERE character_id=$1",[me.id]);
  const later=await service.read(me.account,me.id);
  assert.deepEqual(later.session.loot,{malz:40});
  assert.equal(later.rods[0].points,30);
  assert.equal((await service.read(me.account,me.id)).session.attempts,40);
  const stopped=await service.stop(me.account,me.id);
  assert.equal(stopped.session.finished,true);
  assert.deepEqual(stopped.session.loot,{malz:40,'przyneta-kukurydza':60});
  await Promise.all([service.claim(me.account,me.id),service.claim(me.account,me.id)]);
  assert.equal(await have('malz'),40);
  assert.equal(await have('przyneta-kukurydza'),60);
  await pool.query('UPDATE character_world_location SET position_x=5 WHERE character_id=$1',[me.id]);

  const upgrade={rodId:later.rodId,level:0,operationId:randomUUID()};
  const [up,replay]=await Promise.all([service.upgrade(me.account,me.id,upgrade),service.upgrade(me.account,me.id,upgrade)]);
  assert.deepEqual([up.result.upgrade,replay.result.upgrade],[{success:true,level:1},{success:true,level:1}]);
  assert.equal(up.rods[0].level,1);assert.equal(up.rods[0].points,0);

  const opening={operationId:randomUUID()};
  await Promise.all([service.open(me.account,me.id,opening),service.open(me.account,me.id,opening)]);
  assert.equal(await have('malz'),0);

  await tx(c=>add(c,me.id,rev.id,'ryba-karp',3));
  const killed=await service.kill(me.account,me.id,{itemId:null,operationId:randomUUID()});
  assert.equal(killed.result.killed,3);assert.equal(await have('zabita-karp'),3);
  await service.fry(me.account,me.id,{itemId:'zabita-karp',operationId:randomUUID()});
  assert.equal(await have('smazona-karp'),1);
  const {rows:[meal]}=await pool.query("SELECT id FROM inventory_items WHERE character_id=$1 AND definition_id='smazona-karp'",[me.id]);
  await tx(c=>openUsableItem(c,{characterId:me.id,itemId:meal.id,operationId:randomUUID()}));
  assert.equal((await pool.query("SELECT 1 FROM character_shop_effects WHERE character_id=$1 AND item_id='ryba:xp:5:smazona-karp'",[me.id])).rowCount,1);

  // Atak na łowiącego odrzuca baza.
  await service.start(me.account,me.id).catch(e=>assert.fail(e));
  assert.equal((await pool.query('SELECT fishing_active($1) AS busy',[me.id])).rows[0].busy,true);
 }finally{await pool.end();}
});
