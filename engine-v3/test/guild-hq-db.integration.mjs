import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {resetContentCache} from '../src/content/content-cache.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {changeGuildHq,guildHqView,guildLevelRequirement} from '../src/character/guild-hq.mjs';
import {hqMap} from '../src/character/guild-hq-map.mjs';
import {tileRegistry,presenceViewer} from '../src/battle/world-presence.mjs';
import {fightOnMap} from '../src/battle/pvp-map.mjs';
import {buildWorldStart} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';
import {reachableTiles} from '../src/character/dragon-balls.mjs';
import {randomUUID} from 'node:crypto';
import {hqEffects} from '../src/character/guild-hq-rules.mjs';
import {loadGuildBonuses} from '../src/character/guild-bonuses.mjs';
import {loadTrainingModifiers} from '../src/character/training-service.mjs';
import {attackPlanet} from '../src/character/guild-conquest.mjs';
import {planetMapId} from '../src/character/guild-planets.mjs';
import {guildTrainingView,changeGuildTraining} from '../src/character/guild-training.mjs';
import {TrainingService} from '../src/character/training-service.mjs';
import {changeWallet} from '../src/economy/wallet.mjs';

test('guild level costs: 1 million, ×1.5 up to level 10, then ×2',()=>{
 assert.equal(guildLevelRequirement(1),1000000n);
 assert.equal(guildLevelRequirement(2),1500000n);
 assert.equal(guildLevelRequirement(3),2250000n);
 assert.equal(guildLevelRequirement(10),guildLevelRequirement(9)*2n);
});

test('every part of the headquarters map can be walked to from the entrance',()=>{
 const {map,geometry}=hqMap(),tiles=reachableTiles({...map,geometry});
 const near=(marker,radius)=>tiles.some(t=>Math.hypot(t.x-marker.x,t.y-marker.y)<radius);
 assert.equal(map.terrain.tiles.length,900);
 assert.ok(near(map.mobs,60),'mob spot');assert.ok(near(map.boss,60),'boss spot');
});

