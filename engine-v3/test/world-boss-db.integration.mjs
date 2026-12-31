import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {bossPosition} from '../src/client/world-boss-path.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';

test('world boss: one fighter at a time, loss cooldown, win gives essence and hides the boss',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const map={id:'forest',name:'Las',sizeX:20,sizeY:15,portals:[{x:100,y:100,to:'laguna'}]};
 const geometry={complete:true,width:640,height:480,blocked:[]};
 const loadMap=async(_db,id)=>id===map.id?{...map,geometry}:null;
 const adapters={loadMap,inspectMap:loadMap,loadMaps:async()=>[map],movement:{loadGeometry:async(_db,id)=>id===map.id?geometry:null,loadMoveSpeedPct:async()=>0,maxElapsedMs:100},portals:{resolvePortal:async()=>null}};
 const server=makeServer({pool,worldRuntimeAdapters:adapters,onInternalError:error=>console.error(error.stack)}).listen(0,'127.0.0.1');
 try{
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port,auth=new AuthService(pool);
  await pool.query('DELETE FROM world_boss_state');await pool.query('DELETE FROM world_boss_cooldowns');
  const player=async()=>{
   const login='boss_'+randomUUID().replaceAll('-','').slice(0,20);
   await auth.register(login,'test-password');
   const token=await auth.login(login,'test-password');
   const call=async(path,body)=>{const r=await fetch(base+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
   const made=await call('/api/v1/characters',{name:'Boss'+login.slice(5,15),raceId:'saiyan'});
   assert.equal(made.status,201);
   const id=made.body.id;
   await pool.query("UPDATE character_world_location SET map_id='forest',position_x=100,position_y=100,position_at=clock_timestamp() WHERE character_id=$1",[id]);
   const at=command=>'/api/v1/characters/'+id+'/'+command;
   return {id,
    // Serwer trzyma listę bossów w pamięci 500 ms.
    presence:async()=>{await new Promise(r=>setTimeout(r,600));return (await call(at('world-presence'),{})).body;},
    // Boss idzie 35 px/s, a zasięg to kilkadziesiąt px: zatrzymujemy go (since w przyszłości), żeby start walki na wolnej maszynie go nie gonił.
    touch:async boss=>{const since=Date.now()+3600000,p=bossPosition(boss.path,since,Date.now());await pool.query('UPDATE world_boss_state SET since=$2 WHERE boss_id=$1',[boss.id,since]);await pool.query('UPDATE character_world_location SET position_x=$2,position_y=$3 WHERE character_id=$1',[id,p.x,p.y]);},
    board:async()=>(await fetch(base+at('world-bosses'),{headers:{Authorization:'Bearer '+token}})).json(),
    start:boss=>call(at('world-battle/start'),{encounterId:'worldboss:'+boss}),
    command:(name,body)=>call(at('world-battle/'+name),body)};
  };
  // [T-008] Włączone odrodzenia i postać ponad ścianą: Boska presja osłabia gracza, ale nie bossa.
  const admin=await pool.connect();
  try{
   await admin.query('BEGIN');
   const {rows:[{id:old}]}=await admin.query("SELECT id FROM content_revisions WHERE status='published'");
   const {rows:[{id}]}=await admin.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[old]);
   await admin.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[old,id]);
   await admin.query("UPDATE content_definitions SET data=data||'{\"enabled\":true}'::jsonb WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='rebirth'",[id]);
   await admin.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[old]);
   await admin.query("UPDATE content_revisions SET status='published' WHERE id=$1",[id]);
   await admin.query('COMMIT');
  }finally{admin.release();}
  const first=await player(),second=await player();
  await pool.query('UPDATE characters SET level=230 WHERE id=$1',[first.id]);
  const seen=await first.presence();
  assert.equal(seen.bosses.length,5);
  const boss=seen.bosses.find(b=>b.id==='buu');
  await first.touch(boss);await second.touch(boss);
  const started=await first.start('buu');
  assert.equal(started.status,200,JSON.stringify(started.body));
  assert.equal(started.body.battle.worldBoss.name,'Buu');
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const hero=await loadPlayerSnapshot(pool,first.id,rev.id);
  assert.equal(started.body.battle.enemies[0].maxHp,hero.maxHp*1.5);
  const pressed=await loadPlayerSnapshot(pool,first.id,rev.id,{pve:true});
  assert.equal(pressed.pressurePct,20);
  const {rows:[fighting]}=await pool.query('SELECT state FROM active_world_battles WHERE id=$1',[started.body.battle.id]);
  assert.equal(fighting.state.worldBoss.stats.strength,hero.attributes.strength*1.5);
  assert.deepEqual((await second.start('buu')).body,{error:'world_boss_busy'});
  assert.ok(!(await second.presence()).bosses.some(b=>b.id==='buu'),'boss in a fight is off the map');
  // Przerwanie walki liczy się jak przegrana.
  const stopped=await first.command('stop',{battleId:started.body.battle.id});
  assert.equal(stopped.body.battle.status,'finished');
  await first.touch(boss);
  const back=(await first.presence()).bosses.find(b=>b.id==='buu');
  assert.ok(back.cooldownMs>50000);
  await first.touch(back);
  assert.deepEqual((await first.start('buu')).body,{error:'world_boss_cooldown'});
  await second.touch(back);
  const fight=await second.start('buu');
  assert.equal(fight.status,200,JSON.stringify(fight.body));
  const battleId=fight.body.battle.id;
  const {rows:[row]}=await pool.query('SELECT state FROM active_world_battles WHERE id=$1',[battleId]);
  const state=row.state,offset=30000;
  for(const key of ['started','processedThrough','nextHeroAttack','nextRegen','nextZenUse'])state[key]-=offset;
  for(const e of state.enemies){e.nextAttack-=offset;e.hp=0.001;}
  state.worldBoss.stats.speed=0;state.worldBoss.stats.defense=0;
  await pool.query('UPDATE active_world_battles SET state=$2::jsonb WHERE id=$1',[battleId,JSON.stringify(state)]);
  const won=await second.command('settle',{battleId});
  assert.equal(won.body.battle.outcome,'win',JSON.stringify(won.body));
  // Każda wygrana może dodatkowo rzucić szkatułkę albo klucz; ich listę trzymają zasady skrzynek.
  const {rows:[chestRules]}=await pool.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND definition_id='chest_rules'",[rev.id]);
  const treasure=new Set([...chestRules.data.chests,...chestRules.data.bossChests??[]].flatMap(c=>[c.chestId,c.keyId]));
  assert.ok(!treasure.has('esencja-boss-buu'));
  assert.deepEqual(won.body.battle.pendingLoot.map(i=>i.definitionId).filter(id=>!treasure.has(id)),['esencja-boss-buu']);
  const claimed=await second.command('claim',{battleId});
  assert.equal(claimed.status,200,JSON.stringify(claimed.body));
  assert.ok(!(await second.presence()).bosses.some(b=>b.id==='buu'));
  const {rows:[dead]}=await pool.query("SELECT available_at FROM world_boss_state WHERE boss_id='buu'");
  assert.ok(Number(dead.available_at)-Date.now()>5*3600000);
  assert.deepEqual((await first.start('buu')).body,{error:'world_boss_gone'});
  const board=(await first.board()).bosses;
  const buu=board.find(b=>b.id==='buu'),alive=board.find(b=>b.id==='freezer');
  assert.ok(buu.respawnMs>5*3600000);assert.equal(buu.mapName,null);
  assert.deepEqual([alive.mapName,alive.level,alive.respawnMs,alive.essence.id],['Las',1,0,'esencja-boss-freezer']);
 }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});
