import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import pg from 'pg';
import {manualTowerTickMs} from '../src/battle/manual-high-tower.mjs';
import {makeServer} from '../src/server.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {createWorldApi} from '../src/client/world-api.mjs';
import {createWorldSession} from '../src/client/world-session.mjs';

test('authenticated world HTTP lifecycle restores position, battle and rewards',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 // Deliberately deny movement and portals until production map adapters exist.
 const worldTestAdapters={movement:{loadGeometry:async()=>null,loadMoveSpeedPct:async()=>0,maxElapsedMs:100},portals:{resolvePortal:async()=>null}};
 const server=makeServer({pool,worldLab:true,worldTestAdapters,onInternalError:error=>console.error('World integration internal error:',error.stack??error.message)}).listen(0,'127.0.0.1');
 try{
 await once(server,'listening');
 const baseUrl='http://127.0.0.1:'+server.address().port;
 const auth=new AuthService(pool),login='worldhttp_'+randomUUID().replaceAll('-','').slice(0,20),password='test-password';
 await auth.register(login,password);
 let token=await auth.login(login,password);
 assert.ok(token);
 const response=await fetch(baseUrl+'/api/v1/characters',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({name:'World HTTP Test',raceId:'saiyan'})});
 assert.equal(response.status,201);
 const {id}=await response.json();
 const api=createWorldApi({baseUrl,getToken:()=>token});
 const initial=await api.position(id);
 assert.equal(initial.position.mapId,'laguna');assert.equal(initial.position.x,720);assert.equal(initial.position.y,550.4);
 await assert.rejects(api.start(id,'forest:mob:0'),/encounter_access_denied/);
 // Test-only setup: a trusted encounter location and high stats, not client commands.
 await pool.query('UPDATE character_stats SET value=100000 WHERE character_id=$1',[id]);
 await pool.query("UPDATE character_world_location SET map_id='forest',encounter_zone='mob',position_x=100,position_y=100,position_at=clock_timestamp() WHERE character_id=$1",[id]);
 const session=createWorldSession(api,id);
 await session.recover();
 const started=await session.start('forest:mob:0');
 assert.equal(started.battle.status,'running');
 const battleId=started.battle.id;
 // Backdate all event clocks together in this disposable fixture to avoid a real-time sleep.
 const {rows:[row]}=await pool.query('SELECT state FROM active_world_battles WHERE id=$1',[battleId]);
 const state=row.state,offset=30000;
 for(const key of ['started','processedThrough','nextHeroAttack','nextRegen','nextZenUse','nextBossRegen'])if(typeof state[key]==='number')state[key]-=offset;
 for(const e of state.enemies)for(const key of ['nextAttack','nextBleedAt','stunnedUntil'])if(typeof e[key]==='number'&&e[key]>0)e[key]-=offset;
 for(const key of ['nextWaveAt','nextGreenAt','greenUntil'])if(typeof state.hero[key]==='number'&&state.hero[key]>0)state.hero[key]-=offset;
 await pool.query('UPDATE active_world_battles SET state=$2::jsonb WHERE id=$1',[battleId,JSON.stringify(state)]);
 await auth.logout(token);
 token=await auth.login(login,password);
 const resumed=createWorldSession(api,id);
 const recovered=await resumed.recover();
 assert.equal(recovered.battle.id,battleId);
 assert.equal(recovered.position.mapId,'forest');
 assert.ok(recovered.battle.kills>0);
 assert.ok(BigInt(recovered.battle.earnedXp)>0n);
 const stopped=await resumed.stop();
 assert.equal(stopped.battle.status,'finished');
 const claimed=await resumed.claim([]);
 assert.equal(claimed.battle.lootClaimed,true);
 const replay=await api.claim(id,battleId,[]);
 assert.equal(replay.replayed,true);
 const final=await createWorldSession(api,id).recover();
 assert.equal(final.battle.id,battleId);assert.equal(final.battle.lootClaimed,true);
 assert.equal(final.position.x,100);
 }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});