test('headquarters: travel, shadow on the old tile, attack, scaled mobs, shared EXP, level up and leaving the guild',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async login=>{
   const account=await auth.register(login+suffix,'test-password'),hero=await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'});
   return {account:account.id,id:hero.id};
  };
  const member=await make('hq_m'),mate=await make('hq_n'),stranger=await make('hq_s');
  const guild=async(leader,tag)=>{const {rows:[g]}=await pool.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',[tag+suffix,tag+suffix.slice(-3).toUpperCase(),leader.id]);await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[g.id,leader.id]);return g.id;};
  const mine=await guild(member,'H');await guild(stranger,'O');
  await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[mine,mate.id]);
  const where=async who=>(await pool.query('SELECT map_id,position_x AS x,position_y AS y FROM character_world_location WHERE character_id=$1',[who.id])).rows[0];
  const place=(who,map,x,y)=>pool.query('UPDATE character_world_location SET map_id=$2,position_x=$3,position_y=$4 WHERE character_id=$1',[who.id,map,x,y]);
  const registry=async who=>(await tileRegistry(pool,{accountId:who.account,self:await presenceViewer(pool,{characterId:who.id,accountId:who.account})})).registry.map(r=>r.id);
  for(const who of [member,mate,stranger])await place(who,'laguna',720,560);

  await changeGuildHq(pool,member.account,member.id,{action:'travel'});
  // Podróż jest natychmiastowa: bez lotu w character_travel.
  assert.equal((await where(member)).map_id,'kwatera');
  assert.equal((await pool.query('SELECT 1 FROM character_travel WHERE character_id=$1',[member.id])).rowCount,0);
  await assert.rejects(changeGuildHq(pool,member.account,member.id,{action:'travel'}),/hq_busy/);
  let v=await guildHqView(pool,member.account,member.id);
  assert.equal(v.inside,true);assert.equal((await where(member)).map_id,'kwatera');

  // Cień: na starym polu nadal go widać i można go zaatakować.
  assert.ok((await registry(stranger)).includes(member.id));
  const battle=await fightOnMap(pool,stranger.account,stranger.id,{opponentId:member.id,operationId:randomUUID()});
  assert.ok(battle.battleId);

  // Ta sama mapa, osobny świat: obcy w swojej kwaterze nie widzi naszych.
  await changeGuildHq(pool,stranger.account,stranger.id,{action:'travel'});
  await changeGuildHq(pool,mate.account,mate.id,{action:'travel'});
  const seen=await registry(member);
  assert.ok(seen.includes(mate.id));assert.ok(!seen.includes(stranger.id));
  await assert.rejects(fightOnMap(pool,stranger.account,stranger.id,{opponentId:mate.id,operationId:randomUUID()}),/pvp_not_here/);

  // Moby mają poziom postaci, a EXP dzieli się 1/100 : 99/100.
  await pool.query('UPDATE characters SET level=40 WHERE id=$1',[member.id]);
  const {map}=hqMap();
  await place(member,'kwatera',map.mobs.x,map.mobs.y);
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   const {revisionId,state}=await buildWorldStart(c,{characterId:member.id,encounterId:'kwatera:mob:0'});
   assert.equal(state.enemies[0].level,40);
   const kill=(enemy,encounter,mode)=>calculateWorldKill(c,{character_id:member.id,revision_id:revisionId,encounter_id:encounter,state:{mode},id:randomUUID()},{enemy,playerLevel:40,at:Date.now(),pendingLoot:[]},()=>0.999999);
   const totals=async()=>(await c.query('SELECT guild_exp::int AS exp,guild_points::int AS points,boss_points::int AS boss FROM guilds WHERE id=$1',[mine])).rows[0];
   const mob=await kill(state.enemies[0],'kwatera:mob:0','mob');
   let t=await totals();
   assert.equal(t.points,1);assert.ok(t.exp>0);assert.equal(Number(mob.xp),Math.max(1,Math.floor((Number(mob.xp)+t.exp)/100)),'player gets one hundredth, at least 1');
   const boss=await buildWorldStart(c,{characterId:member.id,encounterId:'kwatera:boss'});
   const before=t.exp,reward=await kill(boss.state.enemies[0],'kwatera:boss','boss');
   t=await totals();
   assert.equal(t.boss,5);assert.equal(t.points,1);assert.ok(t.exp-before>=99000);assert.ok(Number(reward.xp)>=1000);
   // Mnożnik „złoto z mobów”: domyślnie 50%, bossów nie dotyczy.
   const goldPct=value=>(resetContentCache(),c.query("UPDATE content_definitions SET data=CASE WHEN $2::int IS NULL THEN data-'goldPct' ELSE jsonb_set(data,'{goldPct}',to_jsonb($2::int)) END WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='mob_xp'",[revisionId,value]));
   const gold=async(enemy,encounter,mode)=>Number((await kill(enemy,encounter,mode)).gold);
   const mobGold=()=>gold(state.enemies[0],'kwatera:mob:0','mob'),bossGold=()=>gold(boss.state.enemies[0],'kwatera:boss','boss');
   // Opublikowanej treści baza nie pozwala edytować; tylko tu, w wycofywanej transakcji, omijamy trigger.
   await c.query('SET LOCAL session_replication_role=replica');
   await goldPct(100);const full=await mobGold(),bossFull=await bossGold();
   assert.ok(full>1);assert.equal(Number(reward.gold),bossFull);
   await goldPct(null);assert.equal(await mobGold(),Math.floor(full/2));assert.equal(await bossGold(),bossFull);
   await goldPct(0);assert.equal(await mobGold(),0);assert.equal(await bossGold(),bossFull);
   await c.query('ROLLBACK');
  }finally{c.release();}

  // Poziom gildii.
  await assert.rejects(changeGuildHq(pool,member.account,member.id,{action:'level_up',expectedLevel:1}),/insufficient_exp/);
  await pool.query('UPDATE guilds SET guild_exp=1200000 WHERE id=$1',[mine]);
  await assert.rejects(changeGuildHq(pool,mate.account,mate.id,{action:'level_up',expectedLevel:1}),/guild_forbidden/);
  await changeGuildHq(pool,member.account,member.id,{action:'level_up',expectedLevel:1});
  v=await guildHqView(pool,member.account,member.id);
  assert.equal(v.level,2);assert.equal(v.exp,'200000');assert.equal(v.progress,13);

  // Powrót od razu na poprzednie miejsce.
  await changeGuildHq(pool,member.account,member.id,{action:'return'});
  assert.deepEqual(await where(member),{map_id:'laguna',x:720,y:560});
  // Wyjście z gildii zabiera z kwatery.
  await pool.query('DELETE FROM guild_members WHERE character_id=$1',[mate.id]);
  assert.deepEqual(await where(mate),{map_id:'laguna',x:720,y:560});
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM kwatera_presence WHERE character_id=$1',[mate.id])).rows[0].n,0);
 }finally{await pool.end();}
});

