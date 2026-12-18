import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {changeGuildHq,guildHqView,guildLevelRequirement} from '../src/character/guild-hq.mjs';
import {hqMap} from '../src/character/guild-hq-map.mjs';
import {tileRegistry} from '../src/battle/world-presence.mjs';
import {fightOnMap} from '../src/battle/pvp-map.mjs';
import {buildWorldStart} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';
import {reachableTiles} from '../src/character/dragon-balls.mjs';
import {randomUUID} from 'node:crypto';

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
  const arrive=()=>pool.query("UPDATE character_travel SET arrives_at=clock_timestamp()-interval '1 second' WHERE map_id='kwatera'");
  const registry=async who=>{const c=await pool.connect();try{const self=(await c.query('SELECT character_id AS id,map_id,position_x,position_y FROM character_world_location WHERE character_id=$1',[who.id])).rows[0];return (await tileRegistry(c,{accountId:who.account,self})).registry.map(r=>r.id);}finally{c.release();}};
  for(const who of [member,mate,stranger])await place(who,'laguna',720,560);

  await changeGuildHq(pool,member.account,member.id,{action:'travel'});
  let v=await guildHqView(pool,member.account,member.id);
  assert.ok(v.travelMs>0&&v.travelMs<=10000);assert.equal(v.inside,false);
  await arrive();
  v=await guildHqView(pool,member.account,member.id);
  assert.equal(v.inside,true);assert.equal((await where(member)).map_id,'kwatera');

  // Cień: na starym polu nadal go widać i można go zaatakować.
  assert.ok((await registry(stranger)).includes(member.id));
  const battle=await fightOnMap(pool,stranger.account,stranger.id,{opponentId:member.id,operationId:randomUUID()});
  assert.ok(battle.battleId);

  // Ta sama mapa, osobny świat: obcy w swojej kwaterze nie widzi naszych.
  await changeGuildHq(pool,stranger.account,stranger.id,{action:'travel'});await arrive();await guildHqView(pool,stranger.account,stranger.id);
  await changeGuildHq(pool,mate.account,mate.id,{action:'travel'});await arrive();await guildHqView(pool,mate.account,mate.id);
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