test('both modes of High Tower share one daily entry and grant a single chest on victory',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const map={id:'mountainLake',name:'Północna część Lasu',sizeX:50,sizeY:30,dungeon:{x:1497.6,y:150.4,label:'Dungeon'}};
 const loadMap=async(_db,id)=>id===map.id?map:null;
 const server=makeServer({pool,worldRuntimeAdapters:{loadMap,inspectMap:loadMap,movement:{loadGeometry:async()=>null,loadMoveSpeedPct:async()=>0,maxElapsedMs:100},portals:{resolvePortal:async()=>null}},onInternalError:error=>console.error(error.stack)}).listen(0,'127.0.0.1');
 try{
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const auth=new AuthService(pool),login='tower_'+randomUUID().replaceAll('-','').slice(0,20),password='test-password';
  await auth.register(login,password);
  const token=await auth.login(login,password);
  const request=async(path,payload)=>{
   const response=await fetch(base+'/api/v1/characters'+path,{method:payload===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:payload===undefined?undefined:JSON.stringify(payload)});
   return {status:response.status,...await response.json()};
  };
  const created=await request('',{name:'High Tower Test',raceId:'saiyan'});
  assert.equal(created.status,201);
  const id=created.id,root='/'+id,start=()=>request(root+'/world-battle/start',{encounterId:'mountainlake:dungeon'});
  assert.equal((await start()).error,'encounter_access_denied');
  await pool.query("UPDATE character_world_location SET map_id='mountainLake',position_x=$2,position_y=$3,position_at=now() WHERE character_id=$1",[id,map.dungeon.x,map.dungeon.y]);
  const world=await request(root+'/world-map');
  assert.equal(world.map.encounters.find(e=>e.id==='mountainlake:dungeon').requiredLevel,50);
  assert.equal((await start()).error,'dungeon_level_required');
  assert.equal((await pool.query('SELECT 1 FROM character_high_tower_entries WHERE character_id=$1',[id])).rowCount,0);
  await pool.query('UPDATE characters SET level=50 WHERE id=$1',[id]);
  await pool.query('UPDATE character_stats SET value=100000 WHERE character_id=$1',[id]);
  const starts=await Promise.all([start(),start()]);
  assert.deepEqual(starts.map(x=>x.status).sort(),[200,409]);
  assert.equal(starts.find(x=>x.status===409).error,'dungeon_daily_limit');
  const battle=starts.find(x=>x.status===200).battle;
  assert.deepEqual(battle.dungeon,{floor:1,wave:1,waves:4,floors:5});
  const {rows:[row]}=await pool.query('SELECT state FROM active_world_battles WHERE id=$1',[battle.id]);
  const state=row.state,offset=480000;
  for(const key of ['started','processedThrough','nextHeroAttack','nextRegen','nextZenUse'])state[key]-=offset;
  for(const enemy of state.enemies)enemy.nextAttack-=offset;
  await pool.query('UPDATE active_world_battles SET state=$2::jsonb WHERE id=$1',[battle.id,JSON.stringify(state)]);
  const settled=await request(root+'/world-battle/settle',{battleId:battle.id});
  assert.equal(settled.status,200);
  assert.equal(settled.battle.outcome,'win');
  assert.equal(settled.battle.kills,80);
  assert.deepEqual(settled.battle.dungeon,{floor:5,wave:8,waves:8,floors:5});
  assert.equal(settled.battle.earnedXp,'0');
  assert.equal(settled.battle.earnedGold,'0');
  assert.equal((await start()).error,'world_loot_pending');
  const loot=await request(root+'/world-battle');
  const chest=loot.battle.pendingLoot.find(i=>i.definitionId==='high-tower-chest');
  assert.equal(chest.quantity,1);assert.equal(chest.sellable,false);
  const claim=()=>request(root+'/world-battle/claim',{battleId:battle.id});
  const receipts=await Promise.all([claim(),claim()]);
  assert.deepEqual(receipts.map(r=>r.replayed).sort(),[false,true]);
  assert.equal((await pool.query("SELECT 1 FROM inventory_items WHERE character_id=$1 AND definition_id='high-tower-chest'",[id])).rowCount,1);
  assert.equal((await start()).error,'dungeon_daily_limit');
  const startManual=()=>request(root+'/world-battle/start',{encounterId:'mountainlake:dungeon-manual'});
  assert.equal((await startManual()).error,'dungeon_daily_limit');

  // Move the earned entry to yesterday in this fixture. Both modes use the same ledger.
  await pool.query('UPDATE character_high_tower_entries SET entry_day=entry_day-1 WHERE character_id=$1',[id]);
  const manualStarted=await startManual();
  assert.equal(manualStarted.status,200);
  let manual=manualStarted.battle;
  assert.equal(manual.manualTower.floor,1);
  assert.equal((await start()).error,'dungeon_daily_limit');
  const tick=(expectedTick,inputs)=>request(root+'/world-battle/dungeon-step',{battleId:manual.id,expectedTick,inputs});
  assert.equal((await tick(5,[1])).error,'dungeon_tick_conflict');
  assert.equal((await tick(0,[256])).status,400);
  // Przed upływem pierwszego taktu każdy krok to 409, zanim serwer sprawdzi loadout.
  await sleep(2*manualTowerTickMs);
  assert.equal((await request(root+'/world-battle/dungeon-step',{battleId:manual.id,expectedTick:0,inputs:[0],loadout:{techniques:['cudza_technika',null,null,null],form:null}})).status,400);
  const result=await pool.query("SELECT state FROM active_world_battles WHERE id=$1",[manual.id]);
  const manualState=result.rows[0].state;
  manualState.started-=480000;manualState.processedThrough-=480000;
  await pool.query('UPDATE active_world_battles SET state=$2::jsonb WHERE id=$1',[manual.id,JSON.stringify(manualState)]);
  for(let attempt=0;attempt<180&&manual.status==='running';attempt++){
   // Dwa równoległe kroki z tego samego ticku: serwer przyjmuje jeden.
   const pair=await Promise.all([1,2].map(()=>tick(manual.manualTower.tick,Array(40).fill(3))));
   const stepped=pair.find(x=>x.status===200);
   assert.ok(stepped);
   manual=stepped.battle;
  }
  assert.equal(manual.outcome,'win');
  assert.equal(manual.manualTower.floor,5);
  assert.equal(manual.kills,30);
  assert.equal((await tick(0,[1])).battle.manualTower.tick,manual.manualTower.tick);
  const manualLoot=await request(root+'/world-battle');
  assert.equal(manualLoot.battle.pendingLoot.find(i=>i.definitionId==='high-tower-chest').quantity,2);
  const manualClaim=()=>request(root+'/world-battle/claim',{battleId:manual.id});
  assert.deepEqual((await Promise.all([manualClaim(),manualClaim()])).map(r=>r.replayed).sort(),[false,true]);
  const chests=async()=>(await pool.query("SELECT id,sum(quantity) OVER()::int total FROM inventory_items WHERE character_id=$1 AND definition_id='high-tower-chest'",[id])).rows;
  const owned=await chests();
  assert.equal(owned[0].total,3);
  // Domyślnie skrzynia nie ma zawartości: nie da się jej otworzyć i nie przepada.
  const opened=await request(root+'/inventory',{action:'open',itemId:owned[0].id,operationId:randomUUID()});
  assert.equal(opened.error,'item_not_usable');
  assert.equal((await chests())[0].total,3);

  // Przerwanie z włączoną Przemianą nie zapisuje przeskalowanego HP, a walka w starym formacie kończy się sama.
  const again=async()=>{
   await pool.query('DELETE FROM character_high_tower_entries WHERE character_id=$1',[id]);
   const next=await startManual();
   assert.equal(next.status,200);
   return {battleId:next.battle.id,state:(await pool.query('SELECT state FROM active_world_battles WHERE id=$1',[next.battle.id])).rows[0].state};
  };
  const save=(battleId,state)=>pool.query('UPDATE active_world_battles SET state=$2::jsonb WHERE id=$1',[battleId,JSON.stringify(state)]);
  const formed=await again(),baseHp=formed.state.hero.maxHp;
  Object.assign(formed.state.manualTower,{form:{turns:3,total:3,damagePct:0},formOption:{effects:{maxHp:{pct:100}}},formShield:0});
  Object.assign(formed.state.hero,{hp:baseHp*2,maxHp:baseHp*2});
  await save(formed.battleId,formed.state);
  assert.equal((await request(root+'/world-battle/stop',{battleId:formed.battleId})).battle.status,'finished');
  assert.equal(Number((await pool.query('SELECT hp FROM character_current_vitals WHERE character_id=$1',[id])).rows[0].hp),baseHp);
  assert.equal((await request(root+'/world-battle/claim',{battleId:formed.battleId})).status,200);
  // Prawdziwa przemiana z bazy pod klawiszem 5: koszty i premie z danych techniki.
  await pool.query("INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,'ssj',3)",[id]);
  const saiyan=await again();
  saiyan.state.started-=60000;saiyan.state.processedThrough-=60000;
  await save(saiyan.battleId,saiyan.state);
  const form=await request(root+'/world-battle/dungeon-step',{battleId:saiyan.battleId,expectedTick:0,inputs:[0,128,0],loadout:{techniques:[null,null,null,null],form:'ssj'}});
  // Przemiana wymaga przeciwnika na piętrze, nie zasięgu, więc włącza się od razu.
  assert.equal(form.status,200);
  assert.ok(form.battle.manualTower.form.turns>0);
  assert.equal((await request(root+'/world-battle/stop',{battleId:saiyan.battleId})).battle.status,'finished');
  assert.equal((await request(root+'/world-battle/claim',{battleId:saiyan.battleId})).status,200);
  const old=await again();
  old.state.manualTower={phase:'running',floor:0};
  await save(old.battleId,old.state);
  const ended=await request(root+'/world-battle/settle',{battleId:old.battleId});
  assert.deepEqual([ended.battle.status,ended.battle.outcome],['finished','stopped']);
 }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});