test('buffs add up in order and upgrades translate to effects',()=>{
 assert.deepEqual([hqEffects({},0).trainingPct,hqEffects({},1).trainingPct,hqEffects({},5).trainingPct],[0,5,15]);
 assert.equal(hqEffects({},6).miniPct,100);assert.equal(hqEffects({},2).zenkaiPct,100);assert.equal(hqEffects({barracks:3},2).zenkaiPct,130);
 assert.equal(hqEffects({efficiency:1},0).timePct,10);assert.equal(hqEffects({workers:9},0).guildPointsBonus,5);
});

test('headquarters upgrades, buffs, guild boss, dungeon and the planet defender',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async(login,power)=>{
   const account=await auth.register(login+suffix,'test-password'),hero=await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'});
   for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=$3',[hero.id,stat,power]);
   return {account:account.id,id:hero.id};
  };
  const boss=await make('up_a',100000000),helper=await make('up_b',1),rival=await make('up_c',100000000);
  const guild=async(leader,tag)=>{const {rows:[g]}=await pool.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',[tag+suffix,tag+suffix.slice(-3).toUpperCase(),leader.id]);await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[g.id,leader.id]);return g.id;};
  const mine=await guild(boss,'U'),theirs=await guild(rival,'R');
  await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[mine,helper.id]);
  const act=(who,input,random)=>changeGuildHq(pool,who.account,who.id,input,random);
  const view=()=>guildHqView(pool,boss.account,boss.id);
  const funds=(points,quarters,level=1)=>pool.query('UPDATE guilds SET guild_points=$2,quarters_points=$3,guild_level=$4 WHERE id=$1',[mine,points,quarters,level]);
  const row=(v,key)=>v.upgrades.find(u=>u.key===key);

  // Uprawnienia i koszty.
  await assert.rejects(act(helper,{action:'buy_upgrade',upgrade:'workers',expectedLevel:0}),/guild_forbidden/);
  await assert.rejects(act(helper,{action:'dungeon'}),/guild_forbidden/);
  await assert.rejects(act(boss,{action:'buy_upgrade',upgrade:'workers',expectedLevel:0}),/hq_points/);
  await assert.rejects(act(boss,{action:'dungeon'}),/hq_locked/);
  await funds(1000000,0);
  await act(boss,{action:'buy_upgrade',upgrade:'workers',expectedLevel:0});
  await assert.rejects(act(boss,{action:'buy_upgrade',upgrade:'workers',expectedLevel:1}),/hq_guild_level/);
  await funds(1000000,0,20);
  await act(boss,{action:'buy_upgrade',upgrade:'workers',expectedLevel:1});
  await assert.rejects(act(boss,{action:'buy_upgrade',upgrade:'workers',expectedLevel:2}),/hq_points/,'level 3 also needs 10 000 quarters points');
  await funds(1000000,10000,20);
  await act(boss,{action:'buy_upgrade',upgrade:'workers',expectedLevel:2});
  let v=await view();
  assert.deepEqual([row(v,'workers').level,v.points.guild,v.points.quarters],[3,'950000','0']);

  // Bank daje zniżkę na następne zakupy.
  await act(boss,{action:'buy_upgrade',upgrade:'bank',expectedLevel:0});
  assert.equal(row(await view(),'shops').cost.points,95);

  // Bonusy po kolei, do północy.
  await funds(1000000,700,20);
  await assert.rejects(act(boss,{action:'activate_buff',expectedLevel:1}),/guild_level_conflict/);
  for(const n of [0,1,2])await act(boss,{action:'activate_buff',expectedLevel:n});
  await assert.rejects(act(boss,{action:'activate_buff',expectedLevel:3}),/hq_points/);
  assert.deepEqual((await view()).buffs.map(b=>b.active),[true,true,true,false,false,false]);
  const c=await pool.connect();
  try{
   const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   const bonuses=await loadGuildBonuses(c,helper.id);
   assert.deepEqual([bonuses.hq.trainingPct,bonuses.hq.zenkaiPct,bonuses.hq.dropPct,bonuses.hq.guildPointsBonus],[5,100,50,3]);
   assert.ok((await loadTrainingModifiers(c,helper.id,revision.id)).skillBase>=5);
   await c.query('UPDATE guild_hq_buffs SET day=day-1 WHERE guild_id=$1',[mine]);
   assert.equal((await loadGuildBonuses(c,helper.id)).hq.trainingPct,0,'buffs end at midnight');
  }finally{c.release();}

  // Boss gildyjny i dungeon: raz dziennie.
  await funds(1000000,0,20);
  for(const upgrade of ['challenge','dungeon'])await act(boss,{action:'buy_upgrade',upgrade,expectedLevel:0});
  await funds(0,0,20);
  await pool.query('UPDATE guilds SET zeni_balance=0 WHERE id=$1',[mine]);
  assert.equal((await act(boss,{action:'boss'})).success,true,'two members with 100 million stats beat the boss scaled ×2');
  v=await view();
  assert.equal(v.points.guild,'30000');assert.equal(v.boss.canFight,false);
  assert.equal((await pool.query('SELECT zeni_balance::int AS z FROM guilds WHERE id=$1',[mine])).rows[0].z,30);
  await assert.rejects(act(boss,{action:'boss'}),/hq_used_today/);
  assert.equal((await act(boss,{action:'dungeon'},()=>20)).success,true);
  v=await view();
  assert.deepEqual([v.points.quarters,v.points.planet],['3000','200']);
  await assert.rejects(act(boss,{action:'dungeon'},()=>1),/hq_used_today/);
  await pool.query("UPDATE guild_daily_uses SET day=day-1 WHERE guild_id=$1",[mine]);
  assert.equal((await act(boss,{action:'dungeon'},()=>21)).success,false,'21 is above the 20% chance');

  // Planety: bez „Podróży planetarnych” nie ma ataku, a Obrońca zastępuje przejęcie bez walki.
  await pool.query("INSERT INTO planet_control(planet_id,guild_id) VALUES('cereal',$1) ON CONFLICT(planet_id) DO UPDATE SET guild_id=excluded.guild_id",[mine]);
  await pool.query('UPDATE character_world_location SET map_id=$2,position_x=128,position_y=128 WHERE character_id=$1',[rival.id,planetMapId('cereal')]);
  await pool.query("INSERT INTO planet_presence(character_id,planet_id,guild_id,origin_map_id,origin_x,origin_y) VALUES($1,'cereal',$2,'laguna',100,120)",[rival.id,theirs]);
  await assert.rejects(attackPlanet(pool,rival.account,rival.id,'cereal'),/hq_voyages/);
  await pool.query("INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,'voyages',1)",[theirs]);
  await pool.query("INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,'defender',1)",[mine]);
  assert.ok((await attackPlanet(pool,rival.account,rival.id,'cereal')).battleId,'the defender fights instead of a free takeover');
  // Baza jest wspólna dla testów: zwalniamy planety, żeby test podboju zaczynał od pustej mapy.
  for(const table of ['planet_presence','planet_control'])await pool.query('DELETE FROM '+table+' WHERE guild_id=ANY($1::uuid[])',[[mine,theirs]]);
  await pool.query('DELETE FROM planet_battles WHERE attacker_guild=ANY($1::uuid[])',[[mine,theirs]]);
 }finally{await pool.end();}
});

