import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {PowerTowerService} from '../src/character/power-tower.mjs';
import {createStagingWorldService} from '../src/battle/world-adapters.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {publishRevision} from './helpers/publish-revision.mjs';

test('power tower: offline climb, Zenkai once per floor, reset, rewards and loot',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let restore;
 try{
  const account=async()=>(await pool.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['tower_'+randomUUID(),'test'])).rows[0].id;
  const owner=await account(),other=await account();
  const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',0,7) RETURNING id",[owner,'T'+randomUUID().slice(0,8)])).rows[0].id;
  for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,20000)',[id,stat]);
  const tower=new PowerTowerService(pool),world=createStagingWorldService(pool);
  // Opublikowanych definicji nie można edytować, więc test publikuje własną wersję z progiem i sprzedawalną fasolką.
  const old=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const published=(await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[old])).rows[0].id;
  await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[old,published]);
  await pool.query("UPDATE content_definitions SET data=jsonb_set(data,'{rewards}',$2::jsonb) WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='power_tower'",[published,JSON.stringify([{floor:2,gold:50,zeni:200,items:[{itemId:'zen-bean-red',quantity:3}]}])]);
  await pool.query("UPDATE content_definitions SET data=data||'{\"sellable\":true,\"sell\":10}'::jsonb WHERE revision_id=$1 AND kind='item' AND definition_id='zen-bean-red'",[published]);
  await publishRevision(pool,old,published);
  restore=()=>publishRevision(pool,published,old);
  const vitals=async()=>(await pool.query('SELECT * FROM character_current_vitals WHERE character_id=$1',[id])).rows;
  const before=await vitals();
  await assert.rejects(tower.view(other,id),/not_found/);
  await assert.rejects(tower.start(other,id),/not_found/);
  // Wysoka Wieża (auto i ręczna) ma tę samą blokadę co mapa: trening i rozwój duchowy, potem trwająca walka (niżej).
  const dungeons=['mountainlake:dungeon','mountainlake:dungeon-manual'];
  for(const kind of ['body','spirit']){
   await pool.query("INSERT INTO training_jobs(character_id,revision_id,kind,status,starts_at,ends_at,parameters) VALUES($1,$2,$3,'active',now(),now()+interval '1 hour','{}')",[id,published,kind]);
   for(const dungeon of dungeons)await assert.rejects(world.start(owner,id,dungeon),/activity_busy/);
   await pool.query('DELETE FROM training_jobs WHERE character_id=$1',[id]);
  }
  let view=await tower.start(owner,id);
  const battleId=view.battle.id;
  for(const dungeon of dungeons)await assert.rejects(world.start(owner,id,dungeon),/world_battle_busy/);
  await assert.rejects(tower.start(owner,id),/world_battle_busy/);
  await assert.rejects(tower.reset(owner,id),/tower_running/);
  await assert.rejects(world.start(owner,id,'forest:mob:0'),/world_battle_busy/);
  await assert.rejects(pool.query("INSERT INTO training_jobs(character_id,revision_id,kind,status,starts_at,ends_at) VALUES($1,$2,'body','active',now(),now()+interval '1 hour')",[id,published]));
  // Dwie godziny nieobecności liczone równolegle: postęp i Zenkai bez duplikatów.
  await pool.query("UPDATE active_world_battles SET state=state||jsonb_build_object('started',$2::bigint,'processedThrough',$2::bigint,'nextHeroAttack',$2::bigint,'nextRegen',$2::bigint,'nextZenUse',$2::bigint) WHERE id=$1",[battleId,Date.now()-600000]);
  await pool.query("UPDATE active_world_battles SET state=jsonb_set(state,'{enemies}',(SELECT jsonb_agg(e||jsonb_build_object('nextAttack',(state->>'processedThrough')::bigint)) FROM jsonb_array_elements(state->'enemies') e)) WHERE id=$1",[battleId]);
  await Promise.all([world.settle(owner,id,battleId),world.settle(owner,id,battleId),world.settle(owner,id,battleId)]);
  await world.stop(owner,id,battleId);
  view=await tower.view(owner,id);
  assert.ok(view.floor>=2,'floor '+view.floor);
  assert.equal(Object.values(view.zenkai).reduce((n,v)=>n+Number(v),0),view.floor*2*7);
  assert.equal(view.bestFloor,view.floor);
  assert.equal(view.battle.status,'finished');
  assert.deepEqual(await vitals(),before);
  const snapshot=await loadPlayerSnapshot(pool,id,published);
  assert.equal(snapshot.stats.strength,20000+Number(view.zenkai.strength));
  // Nagroda za próg raz.
  assert.equal(view.earnedCount,1);
  const claims=await Promise.allSettled([tower.claimRewards(owner,id),tower.claimRewards(owner,id)]);
  assert.deepEqual(claims.map(c=>c.status).sort(),['fulfilled','rejected']);
  assert.equal((await pool.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='zeni'",[id])).rows[0].balance,'200');
  // Sprzedaż zaznaczonych: reszta zostaje, powtórka nic nie sprzedaje.
  await pool.query(`UPDATE active_world_battles SET state=state||'{"pendingLoot":[{"definitionId":"zen-bean-red","qualityId":"common","quantity":1},{"definitionId":"senzu-bean-bag","qualityId":"common","quantity":1}],"lootClaimed":false}'::jsonb WHERE id=$1`,[battleId]);
  view=await tower.view(owner,id);
  await assert.rejects(tower.start(owner,id),/world_loot_pending/);
  const sale={battleId,version:view.battle.version,sell:[0]};
  view=await tower.sell(owner,id,sale);
  assert.deepEqual(view.battle.pendingLoot.map(i=>i.definitionId),['senzu-bean-bag']);
  await assert.rejects(tower.sell(owner,id,sale),/tower_loot_changed/);
  assert.equal((await world.claim(owner,id,battleId)).items.length,1);
  // Reset za Zeni: Zenkai zostaje, nagroda nie wraca, a przy braku Zeni nic się nie zmienia.
  const results=await Promise.allSettled([tower.reset(owner,id),tower.reset(owner,id)]);
  assert.deepEqual(results.map(r=>r.status).sort(),['fulfilled','rejected']);
  const after=await tower.view(owner,id);
  assert.equal(after.floor,0);assert.equal(after.bestFloor,view.bestFloor);assert.deepEqual(after.zenkai,view.zenkai);
  assert.equal((await pool.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='zeni'",[id])).rows[0].balance,'100');
  await assert.rejects(tower.claimRewards(owner,id),/tower_no_rewards/);
  await pool.query('UPDATE character_power_tower SET floor=1 WHERE character_id=$1',[id]);
  await pool.query("UPDATE wallets SET balance=0 WHERE character_id=$1 AND currency_id='zeni'",[id]);
  await assert.rejects(tower.reset(owner,id),/Insufficient funds/);
  assert.equal((await tower.view(owner,id)).floor,1);
 }finally{try{await restore?.();}finally{await pool.end();}}
});
