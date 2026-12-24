import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {PowerTowerService} from '../src/character/power-tower.mjs';
import {createStagingWorldService} from '../src/battle/world-adapters.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {publishRevision} from './helpers/publish-revision.mjs';
import {TrainingService} from '../src/character/training-service.mjs';
import {SpiritService} from '../src/character/spirit-session.mjs';
import {FishingService} from '../src/character/fishing.mjs';
import {settleStaleWorldBattles} from '../src/battle/world-worker.mjs';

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
  await pool.query("UPDATE content_definitions SET data=jsonb_set(data,'{rewards}',$2::jsonb)||'{\"maxHours\":2}'::jsonb WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='power_tower'",[published,JSON.stringify([{floor:2,gold:50,zeni:200,items:[{itemId:'zen-bean-red',quantity:3}]}])]);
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
  assert.equal(view.battle.maxDurationMs,2*3600000);
  for(const dungeon of dungeons)await assert.rejects(world.start(owner,id,dungeon),/world_battle_busy/);
  await assert.rejects(tower.start(owner,id),/world_battle_busy/);
  await assert.rejects(tower.reset(owner,id),/tower_running/);
  await assert.rejects(world.start(owner,id,'forest:mob:0'),/world_battle_busy/);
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

// [51] Limit jednej wspinaczki i aktywności równoległe.
test('power tower: 12 h limit, loss before it, and training, spirit and fishing in parallel',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const tower=new PowerTowerService(pool),world=createStagingWorldService(pool),training=new TrainingService(pool),spirit=new SpiritService(pool);
  const fishing=new FishingService(pool,{loadMap:async()=>({npc:[{fisher:true,x:0,y:0}],fishing:[{x:10,y:0}]}),rng:()=>0});
  const revisionId=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const make=async power=>{
   const owner=(await pool.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['tower_'+randomUUID(),'test'])).rows[0].id;
   const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,7,0,$3) RETURNING id",[owner,'T'+randomUUID().slice(0,8),revisionId])).rows[0].id;
   for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3)',[id,stat,power]);
   await pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'test',0,0,now())",[id]);
   await pool.query("INSERT INTO character_quest_progress(character_id,quest_id,revision_id,step_index) VALUES($1,'forest-roshi',$2,1)",[id,revisionId]);
   return {owner,id};
  };
  const stateOf=async battleId=>(await pool.query('SELECT status,state FROM active_world_battles WHERE id=$1',[battleId])).rows[0];
  // Cofa wspinaczkę: start o `ago` ms temu, a przeliczone jest wszystko poza ostatnimi `left` ms od startu + `done`.
  const rewind=async(battleId,ago,done=0)=>{
   const {state}=await stateOf(battleId),started=Date.now()-ago,at=started+done;
   Object.assign(state,{started,processedThrough:at,nextHeroAttack:at+100,nextRegen:at+100,nextZenUse:at+100});
   for(const e of state.enemies){e.nextAttack=at+100;if(e.nextHealAt)e.nextHealAt=at+20000;if(e.nextCastAt)e.nextCastAt=at+30000;}
   await pool.query('UPDATE active_world_battles SET state=$2::jsonb WHERE id=$1',[battleId,JSON.stringify(state)]);
  };
  const climb=async h=>(await tower.start(h.owner,h.id)).battle.id;
  // Zenkai raz za każde piętro: suma = piętra × 2 × poziom.
  const checkZenkai=async h=>{const v=await tower.view(h.owner,h.id);assert.equal(Object.values(v.zenkai).reduce((n,x)=>n+Number(x),0),v.floor*2*7);return v;};
  const settle=async(h,battleId)=>{
   await rewind(battleId,60000);
   await Promise.all([world.settle(h.owner,h.id,battleId),world.settle(h.owner,h.id,battleId)]);
   assert.equal((await stateOf(battleId)).status,'running');
   await checkZenkai(h);
  };
  const end=async(h,battleId)=>{
   await world.stop(h.owner,h.id,battleId);
   await pool.query(`UPDATE active_world_battles SET state=state||'{"lootClaimed":true}'::jsonb WHERE id=$1`,[battleId]);
  };

  // Limit 12 h kończy wspinaczkę także bez otwartej gry (sam worker), a następną można zacząć od razu.
  const hero=await make(20000),limit=43200000;
  let battleId=await climb(hero);
  assert.equal((await stateOf(battleId)).state.clockRules.maxDurationMs,limit);
  await rewind(battleId,limit+60000,limit-180000);
  await settleStaleWorldBattles(pool,world);
  let battle=await stateOf(battleId);
  assert.deepEqual([battle.status,battle.state.outcome,battle.state.processedThrough-battle.state.started],['finished','expired',limit]);
  const after=await checkZenkai(hero);
  assert.ok(after.floor>=1,'floor '+after.floor);
  if(after.battle)await world.claim(hero.owner,hero.id,battleId);
  await end(hero,await climb(hero));
  // Porażka kończy wspinaczkę przed limitem.
  const weak=await make(1),lost=await climb(weak);
  await rewind(lost,600000);
  await settleStaleWorldBattles(pool,world);
  battle=await stateOf(lost);
  assert.deepEqual([battle.status,battle.state.outcome],['finished','loss']);
  assert.equal((await tower.view(weak.owner,weak.id)).floor,0);

  const strength=async()=>Number((await pool.query("SELECT value FROM character_stats WHERE character_id=$1 AND stat_id='strength'",[hero.id])).rows[0].value);
  const age=()=>pool.query("UPDATE training_jobs SET starts_at=starts_at-interval '2 hours',ends_at=ends_at-interval '2 hours' WHERE character_id=$1 AND status='active'",[hero.id]);
  await fishing.gift(hero.owner,hero.id);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',100000) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=100000",[hero.id]);
  await fishing.buy(hero.owner,hero.id,{itemId:'przyneta-kukurydza',quantity:100,price:100,operationId:randomUUID()});
  for(const towerFirst of [false,true]){
   const both=async start=>{
    if(towerFirst){const id=await climb(hero);await start();return id;}
    await start();return climb(hero);
   };
   // Trening.
   const before=await strength();let job;
   battleId=await both(async()=>{job=await training.start(hero.owner,hero.id,'strength',1);});
   await settle(hero,battleId);
   await assert.rejects(world.start(hero.owner,hero.id,'forest:mob:0'),/activity_busy|world_battle_busy/);
   await age();
   await training.finish(hero.owner,hero.id,job.id);
   await training.finish(hero.owner,hero.id,job.id);
   assert.equal(await strength(),before+job.parameters.reward);
   await end(hero,battleId);
   // Rozwój duchowy.
   battleId=await both(()=>spirit.start(hero.owner,hero.id,1));
   await settle(hero,battleId);
   await age();
   assert.equal((await spirit.status(hero.owner,hero.id)).session.status,'completed');
   await end(hero,battleId);
   // Łowienie.
   battleId=await both(()=>fishing.start(hero.owner,hero.id));
   await settle(hero,battleId);
   // Cień na planecie nie rusza łowiącego i nie psuje rozliczenia końca wspinaczki.
   await pool.query("INSERT INTO planet_presence(character_id,planet_id,guild_id,origin_map_id,origin_x,origin_y,shadow) VALUES($1,'x',$2,'test',0,0,true)",[hero.id,randomUUID()]);
   await end(hero,battleId);
   assert.equal((await pool.query('SELECT shadow FROM planet_presence WHERE character_id=$1',[hero.id])).rows[0].shadow,true);
   await pool.query('DELETE FROM planet_presence WHERE character_id=$1',[hero.id]);
   await pool.query("UPDATE fishing_sessions SET starts_at=starts_at-interval '2 hours',ends_at=ends_at-interval '2 hours' WHERE character_id=$1",[hero.id]);
   await fishing.claim(hero.owner,hero.id);
   await pool.query("DELETE FROM inventory_items WHERE character_id=$1 AND definition_id<>'wedka'",[hero.id]);
   if(!towerFirst)await fishing.buy(hero.owner,hero.id,{itemId:'przyneta-kukurydza',quantity:100,price:100,operationId:randomUUID()});
  }
 }finally{await pool.end();}
});