test('guild members support each other\'s training once; the bonus is added when it is collected',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async login=>{const account=await auth.register(login+suffix,'test-password'),hero=await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'});return {account:account.id,id:hero.id};};
  const trainee=await make('tr_a'),friend=await make('tr_b'),rich=await make('tr_c'),stranger=await make('tr_d');
  const {rows:[g]}=await pool.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['Trening '+suffix,'N'+suffix.slice(-3).toUpperCase(),trainee.id]);
  for(const who of [trainee,friend,rich])await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[g.id,who.id]);
  await pool.query("INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,'quarters',2)",[g.id]);
  const training=new TrainingService(pool),job=await training.start(trainee.account,trainee.id,'strength',1),reward=job.parameters.reward;
  const view=who=>guildTrainingView(pool,who.account,who.id);
  let v=await view(friend);
  assert.equal(v.supportPct,11,'10% plus 2 × 5% of it');
  assert.deepEqual([v.trainings.length,v.trainings[0].canSupport,v.trainings[0].bonus],[1,true,0]);
  assert.equal((await view(trainee)).trainings[0].canSupport,false,'nobody supports themselves');
  // [L41] Kolejne pobrania różnią się tylko czasem serwera; koniec treningu to jego ends_at.
  const again=await view(friend);
  assert.deepEqual(again.trainings,v.trainings);
  assert.ok(again.serverTime>v.serverTime);
  assert.equal(v.trainings[0].endsAt.toISOString(),new Date(job.ends_at).toISOString());
  const support=who=>changeGuildTraining(pool,who.account,who.id,{action:'support',jobId:job.id});
  await support(friend);
  await assert.rejects(support(friend),/training_nothing_to_support/);
  await assert.rejects(support(trainee),/training_nothing_to_support/);
  await assert.rejects(changeGuildTraining(pool,stranger.account,stranger.id,{action:'support',jobId:job.id}),/guild_forbidden/);
  const all={action:'support_all',operationId:randomUUID()};
  await assert.rejects(changeGuildTraining(pool,rich.account,rich.id,all),/Insufficient funds/);
  const c=await pool.connect();
  try{await c.query('BEGIN');await changeWallet(c,{characterId:rich.id,currencyId:'dragon_coin',delta:3n,operationId:randomUUID(),reason:'test'});await c.query('COMMIT');}finally{c.release();}
  assert.equal((await changeGuildTraining(pool,rich.account,rich.id,{...all,operationId:randomUUID()})).supported,1);
  assert.equal((await pool.query("SELECT balance::int AS b FROM wallets WHERE character_id=$1 AND currency_id='dragon_coin'",[rich.id])).rows[0].b,2);
  v=await view(trainee);
  assert.deepEqual(v.trainings[0].supporters,['tr_b '+suffix,'tr_c '+suffix]);
  assert.equal(v.trainings[0].bonus,Math.floor(reward*22/100));
  assert.equal((await training.status(trainee.account,trainee.id)).support_pct,22);

  const stat=async()=>Number((await pool.query("SELECT COALESCE(value,0) AS v FROM character_stats WHERE character_id=$1 AND stat_id='strength'",[trainee.id])).rows[0].v);
  const before=await stat();
  await pool.query("UPDATE training_jobs SET starts_at=starts_at-interval '2 hours',ends_at=ends_at-interval '2 hours' WHERE id=$1",[job.id]);
  assert.equal((await view(friend)).trainings.length,0,'a finished training takes no more support');
  await training.finish(trainee.account,trainee.id,job.id);
  assert.equal(await stat()-before,reward+Math.floor(reward*22/100));
 }finally{await pool.end();}
});
