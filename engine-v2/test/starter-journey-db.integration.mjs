import {findTestWalk} from './helpers/journey-walk.mjs';
import {isNearWorldEncounter} from '../src/battle/world-encounter-geometry.mjs';
import {loadIslandRaster} from '../src/battle/world-island-raster.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {WorldEditorRepository} from '../src/battle/world-editor-repository.mjs';
import {WorldEditorPublication} from '../src/battle/world-editor-publication.mjs';
import {islandGeometry} from '../src/battle/world-starter-geometry.mjs';

test('new player earns starter quest rewards and travels to the island through authenticated HTTP',{timeout:240000},async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let server;
 try{
  assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,'dboidle_journey_lab','Refuse fixture changes outside dedicated disposable database');
  const runtime=await createWorldRuntime(pool,{pack:{version:1,maps:[]}});
  const editor=new WorldEditorRepository(pool),publication=new WorldEditorPublication(pool);
  const admin=await new AuthService(pool).register('journey_fixture_admin','test-password');
  const snapshot=await runtime.initialSnapshot();
  snapshot.maps=snapshot.maps.filter(m=>['laguna','island','forest','mountain','stadium','centralForest'].includes(m.id));
  for(const m of snapshot.maps)m.portals=m.portals.filter(p=>snapshot.maps.some(d=>d.id===p.to));
  const island=snapshot.maps.find(m=>m.id==='island');
  assert.equal(island.geometry,null,'Original island geometry still needs a real raster review');
  const first=await editor.save({snapshot,actorAccountId:admin.id});
  const candidate=await publication.publish({revisionId:first.id,actorAccountId:admin.id});
  assert.equal(await publication.active(),null);
  const approval=await publication.approveGeometry({publicationId:candidate.id,actorAccountId:admin.id});
  assert.ok(approval.approvedMapIds.includes('laguna'));assert.ok(approval.approvedMapIds.includes('forest'));assert.ok(approval.approvedMapIds.includes('stadium'));assert.ok(!approval.approvedMapIds.includes('island'));
  server=makeServer({pool,worldRuntimeAdapters:runtime.adapters,worldLab:true,worldEditorInitial:runtime.initialSnapshot,onInternalError:e=>console.error(e.stack??e)}).listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  let token;
  async function request(path,body,status=200,auth=token){
   const response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(auth?{Authorization:'Bearer '+auth}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
   const data=await response.json();assert.equal(response.status,status,path+' '+JSON.stringify(data));return data;
  }
  const credentials={login:'journey_player',password:'test-password'};
  await request('/api/v1/auth/register',credentials,201);
  token=(await request('/api/v1/auth/login',credentials)).token;
  const hero=await request('/api/v1/characters',{name:'Journey Warrior',raceId:'saiyan'},201);
  const root='/api/v1/characters/'+hero.id,quest='lagoon-training-dummies',belt='lagoon-white-belt';
  const post=(path,body,status=200)=>request(root+path,body,status);
  const get=path=>request(root+path);
  const start=questId=>post('/quests/start',{questId});
  const claim=(questId,expectedStep,status=200)=>post('/quests/claim',{questId,expectedStep},status);
  // Accelerate only elapsed combat time, not statistics, rewards or character location.
  async function advanceAndStop(battleId,offset){
    const {rows:[stored]}=await pool.query('SELECT state FROM active_world_battles WHERE id=$1',[battleId]);
    const state=stored.state;
    for(const k of ['started','processedThrough','nextHeroAttack','nextRegen','nextZenUse','nextBossRegen'])if(typeof state[k]==='number')state[k]-=offset;
    for(const e of state.enemies)for(const k of ['nextAttack','nextBleedAt','stunnedUntil'])if(typeof e[k]==='number'&&e[k]>0)e[k]-=offset;
    for(const k of ['nextWaveAt','nextGreenAt','greenUntil'])if(typeof state.hero[k]==='number'&&state.hero[k]>0)state.hero[k]-=offset;
    await pool.query('UPDATE active_world_battles SET state=$2::jsonb WHERE id=$1',[battleId,JSON.stringify(state)]);
    let stopped=(await post('/world-battle/stop',{battleId})).battle;
    for(let i=0;i<20&&stopped.status==='running';i++)stopped=(await post('/world-battle/settle',{battleId})).battle;
    assert.equal(stopped.status,'finished');return stopped;
    }
  const initial=(await get('/world-position')).position;
  assert.equal(initial.mapId,'laguna');assert.equal(initial.x,720);
  assert.equal((await get('/world-map')).map.geometryApproved,true);
  assert.equal((await post('/quests/start',{questId:belt},409)).error,'quest_requirement_unmet');
  assert.equal((await post('/world-battle/start',{encounterId:'laguna:mob:0'},403)).error,'encounter_access_denied');
  assert.equal((await post('/world-position/move',{x:200,y:680},409)).error,'world_step_too_far');
  assert.equal((await start(quest)).progress.step_index,0);
  assert.equal((await claim(quest,0)).progress.step_index,1);
  assert.equal((await claim(quest,1,409)).error,'quest_requirement_unmet');
  // Walk to the real tent using server-limited increments; no position writes.
  const marker=(await get('/world-map')).map.markers.find(m=>m.kind==='mob');assert.ok(marker);
  let pos=initial;
  for(let n=0;n<120&&Math.hypot(marker.x-pos.x,marker.y-pos.y)>15;n++){
   const dx=marker.x-pos.x,dy=marker.y-pos.y,dist=Math.hypot(dx,dy),step=Math.min(12,dist);
   await sleep(105);
   pos=(await post('/world-position/move',{x:pos.x+dx/dist*step,y:pos.y+dy/dist*step})).position;
  }
  assert.ok(Math.hypot(marker.x-pos.x,marker.y-pos.y)<=15,'walk reached tent');
  const {battle}=await post('/world-battle/start',{encounterId:'laguna:mob:0'});
  assert.equal((await claim(quest,1,409)).error,'quest_busy');
  const stopped=await advanceAndStop(battle.id,300000);
  assert.equal(stopped.status,'finished');assert.ok(stopped.kills>=10,'Actual combat kills: '+stopped.kills);
  assert.ok(BigInt(stopped.earnedXp)>0n);
  await post('/world-battle/claim',{battleId:battle.id,sell:[]});
  assert.equal((await post('/world-battle/claim',{battleId:battle.id,sell:[]})).replayed,true);
  const ready=(await get('/quests/catalog')).catalog.find(q=>q.id===quest);assert.ok(ready);assert.equal(ready.counter,'10');assert.equal(ready.requirementReady,true);
  const before=await get('');
  assert.equal((await claim(quest,1)).progress.completed,true);
  const after=await get('');assert.equal(Number(after.stats.strength),Number(before.stats.strength)+10);
  assert.equal((await claim(quest,1,409)).error,'quest_step_conflict');
  const inventory=()=>get('/inventory');
  const gift=(await inventory()).items.find(i=>i.definition_id==='quest-starter-gift');assert.ok(gift);
  const op={action:'open',itemId:gift.id,operationId:randomUUID()};
  await post('/inventory',op);assert.equal((await post('/inventory',op)).receipt.replayed,true);
  const opened=(await inventory()).items;
  assert.equal(opened.filter(i=>i.definition_id==='quest-starter-gift').length,0);
  assert.equal(opened.filter(i=>i.definition_id==='senzu-bean-bag').reduce((n,i)=>n+Number(i.quantity),0),2);
  assert.ok(opened.some(i=>i.definition_id==='starter-white-belt'&&i.upgrade_level===0));
  await start(belt);await claim(belt,0);await claim(belt,1);await claim(belt,2);
  const exchanged=(await inventory()).items;
  assert.equal(exchanged.filter(i=>i.definition_id==='starter-white-belt'&&i.upgrade_level===0).length,0);
  assert.ok(exchanged.some(i=>i.definition_id==='starter-white-belt'&&i.upgrade_level===1));
  assert.ok(exchanged.filter(i=>i.definition_id==='small-dragon-balls').reduce((n,i)=>n+Number(i.quantity),0)>=7);
  // Unapproved island must refuse the teleport and leave progress intact.
  assert.equal((await claim(belt,3,503)).error,'quest_step_unsupported');
  assert.equal((await get('/world-position')).position.mapId,'laguna');
  assert.equal((await get('/quests')).quests.find(q=>q.quest_id===belt).step_index,3);
  // Decode the original asset from the checkout, not an invented walkable raster.
  const raster=await loadIslandRaster();assert.ok(raster,'Original island PNG is required');
  island.geometry=islandGeometry(raster.rgba);
  const second=await editor.save({snapshot,expectedRevisionId:first.id,actorAccountId:admin.id});
  const next=await publication.publish({revisionId:second.id,expectedPublicationId:candidate.id,actorAccountId:admin.id});
  assert.equal((await publication.active()).id,candidate.id);
  await publication.approveGeometry({publicationId:next.id,actorAccountId:admin.id});
  assert.equal((await claim(belt,3)).progress.completed,true);
  const arrived=(await get('/world-position')).position;assert.equal(arrived.mapId,'island');assert.equal(arrived.x,island.spawn.x);assert.equal(arrived.y,island.spawn.y);
  assert.equal((await get('/world-map')).map.geometryApproved,true);
  const krillin=await start('island-krillin');assert.equal(krillin.progress.step_index,0);
  assert.equal((await claim('island-krillin',0,409)).error,'quest_requirement_unmet');
  const duel=await post('/quests/fight',{questId:'island-krillin',expectedStep:0});assert.equal(duel.battle.outcome,'win');
  await claim('island-krillin',0);assert.equal((await claim('island-krillin',1)).progress.completed,true);
  assert.ok((await inventory()).items.some(i=>i.definition_id==='quest-white-headband'));
  await request('/api/v1/auth/logout',{});
  token=(await request('/api/v1/auth/login',credentials)).token;
  assert.equal((await get('/world-position')).position.mapId,'island');
  assert.equal((await get('/quests/catalog')).catalog.some(q=>q.id==='island-krillin'),false);
  assert.equal((await get('/quests')).quests.find(q=>q.quest_id==='island-krillin').completed,true);
  // Continue the original master chapter. Equip only items earned in the journey.
  for(const item of (await inventory()).items.filter(i=>['starter-blue-kimono','starter-red-staff','starter-white-belt','starter-black-boots','quest-white-headband'].includes(i.definition_id)&&i.bag_slot!=null)){
   if(item.definition.requiredLevel<=(await get('')).level)await post('/inventory',{action:'equip',itemId:item.id,set:'main',slot:item.definition.slot});
  }
  const bag=(await inventory()).items.find(i=>i.definition_id==='senzu-bean-bag');assert.ok(bag);
  await post('/inventory',{action:'open',itemId:bag.id,operationId:randomUUID()});
  const master='island-master-training';
  await start(master);await claim(master,0);
  assert.equal((await claim(master,1,409)).error,'quest_requirement_unmet');
  const islandPos=(await get('/world-position')).position;
  const path=findTestWalk(island.geometry,islandPos,p=>isNearWorldEncounter(island,{...p,mapId:'island'},'mob'));
  assert.ok(path,'A real collision-checked route to island training must exist');
  for(const p of path){await sleep(105);await post('/world-position/move',p);}
  let trained=0;
  // Real XP curve: stop as soon as the existing level and kill requirements are met.
  for(let attempt=0;attempt<8;attempt++){
   const b=(await post('/world-battle/start',{encounterId:'island:mob:0'})).battle;
   const result=await advanceAndStop(b.id,600000);
   trained+=result.kills;
   await post('/world-battle/claim',{battleId:b.id,sell:[]});
   if(trained>=20&&(await get('')).level>=5)break;
  }
  assert.ok(trained>=20,'Master training requires 20 actual kills; got '+trained);
  const masterReady=(await get('/quests/catalog')).catalog.find(q=>q.id===master);assert.equal(masterReady.counter,'20');
  await claim(master,1);await claim(master,2);
  const beforeMaster=await get('');
  await claim(master,3);
  assert.equal(Number((await get('')).stats.strength),Number(beforeMaster.stats.strength)+20);
  await claim(master,4);
  assert.ok((await get('')).level>=5,'Earn required level using combat');
  assert.equal((await claim(master,5)).progress.completed,true);
  const forestPos=(await get('/world-position')).position;
  assert.equal(forestPos.mapId,'forest');
  const forest=snapshot.maps.find(m=>m.id==='forest');
  assert.equal(forestPos.x,forest.spawn.x);assert.equal(forestPos.y,forest.spawn.y);
  assert.equal((await get('/world-map')).map.geometryApproved,true);
  // Bulma consumes the seven balls earned from the belt tutorial, not a fixture grant.
  await start('forest-bulma');await claim('forest-bulma',0);await claim('forest-bulma',1);await claim('forest-bulma',2);
  assert.ok((await inventory()).items.some(i=>i.definition_id==='special-cc-capsule'));
  assert.ok((await inventory()).items.some(i=>i.definition_id==='white-ring'));
  await start('forest-roshi');
  assert.equal((await claim('forest-roshi',0,409)).error,'quest_requirement_unmet');
 }finally{if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
});
