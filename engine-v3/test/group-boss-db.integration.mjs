import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {tickGroupBosses} from '../src/battle/group-boss.mjs';
import {groupBossDefaults,groupBossStats} from '../src/content/world-boss-rules.mjs';

test('group boss: only the field fights, one round per tick, fallen wait, loot split and claimed once, leaves after its time',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const map={id:'forest',name:'Las',sizeX:20,sizeY:15,portals:[{x:100,y:100,to:'laguna'}]};
 const geometry={complete:true,width:640,height:480,blocked:[]};
 const loadMap=async(_db,id)=>id===map.id?{...map,geometry}:null;
 const catalog={loadMaps:async()=>[map],loadGeometry:async(_db,id)=>id===map.id?geometry:null};
 const adapters={loadMap,inspectMap:loadMap,loadMaps:catalog.loadMaps,movement:{loadGeometry:catalog.loadGeometry,loadMoveSpeedPct:async()=>0,maxElapsedMs:100},portals:{resolvePortal:async()=>null}};
 const server=makeServer({pool,worldRuntimeAdapters:adapters,onInternalError:error=>console.error(error.stack)}).listen(0,'127.0.0.1');
 // Opublikowana treść jest niezmienna, więc publikujemy nową wersję jak kreator.
 const setRules=async(bosses,waveLevel,rebirth)=>{
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   const {rows:[old]}=await c.query("SELECT id,schema_version FROM content_revisions WHERE status='published' FOR UPDATE");
   const {rows:[next]}=await c.query('INSERT INTO content_revisions(schema_version,parent_revision_id) VALUES($1,$2) RETURNING id',[old.schema_version,old.id]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,CASE WHEN definition_id='group_bosses' AND kind='combat_rules' THEN $3::jsonb ELSE data END FROM content_definitions WHERE revision_id=$2",[next.id,old.id,JSON.stringify({bosses})]);
   if(waveLevel)await c.query("UPDATE content_definitions SET data=jsonb_set(data,'{levels}',$2::jsonb) WHERE revision_id=$1 AND kind='technique' AND definition_id='fala_uderzeniowa'",[next.id,JSON.stringify(Array(5).fill(waveLevel))]);
   if(rebirth)await c.query("UPDATE content_definitions SET data=$2::jsonb WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='rebirth'",[next.id,JSON.stringify(rebirth)]);
   await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[old.id]);
   await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[next.id]);
   await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 };
 const errors=[],onError=error=>errors.push(error);
 try{
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port,auth=new AuthService(pool);
  await pool.query('DELETE FROM group_boss_state');
  // Postacie z poprzednich testów nie mogą stać na polu bossa.
  await pool.query("UPDATE character_world_location SET position_x=0,position_y=0 WHERE map_id='forest'");
  await setRules([{...groupBossDefaults,id:'titan',name:'Tytan',image:'assets/ui/moby/buu.webp',maps:[],
   stats:{...Object.fromEntries(groupBossStats.map(k=>[k,0])),hp:1000000,attack:1},loot:[{itemId:'zen-bean-red',weight:1,quantity:1}]}]);
  const player=async()=>{
   const login='grp_'+randomUUID().replaceAll('-','').slice(0,20);
   await auth.register(login,'test-password');
   const token=await auth.login(login,'test-password');
   const call=async(path,body)=>{const r=await fetch(base+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...body&&{'Content-Type':'application/json'}},body:body&&JSON.stringify(body)});return {status:r.status,body:await r.json()};};
   const made=await call('/api/v1/characters',{name:'Grp'+login.slice(4,14),raceId:'saiyan'});
   assert.equal(made.status,201);
   const id=made.body.id;
   const move=(x,y)=>pool.query("UPDATE character_world_location SET map_id='forest',position_x=$2,position_y=$3 WHERE character_id=$1",[id,x,y]);
   return {id,move,call:(path,body)=>call('/api/v1/characters/'+id+'/'+path,body)};
  };
  const first=await player(),second=await player(),away=await player();
  const t0=Date.now(),tick=ms=>tickGroupBosses(pool,catalog,{now:t0+ms,random:()=>0.5,onError});
  const state=async()=>(await pool.query("SELECT * FROM group_boss_state WHERE boss_id='titan'")).rows[0];
  const damage=async p=>(await pool.query('SELECT damage,down FROM group_boss_damage WHERE character_id=$1',[p.id])).rows[0];
  await tick(0);
  const born=await state();
  assert.equal(born.map_id,'forest');assert.equal(born.hp,1000000);
  await first.move(born.x,born.y);await second.move(born.x,born.y);await away.move((born.x+200)%600,born.y);
  const seen=(await away.call('world-presence',{})).body;
  assert.equal(seen.groupBosses[0].name,'Tytan');
  await tick(30000);
  assert.equal((await state()).hp,born.hp,'round not due yet');
  await tick(61000);
  const hit=await damage(first);
  assert.ok(hit.damage>0);assert.ok((await damage(second)).damage>0);assert.equal(await damage(away),undefined);
  await tick(61001);
  assert.equal((await damage(first)).damage,hit.damage,'one round per minute');
  // Po długiej przerwie jest jedna runda, nie dziesięć.
  const before=(await state()).hp;
  await tick(11*60000);
  const drop=before-(await state()).hp;
  assert.ok(Math.abs(drop-hit.damage*2)<1e-3,String(drop));
  // Zajęta postać (podróż) nie bierze udziału.
  await pool.query("INSERT INTO character_travel(character_id,map_id,x,y,arrives_at) VALUES($1,'forest',100,100,clock_timestamp()+interval '1 hour')",[second.id]);
  const idle=(await damage(second)).damage;
  await tick(13*60000);
  assert.equal((await damage(second)).damage,idle);
  await pool.query('DELETE FROM character_travel WHERE character_id=$1',[second.id]);
  // Poległy zostaje z 1 HP i nie walczy, dopóki się nie wyleczy.
  // Szybkość też: przy szybkości 0 postać unikałaby 90% ciosów (unik [46c]).
  await pool.query("UPDATE group_boss_state SET spec=jsonb_set(jsonb_set(spec,'{stats,attack}','1000000000'),'{stats,speed}','1000000000') WHERE boss_id='titan'");
  await tick(15*60000);
  assert.equal((await damage(first)).down,true);
  const vitals=()=>pool.query('SELECT hp FROM character_current_vitals WHERE character_id=$1',[first.id]).then(r=>Number(r.rows[0].hp));
  assert.equal(await vitals(),1);
  const fallen=(await damage(first)).damage;
  await tick(17*60000);
  assert.equal((await damage(first)).damage,fallen);
  await pool.query("UPDATE group_boss_state SET spec=jsonb_set(jsonb_set(spec,'{stats,attack}','1'),'{stats,speed}','0') WHERE boss_id='titan'");
  await pool.query('DELETE FROM character_current_vitals WHERE character_id=ANY($1::uuid[])',[[first.id,second.id]]);
  await tick(19*60000);
  assert.ok((await damage(first)).damage>fallen);
  // Śmierć bossa: nagrody według udziału, boss znika na 24 h.
  await pool.query("UPDATE group_boss_state SET hp=0.001 WHERE boss_id='titan'");
  await tick(21*60000);
  const dead=await state();
  assert.equal(dead.map_id,null);assert.equal(Number(dead.available_at),t0+21*60000+24*3600000);
  const boards=[(await first.call('group-bosses')).body,(await second.call('group-bosses')).body];
  assert.equal((await away.call('group-bosses')).body.rewards.length,0);
  const counts=boards.map(b=>b.rewards[0].items[0].quantity);
  assert.ok(counts.every(n=>n>=1)&&counts[0]+counts[1]<=100&&counts[0]+counts[1]>=98,String(counts));
  const beans=()=>pool.query("SELECT COALESCE(sum(quantity),0)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id='zen-bean-red'",[first.id]).then(r=>r.rows[0].n);
  const had=await beans(),reward=boards[0].rewards[0];
  const claim=()=>first.call('group-bosses/claim',{bossId:reward.bossId,cycle:reward.cycle});
  const results=await Promise.all([claim(),claim()]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal(await beans()-had,counts[0]);
  // Po 24 h wraca z pełnym HP; niepokonany znika po 15 h bez nagród.
  await tick(21*60000+24*3600000);
  const again=await state();
  assert.equal(again.hp,1000000);
  await first.move(again.x,again.y);
  await tick(22*60000+24*3600000);
  await tick(21*60000+39*3600000);
  assert.equal((await state()).map_id,null);
  assert.equal((await first.call('group-bosses')).body.rewards.length,0);
  // [40c] Efekty technik trwają między rundami: zbieranie, rzut z krwawieniem, krwawienie w kolejnej rundzie.
  // Ogłuszenie na światowym World Bossie nie działa.
  await setRules([{...groupBossDefaults,id:'titan',name:'Tytan',image:'assets/ui/moby/buu.webp',maps:[],
   stats:{...Object.fromEntries(groupBossStats.map(k=>[k,0])),hp:1000000,attack:1},loot:[{itemId:'zen-bean-red',weight:1,quantity:1}]}],
   {costKi:0,baseDamage:100,cooldownMs:0,durationRounds:5,effects:{gather:{bonusPct:50,cooldownRounds:4},bleed:{damagePct:10},stun:{chancePct:100}}});
  await pool.query("INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,'fala_uderzeniowa',1) ON CONFLICT DO NOTHING",[first.id]);
  await pool.query('DELETE FROM character_current_vitals WHERE character_id=$1',[first.id]);
  await pool.query("UPDATE group_boss_state SET available_at=0 WHERE boss_id='titan'");
  const later=60*3600000;
  await tick(later);
  const third=await state();
  await first.move(third.x,third.y);
  const effects=async()=>(await pool.query('SELECT damage,effects FROM group_boss_damage WHERE character_id=$1',[first.id])).rows[0];
  await tick(later+61000);
  const gathered=await effects();
  assert.equal(gathered.damage,0,'zbieranie zabiera turę');
  assert.equal(gathered.effects.hero.gathered.fala_uderzeniowa,50);
  await tick(later+122000);
  const fired=await effects();
  assert.ok(fired.damage>0);
  assert.equal(fired.effects.enemy.stunTurns,0);
  assert.equal(fired.effects.enemy.bleedTurns,4,'pierwsza tura krwawienia od razu w tej rundzie');
  assert.ok(fired.effects.enemy.bleedDamage>0);
  // [T-014] Wspólny boss: Pojedynek Umysłów nie działa (to nie „sam na sam”), a Paraliż nie zabiera wspólnego HP.
  const {rows:[{data:rules}]}=await pool.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='rebirth'");
  const on=structuredClone(rules);on.enabled=true;on.tree.paths.intelligence[15].kiCost=1;
  await pool.query('UPDATE character_world_location SET position_x=0,position_y=0');
  await pool.query('DELETE FROM group_boss_state');
  await setRules([{...groupBossDefaults,id:'titan',name:'Tytan',image:'assets/ui/moby/buu.webp',maps:[],
   stats:{...Object.fromEntries(groupBossStats.map(k=>[k,0])),hp:1000000,attack:200,speed:1000000000,critChance:55,critDamage:100},loot:[{itemId:'zen-bean-red',weight:1,quantity:1}]}],undefined,on);
  const plain=await player(),duel=await player(),mind=await player();
  const buy=(p,node)=>pool.query("INSERT INTO character_rebirth(character_id,count,points,bonuses,baselines,tree_path,tree_nodes,tree_spent,tree_levels) VALUES($1,5,200,'{}','{}','intelligence',16,10,$2)",[p.id,Array.from({length:16},(_,i)=>i===node-1?10:0)]);
  // Wszyscy po odrodzeniu, różni ich tylko węzeł (0 = żaden).
  await buy(plain,0);await buy(duel,11);await buy(mind,16);
  const last=100*3600000;
  await tick(last);
  const fourth=await state();
  for(const p of [plain,duel,mind])await p.move(fourth.x,fourth.y);
  await tick(last+61000);
  const hp=p=>pool.query('SELECT hp FROM character_current_vitals WHERE character_id=$1',[p.id]).then(r=>Number(r.rows[0].hp));
  assert.equal(await hp(duel),await hp(plain),'krytyk bossa nie słabnie');
  const paralyzed=(await pool.query('SELECT damage,effects FROM group_boss_damage WHERE character_id=$1',[mind.id])).rows[0];
  assert.equal(paralyzed.effects.enemy.held,70);
  assert.ok(paralyzed.damage<100000,String(paralyzed.damage));
  assert.ok((await state()).hp>900000);
  assert.ok(await hp(mind)>await hp(plain),'sparaliżowany boss bije słabiej');
  assert.deepEqual(errors,[]);
 }finally{
  try{await setRules([]);await pool.query('DELETE FROM group_boss_state');}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await pool.end();}
 }
});
