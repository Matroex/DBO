import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {changeGuildTeleport,guildTeleportView,lastTeleportReset,nextPayout,conquestPlanets,planetMapId} from '../src/character/guild-planets.mjs';
import {attackPlanet} from '../src/character/guild-conquest.mjs';
import {createPublishedWorldCatalog} from '../src/battle/world-published-catalog.mjs';
test('reset time is every second day at 20:00 Warsaw and payout every day at 20:00',()=>{
 const reset=t=>new Date(lastTeleportReset(Date.parse(t))).toISOString();
 // Dni 17 i 19 grudnia 2026 mają parzysty numer dnia epoki (dni resetu); 18 i 20 nieparzysty. Zimą 20:00 w Warszawie to 19:00 UTC.
 assert.equal(reset('2026-12-17T20:00:00Z'),'2026-12-17T19:00:00.000Z');
 assert.equal(reset('2026-12-18T18:59:00Z'),'2026-12-17T19:00:00.000Z');
 assert.equal(reset('2026-12-18T19:30:00Z'),'2026-12-17T19:00:00.000Z');
 assert.equal(reset('2026-12-19T19:00:00Z'),'2026-12-19T19:00:00.000Z');
 assert.equal(new Date(nextPayout(Date.parse('2026-12-18T18:00:00Z'))).toISOString(),'2026-12-18T19:00:00.000Z');
 assert.equal(new Date(nextPayout(Date.parse('2026-12-18T19:00:00Z'))).toISOString(),'2026-12-19T19:00:00.000Z');
});
test('guild members can be sent to a planet within the capsule limit and recalled to where they were',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async login=>{const account=await auth.register(login+suffix,'test-password');return {account,hero:await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'})};};
  const leader=await make('gp_l'),plain=await make('gp_p'),a=await make('gp_a'),b=await make('gp_b'),c3=await make('gp_c');
  const {rows:[guild]}=await pool.query("INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id",['Planetarna '+suffix,'P'+suffix.slice(-3).toUpperCase(),leader.hero.id]);
  for(const who of [leader,plain,a,b,c3])await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[guild.id,who.hero.id]);
  for(const who of [leader,plain,a,b,c3])await pool.query("UPDATE character_world_location SET map_id='laguna',position_x=100,position_y=120 WHERE character_id=$1",[who.hero.id]);
  const view=who=>guildTeleportView(pool,who.account.id,who.hero.id);
  const act=(who,input)=>changeGuildTeleport(pool,who.account.id,who.hero.id,input);
  // Widok: 13 planet, nikt nie jest gotowy, limit bazowy 2, uprawnienie ma tylko przywódca.
  let v=await view(leader);
  assert.equal(v.planets.length,conquestPlanets.length);assert.equal(v.limit,2);assert.equal(v.canTeleport,true);assert.deepEqual(v.candidates,[]);
  assert.equal((await view(plain)).canTeleport,false);
  // Gotowość: włącza się samemu, tylko włączeni trafiają na listę do wysłania.
  for(const who of [a,b,c3])await act(who,{action:'ready',on:true});
  v=await view(leader);assert.equal(v.candidates.length,3);assert.ok(v.candidates.every(x=>x.planetId===null));
  await act(c3,{action:'ready',on:false});assert.equal((await view(leader)).candidates.length,2);
  // Bez „Podróży planetarnych” w kwaterze nie da się wysłać nikogo, a widok to zgłasza (przyciski planet są wtedy szare).
  assert.equal(v.voyages,false);
  await assert.rejects(act(leader,{action:'send',planetId:'arlia',characterIds:[a.hero.id]}),/hq_voyages/);
  await pool.query("INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,'voyages',1)",[guild.id]);
  assert.equal((await view(leader)).voyages,true);
  // Wysyłanie: brak prawa, zbyt wielu naraz, niegotowy, nieznana planeta.
  await assert.rejects(act(plain,{action:'send',planetId:'arlia',characterIds:[a.hero.id]}),/guild_forbidden/);
  await act(c3,{action:'ready',on:true});
  await assert.rejects(act(leader,{action:'send',planetId:'arlia',characterIds:[a.hero.id,b.hero.id,c3.hero.id]}),/teleport_limit/);
  await act(c3,{action:'ready',on:false});
  await assert.rejects(act(leader,{action:'send',planetId:'arlia',characterIds:[a.hero.id,plain.hero.id]}),/teleport_not_ready/);
  await assert.rejects(act(leader,{action:'send',planetId:'nibiru',characterIds:[a.hero.id]}),/planet_unknown/);
  // Kapsuła podnosi limit o poziom obiektu.
  await pool.query("UPDATE guilds SET buildings=jsonb_set(COALESCE(buildings,'{}'::jsonb),'{capsule}','1') WHERE id=$1",[guild.id]);
  assert.equal((await view(leader)).limit,3);
  const sent=await act(leader,{action:'send',planetId:'arlia',characterIds:[a.hero.id,b.hero.id]});
  assert.equal(sent.moved.length,2);
  const at=async who=>(await pool.query('SELECT map_id,position_x FROM character_world_location WHERE character_id=$1',[who.hero.id])).rows[0];
  assert.equal((await at(a)).map_id,planetMapId('arlia'));
  // Symulacja starego zapisu na Kaio: gracz wysłany, cień, gracz fabularny i niezgodne ID.
  const client=await pool.connect();
  try{
   await client.query('BEGIN');
   await client.query("UPDATE character_world_location SET map_id='planeta-kaio' WHERE character_id=ANY($1::uuid[])",[[a,b,plain,c3].map(w=>w.hero.id)]);
   await client.query("UPDATE planet_presence SET planet_id='kaio',origin_map_id='planeta-kaio',shadow=(character_id=$2) WHERE character_id IN ($1,$2)",[a.hero.id,b.hero.id]);
   await client.query("INSERT INTO planet_presence(character_id,planet_id,guild_id,origin_map_id,origin_x,origin_y) VALUES($1,'arlia',$2,'laguna',100,120)",[c3.hero.id,guild.id]);
   await client.query(await readFile(new URL('../migrations/248_guild_map_ids.sql',import.meta.url),'utf8'));
   for(const who of [a,b,plain,c3]){
    const {rows:[row]}=await client.query('SELECT map_id,position_x,origin_map_id FROM character_world_location LEFT JOIN planet_presence USING(character_id) WHERE character_id=$1',[who.hero.id]);
    assert.equal(row.map_id,who===a?planetMapId('kaio'):'planeta-kaio');
    if(who===a||who===b)assert.equal(row.origin_map_id,'planeta-kaio');
   }
  }finally{await client.query('ROLLBACK');client.release();}
  v=await view(leader);
  assert.equal(v.occupants.arlia.length,2);assert.equal(v.planets.find(p=>p.id==='arlia').mine,2);
  assert.deepEqual(v.candidates.map(x=>x.planetId),['arlia','arlia']);
  // Przesunięcie z planety na planetę nie nadpisuje miejsca powrotu.
  await act(leader,{action:'send',planetId:'namek',characterIds:[a.hero.id]});
  assert.equal((await pool.query('SELECT origin_map_id FROM planet_presence WHERE character_id=$1',[a.hero.id])).rows[0].origin_map_id,'laguna');
  // Powrót: tylko z prawem, każdy wraca tam, skąd go wysłano.
  await assert.rejects(act(plain,{action:'recall'}),/guild_forbidden/);
  assert.equal((await act(leader,{action:'recall'})).moved.length,2);
  assert.deepEqual(await at(a),{map_id:'laguna',position_x:100});
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM planet_presence WHERE guild_id=$1',[guild.id])).rows[0].n,0);
  // Mapy planet są wbudowane w katalog i mają zatwierdzoną geometrię z obramowaniem.
  const catalog=createPublishedWorldCatalog(pool,async()=>({version:2,maps:[]}));
  const map=await catalog.loadMapWithGeometry(null,planetMapId('vegeta'));
  assert.equal(map.name,'Vegeta');assert.equal(map.geometry.complete,true);assert.equal(map.geometry.blocked.length,4);assert.equal(map.sizeX,8);
 }finally{await pool.end();}
});
test('a training member moves without stopping, a fighting one sends a shadow that lands after the battle',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async login=>{const account=await auth.register(login+suffix,'test-password');return {account,hero:await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'})};};
  const leader=await make('gs_l'),trainee=await make('gs_t'),fighter=await make('gs_f');
  const {rows:[guild]}=await pool.query("INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id",['Cienie '+suffix,'C'+suffix.slice(-3).toUpperCase(),leader.hero.id]);
  for(const who of [leader,trainee,fighter]){
   await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[guild.id,who.hero.id]);
   await pool.query("UPDATE character_world_location SET map_id='laguna',position_x=100,position_y=120 WHERE character_id=$1",[who.hero.id]);
  }
  await pool.query("INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,'voyages',1)",[guild.id]);
  const act=input=>changeGuildTeleport(pool,leader.account.id,leader.hero.id,input);
  for(const who of [trainee,fighter])await changeGuildTeleport(pool,who.account.id,who.hero.id,{action:'ready',on:true});
  const {rows:[{id:revisionId}]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  await pool.query("INSERT INTO training_jobs(character_id,revision_id,kind,status,starts_at,ends_at,parameters) VALUES($1,$2,'body','active',now(),now()+interval '1 hour','{}')",[trainee.hero.id,revisionId]);
  const fight=()=>pool.query("INSERT INTO active_world_battles(character_id,revision_id,encounter_id,state) VALUES($1,$2,'test','{}')",[fighter.hero.id,revisionId]);
  const finish=(c=pool)=>c.query("UPDATE active_world_battles SET status='finished' WHERE character_id=$1 AND status='running'",[fighter.hero.id]);
  const map=async who=>(await pool.query('SELECT map_id FROM character_world_location WHERE character_id=$1',[who.hero.id])).rows[0].map_id;
  const presence=async()=>(await pool.query('SELECT shadow FROM planet_presence WHERE character_id=$1',[fighter.hero.id])).rows[0]?.shadow;
  const send=()=>act({action:'send',planetId:'arlia',characterIds:[trainee.hero.id,fighter.hero.id]});
  await fight();
  assert.equal((await send()).moved.length,2);
  assert.equal(await map(trainee),planetMapId('arlia'));assert.equal(await map(fighter),'laguna');assert.equal(await presence(),true);
  // Cień walczy w podboju razem z resztą.
  assert.equal((await attackPlanet(pool,leader.account.id,leader.hero.id,'arlia')).attackers,2);
  await finish();
  assert.equal(await map(fighter),planetMapId('arlia'));assert.equal(await presence(),false);
  await act({action:'recall'});
  assert.equal(await map(fighter),'laguna');assert.equal(await map(trainee),'laguna');
  assert.equal((await pool.query("SELECT status FROM training_jobs WHERE character_id=$1",[trainee.hero.id])).rows[0].status,'active');
  // Odwołanie przed końcem walki usuwa cień; postać zostaje w walce i nigdzie nie leci po jej zakończeniu.
  await fight();await send();
  await act({action:'recall'});
  assert.equal(await presence(),undefined);assert.equal(await map(fighter),'laguna');
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM active_world_battles WHERE character_id=$1 AND status='running'",[fighter.hero.id])).rows[0].n,1);
  await finish();assert.equal(await map(fighter),'laguna');
  // Postać fizycznie na planecie z trwającą walką (np. Wieża Mocy): „Odwołaj” zwraca ją na miejsce wysłania, walka trwa.
  await send();await fight();
  assert.equal(await map(fighter),planetMapId('arlia'));
  await act({action:'recall'});
  assert.equal(await map(fighter),'laguna');assert.equal(await presence(),undefined);
  await finish();assert.equal(await map(fighter),'laguna');
  // Walka kończy się w chwili wysłania i odwołania: teleport czeka na jej koniec i nie zostawia wiszącego cienia.
  const during=async action=>{
   const c=await pool.connect();
   try{
    await c.query('BEGIN');await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[fighter.hero.id]);await finish(c);
    const pending=action();await new Promise(done=>setTimeout(done,200));await c.query('COMMIT');return await pending;
   }finally{c.release();}
  };
  await fight();await during(send);
  assert.equal(await map(fighter),planetMapId('arlia'));assert.equal(await presence(),false);
  await act({action:'recall'});
  await fight();await send();await during(()=>act({action:'recall'}));
  assert.equal(await map(fighter),'laguna');assert.equal(await presence(),undefined);
  // [51] Łowiący, który się wspina, idzie jako cień; koniec wspinaczki w trakcie łowienia usuwa cień, więc następna walka go nie przenosi.
  await pool.query("INSERT INTO active_world_battles(character_id,revision_id,encounter_id,state) VALUES($1,$2,'power-tower:climb','{}')",[fighter.hero.id,revisionId]);
  await pool.query("INSERT INTO fishing_sessions(character_id,rod_id,starts_at,ends_at,setup,state) VALUES($1,$2,now(),now()+interval '1 hour','{}','{}')",[fighter.hero.id,randomUUID()]);
  await send();assert.equal(await presence(),true);
  await finish();
  assert.equal(await presence(),undefined);assert.equal(await map(fighter),'laguna');
  await pool.query('DELETE FROM fishing_sessions WHERE character_id=$1',[fighter.hero.id]);
  await fight();await finish();assert.equal(await map(fighter),'laguna');
 }finally{await pool.end();}
});
