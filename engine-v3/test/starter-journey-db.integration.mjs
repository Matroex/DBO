import {readFile} from 'node:fs/promises';
import {findTowerInputs} from './helpers/journey-tower.mjs';
import {TOWER_TICK_MS} from '../src/battle/tower-climb.mjs';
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

test('new player earns starter quest rewards and travels to the island through authenticated HTTP',{timeout:1200000},async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let server;
 try{
  assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,'dboidle_journey_lab','Refuse fixture changes outside dedicated disposable database');
  const pack=JSON.parse(await readFile(new URL('../../data/gm-world-published.json',import.meta.url),'utf8'));
  const runtime=await createWorldRuntime(pool,{pack,islandRaster:null});
  const editor=new WorldEditorRepository(pool),publication=new WorldEditorPublication(pool);
  const admin=await new AuthService(pool).register('journey_fixture_admin','test-password');
  const snapshot=await runtime.initialSnapshot();
  snapshot.maps=snapshot.maps.filter(m=>['laguna','island','forest','mountain','stadium','centralForest','highTowerForest','mountainLake','mountainTown','armyBase','forestEdge','centralSector','banditLand','nowa-mapa-5'].includes(m.id));
  for(const m of snapshot.maps)m.portals=m.portals.filter(p=>snapshot.maps.some(d=>d.id===p.to));
  const island=snapshot.maps.find(m=>m.id==='island');
  assert.equal(island.geometry,null,'Original island geometry still needs a real raster review');
  const first=await editor.save({snapshot,actorAccountId:admin.id});
  const candidate=await publication.publish({revisionId:first.id,actorAccountId:admin.id});
  assert.equal(await publication.active(),null);
  const approval=await publication.approveGeometry({publicationId:candidate.id,actorAccountId:admin.id});
  assert.ok(approval.approvedMapIds.includes('laguna'));assert.ok(approval.approvedMapIds.includes('forest'));assert.ok(approval.approvedMapIds.includes('stadium'));assert.ok(approval.approvedMapIds.includes('centralForest'));assert.ok(approval.approvedMapIds.includes('highTowerForest'));assert.ok(!approval.approvedMapIds.includes('island'));
  server=makeServer({pool,worldRuntimeAdapters:runtime.adapters,worldLab:true,worldEditorInitial:runtime.initialSnapshot,onInternalError:e=>console.error(e.stack??e)}).listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  let token;
  async function request(path,body,status=200,auth=token){
   const response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(auth?{Authorization:'Bearer '+auth}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
   const data=await response.json();assert.equal(response.status,status,path+' '+JSON.stringify(data));return data;
  }
  const credentials={login:'journey_player',password:'test-password',acceptTerms:true};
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
  // Moby startowe po staremu: zwykły atak nie dzieli się na grupę.
  assert.equal((await pool.query('SELECT state FROM active_world_battles WHERE id=$1',[battle.id])).rows[0].state.splitBasic,false);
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
  const roshi='forest-roshi';
  assert.equal((await claim(roshi,0,409)).error,'quest_requirement_unmet');
  assert.equal((await get('/spirit')).unlocked,false);
  assert.equal((await post('/spirit/start',{minutes:1},409)).error,'spirit_locked');
  const settings=(await get('/world-settings')).settings;
  await post('/world-settings',{...settings,beans:{...settings.beans,red:true,blue:true,green:true}});
  const forestWalk=findTestWalk(forest.geometry,forestPos,p=>isNearWorldEncounter(forest,{...p,mapId:'forest'},'mob'));
  assert.ok(forestWalk,'Route to wild animals on original forest map');
  for(const p of forestWalk){await sleep(105);await post('/world-position/move',p);}
  // Use seeded draws solely in this isolated test process. All loot probabilities,
  // combat formulas, XP and quest checks stay the original published rules.
  const originalRandom=Math.random;let seed=0x6d2b79f5;
  Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  try{
   // [55] Moby poza mapami startowymi są liczone od postaci trenującej co poziom:
   // po śmierci w walce gracz trenuje normalnie, a bez ani jednego zabójstwa próbuje znowu.
   let deaths=0;
   async function hunt(encounterId,offset=600000){
    for(let attempt=0;;attempt++){
     const {battle}=await post('/world-battle/start',{encounterId});
     const result=await advanceAndStop(battle.id,offset);
     await post('/world-battle/claim',{battleId:battle.id,sell:[]});
     if(result.outcome==='loss'){deaths++;for(const attribute of ['strength','speed','endurance','intelligence','ki'])await train(attribute,6);}
     if(result.kills>0)return result;
     assert.ok(attempt<20,'Battle failed to earn kills: '+JSON.stringify(result));
    }
   }
   // Stone is a 1% drop: earn it through settlement, never inject a reward.
   // 12–13 zabójstw na polowanie: 12 polowań to ok. 150 rzutów po 1%, czyli zależnie od ziarna ok. 1/5 szans na brak
   // kamienia (nowy drop na tym mobie przesunął ciąg). 60 polowań daje poniżej 0,1%; pętla kończy się na pierwszym kamieniu.
   for(let attempt=0;attempt<60;attempt++){
    if((await inventory()).items.some(i=>i.definition_id==='quest-turtle-stone'))break;
    await hunt('forest:mob:0');
   }
   assert.ok((await inventory()).items.some(i=>i.definition_id==='quest-turtle-stone'),'Stone must be earned');
   await claim(roshi,0);
   assert.equal((await get('/spirit')).unlocked,true);
   assert.equal((await claim(roshi,1,409)).error,'quest_requirement_unmet');
   const spirit=await post('/spirit/start',{minutes:1});
   assert.equal(spirit.session.status,'active');
   assert.equal((await post('/world-battle/start',{encounterId:'forest:mob:0'},409)).error,'activity_busy');
   // Advance the session clock only, preserving its original one-minute duration.
   await pool.query("UPDATE training_jobs SET starts_at=starts_at-interval '65 seconds',ends_at=ends_at-interval '65 seconds' WHERE id=$1 AND character_id=$2 AND kind='spirit' AND status='active'",[spirit.session.id,hero.id]);
   const learned=await get('/spirit');
   assert.equal(learned.session.status,'completed');assert.equal(learned.session.processed,1);
   assert.ok(learned.state.points>=1||learned.state.level>1);
   await claim(roshi,1);
   assert.equal((await claim(roshi,2,409)).error,'quest_requirement_unmet');
   for(let attempt=0;attempt<8;attempt++){
    const stage=(await get('/quests/catalog')).catalog.find(q=>q.id===roshi);
    if(stage.counterReady)break;
    await hunt('forest:mob:0');
   }
   const counted=(await get('/quests/catalog')).catalog.find(q=>q.id===roshi);
   assert.equal(counted.counter,'30');
   const staff=(await inventory()).items.find(i=>i.definition_id==='starter-red-staff');assert.ok(staff);
   if(staff.bag_slot==null)await post('/inventory',{action:'unequip',set:'main',slot:staff.definition.slot});
   await claim(roshi,2);
   const upgraded=(await inventory()).items.find(i=>i.definition_id==='starter-red-staff'&&i.upgrade_level===4);assert.ok(upgraded);
   await post('/inventory',{action:'equip',itemId:upgraded.id,set:'main',slot:upgraded.definition.slot});
   // Earn the level gate with progressively stronger published wild animals.
   for(let attempt=0;attempt<12&&(await get('')).level<10;attempt++){
    await hunt('forest:mob:2');
   }
   assert.ok((await get('')).level>=10,'Level 10 must be earned');
   assert.equal((await claim(roshi,3)).progress.completed,true);
   const mountainPos=(await get('/world-position')).position;
   const mountain=snapshot.maps.find(m=>m.id==='mountain');
   assert.deepEqual({mapId:mountainPos.mapId,x:mountainPos.x,y:mountainPos.y},{mapId:'mountain',...mountain.spawn});
   assert.ok((await inventory()).items.some(i=>i.definition_id==='white-amulet'));
   assert.equal((await get('/world-map')).map.geometryApproved,true);
   await start('mountain-roshi');
   const mountainQuest='mountain-roshi';
   if((await get('')).level<20)assert.equal((await claim(mountainQuest,0,409)).error,'quest_requirement_unmet');
   const moves=Array(21).fill(null);moves[0]='tech:fala_uderzeniowa';
   assert.equal((await post('/combat-layout/story',{moves},409)).error,'technique_locked');
   assert.equal((await get('/techniques')).techniques.some(t=>t.id==='fala_uderzeniowa'),false);
   for(const item of (await inventory()).items.filter(i=>['white-amulet','white-ring'].includes(i.definition_id)&&i.bag_slot!=null)){
    if(item.definition.requiredLevel<=(await get('')).level)await post('/inventory',{action:'equip',itemId:item.id,set:'main',slot:item.definition.slot});
   }
   // Strengthen the character through real training claims, not direct stat writes.
   async function train(attribute,hours){
    const before=Number((await get('')).stats[attribute]);
    const preview=(await post('/training/preview',{attribute,hours})).preview;
    const {job}=await post('/training/start',{attribute,hours});
    assert.equal(job.parameters.reward,preview.reward);
    assert.equal((await post('/training/claim',{jobId:job.id},409)).error,'training_not_ready');
    assert.equal((await post('/world-battle/start',{encounterId:'mountain:mob:0'},409)).error,'activity_busy');
    await pool.query("UPDATE training_jobs SET starts_at=starts_at-($3::int*interval '1 hour'),ends_at=ends_at-($3::int*interval '1 hour') WHERE id=$1 AND character_id=$2 AND status='active'",[job.id,hero.id,hours+1]);
    assert.equal((await post('/training/claim',{jobId:job.id})).job.status,'completed');
    assert.equal(Number((await get('')).stats[attribute]),before+preview.reward);
    await post('/training/claim',{jobId:job.id});
    assert.equal(Number((await get('')).stats[attribute]),before+preview.reward,'Repeated claim cannot grant training twice');
   }
   for(const attribute of ['strength','endurance','speed','intelligence','ki'])await train(attribute,6);
   const route=findTestWalk(mountain.geometry,mountainPos,p=>isNearWorldEncounter(mountain,{...p,mapId:'mountain'},'mob'));
   assert.ok(route,'Collision-checked route to mountain encounter');
   for(const p of route){await sleep(105);await post('/world-position/move',p);}
   // The second earned bag provides beans for the longer mountain chapter.
   const remainingBag=(await inventory()).items.find(i=>i.definition_id==='senzu-bean-bag');
   if(remainingBag)await post('/inventory',{action:'open',itemId:remainingBag.id,operationId:randomUUID()});
   await start('mountain-wanderer');await claim('mountain-wanderer',0);
   await hunt('mountain:mob:0',600000);
   for(let attempt=0;attempt<5;attempt++){
    if((await get('/quests/catalog')).catalog.find(q=>q.id==='mountain-wanderer').counterReady)break;
    await hunt('mountain:mob:0',600000);
   }
   const defenseBefore=Number((await get('')).stats.strength);
   await claim('mountain-wanderer',1);
   assert.equal(Number((await get('')).stats.strength),defenseBefore+50);
   await claim('mountain-wanderer',2);
   assert.ok((await inventory()).items.some(i=>i.definition_id==='zen-bean-red'));
   assert.equal((await claim('mountain-wanderer',3)).progress.completed,true);
   for(let attempt=0;attempt<30&&(await get('')).level<20;attempt++)await hunt('mountain:mob:2',600000);
   assert.ok((await get('')).level>=20,'Level 20 must be earned by real combat');
   await claim(mountainQuest,0);
   const kiBefore=Number((await get('')).stats.ki);
   await claim(mountainQuest,1);assert.equal(Number((await get('')).stats.ki),kiBefore+50);
   await claim(mountainQuest,2);
   const technique=(await get('/techniques')).techniques.find(t=>t.id==='fala_uderzeniowa');
   assert.equal(technique.level,1);assert.equal(technique.upgrade.reason,'required_level');
   assert.deepEqual((await post('/combat-layout/story',{moves})).moves,moves);
   assert.deepEqual((await get('/combat-layout/story')).moves,moves);
   const waveSettings=(await get('/world-settings')).settings;
   await post('/world-settings',{...waveSettings,waveEnabled:true,techniqueId:'fala_uderzeniowa'});
   if((await get('')).level<25)assert.equal((await claim(mountainQuest,3,409)).error,'quest_requirement_unmet');
   for(let attempt=0;attempt<30&&(await get('')).level<25;attempt++)await hunt('mountain:mob:2',600000);
   assert.ok((await get('')).level>=25,'Level 25 must be earned by real combat');
   assert.equal((await claim(mountainQuest,3)).progress.completed,true);
   const stadiumPos=(await get('/world-position')).position;
   assert.equal(stadiumPos.mapId,'stadium');assert.equal(stadiumPos.y,208);
   assert.equal((await get('/world-map')).map.geometryApproved,true);
   const stadium='stadium-first-tournament';await start(stadium);await claim(stadium,0);
   assert.ok((await inventory()).items.some(i=>i.definition_id==='stroj-001'));
   for(const step of [1,2,3]){
    assert.equal((await claim(stadium,step,409)).error,'quest_requirement_unmet');
    const fight=await post('/quests/fight',{questId:stadium,expectedStep:step});
    assert.equal(fight.battle.outcome,'win','Stadium fight '+step);
    assert.equal((await post('/quests/fight',{questId:stadium,expectedStep:step},409)).error,'quest_step_conflict');
    await claim(stadium,step);
   }
   const trophy=(await inventory()).items.find(i=>i.definition_id==='quest-glory-belt');assert.ok(trophy);
   await claim(stadium,4);assert.equal((await claim(stadium,5)).progress.completed,true);
   assert.equal((await inventory()).items.some(i=>i.id===trophy.id),false);
   const centralPos=(await get('/world-position')).position,central=snapshot.maps.find(m=>m.id==='centralForest');
   assert.deepEqual({mapId:centralPos.mapId,x:centralPos.x,y:centralPos.y},{mapId:'centralForest',...central.spawn});
   assert.equal((await get('/world-map')).map.geometryApproved,true);
   await start('central-forest-woodcutter');
   await claim('central-forest-woodcutter',0);
   const woodcutter='central-forest-woodcutter',tower='high-tower-journey';
   assert.equal((await claim(woodcutter,1,409)).error,'quest_requirement_unmet');
   // Train using earned levels; no changes to the published combat or enemy stats.
   for(const attribute of ['strength','speed','endurance','intelligence','ki'])await train(attribute,6);
   const victory=await post('/quests/fight',{questId:woodcutter,expectedStep:1});
   assert.equal(victory.battle.outcome,'win');await claim(woodcutter,1);
   const coinsBefore=BigInt((await get('')).wallets.dragon_coin??0);
   await claim(woodcutter,2);
   assert.equal(BigInt((await get('')).wallets.dragon_coin),coinsBefore+5n);
   assert.equal((await claim(woodcutter,3)).progress.completed,true);
   const portal=central.portals.find(p=>p.to==='highTowerForest');assert.ok(portal);
   const portalId=portal.portalId??('xy:'+portal.x+':'+portal.y);
   assert.equal((await post('/world-position/portal',{portalId},409)).error,'portal_out_of_range');
   const portalWalk=findTestWalk(central.geometry,centralPos,p=>Math.hypot(p.x-portal.x,p.y-portal.y)<50);
   assert.ok(portalWalk,'Route to tower forest portal');
   for(const p of portalWalk){await sleep(105);await post('/world-position/move',p);}
   const entered=(await post('/world-position/portal',{portalId})).position;
   assert.equal(entered.mapId,'highTowerForest');
   assert.equal((await get('/world-map')).map.geometryApproved,true);
   assert.equal((await start(tower)).progress.step_index,0);
   await claim(tower,0);
   assert.equal((await claim(tower,1,409)).error,'quest_requirement_unmet');
   assert.equal((await post('/quests/fight',{questId:tower,expectedStep:1})).battle.outcome,'win');
   await claim(tower,1);for(const step of [2,3,4])await claim(tower,step);
   assert.equal((await post('/quests/fight',{questId:tower,expectedStep:5})).battle.outcome,'win');
   const parts=async()=> (await inventory()).items.filter(i=>i.definition_id==='smith-upgrade-2').reduce((n,i)=>n+Number(i.quantity),0);
   const partsBefore=await parts(),xpBefore=await get('');
   await claim(tower,5);
   assert.equal(await parts(),partsBefore+2);
   assert.ok((await get('')).level>xpBefore.level||BigInt((await get('')).experience)>BigInt(xpBefore.experience));
   await claim(tower,6);
   const bonus=async key=>Number((await pool.query('SELECT value FROM character_quest_bonuses WHERE character_id=$1 AND bonus_id=$2',[hero.id,key])).rows[0]?.value??0);
   const hpBefore=await bonus('questMaxHp');
   await claim(tower,7);
   assert.equal(await bonus('questMaxHp'),hpBefore-20);
   assert.equal((await claim(tower,7,409)).error,'quest_step_conflict');
   assert.equal(await bonus('questMaxHp'),hpBefore-20);
   const scripted=(await pool.query("SELECT count(*)::int AS n FROM battle_records WHERE character_id=$1 AND mode='story' AND outcome='loss' AND result->>'scriptedDefeat'='true' AND result->>'questId'=$2",[hero.id,tower])).rows[0];
   assert.equal(scripted.n,1);
   await claim(tower,8);await claim(tower,9);
   const inputs=findTowerInputs();assert.ok(inputs?.length);
   const strength=async()=>Number((await get('')).stats.strength);
   const speedBefore=await bonus('questAttackSpeedPct'),strengthBefore=await strength();
   async function climb(step,checkReward){
    assert.equal((await claim(tower,step,409)).error,'quest_requirement_unmet');
    const initial=(await post('/quests/climb-start',{questId:tower,expectedStep:step})).session;
    const session=(await post('/quests/climb-start',{questId:tower,expectedStep:step})).session;
    assert.notEqual(initial.sessionId,session.sessionId);
    const tick=(sessionId,expectedTick,values,status=200)=>post('/quests/climb-tick',{questId:tower,expectedStep:step,sessionId,expectedTick,inputs:values},status);
    assert.equal((await tick(initial.sessionId,0,[1],409)).error,'climb_session_conflict');
    assert.equal((await tick(session.sessionId,0,Array(100).fill(1),409)).error,'climb_tick_conflict');
    // Allow only the elapsed time, not a cleared state. Real inputs go through
    // the server's collision and tick checks; the test never writes state.
    await pool.query("UPDATE character_tower_sessions SET started_at=clock_timestamp()-($2::int*interval '1 millisecond') WHERE session_id=$1",[session.sessionId,(inputs.length+100)*TOWER_TICK_MS]);
    let state=session.state;
    for(let i=0;i<inputs.length;i+=100){
     const response=await tick(session.sessionId,state.tick,inputs.slice(i,i+100));
     state=response.session.state;
     if(i===0&&!state.cleared)assert.equal((await tick(session.sessionId,0,[1],409)).error,'climb_tick_conflict');
    }
    assert.equal(state.cleared,true);await checkReward();
    assert.equal((await tick(session.sessionId,state.tick,[1])).session.state.cleared,true);
    await checkReward();
    await claim(tower,step);await checkReward();
    assert.equal((await claim(tower,step,409)).error,'quest_step_conflict');
   }
   await climb(10,async()=>assert.equal(await strength(),strengthBefore+50));
   await claim(tower,11);await claim(tower,12);
   await climb(13,async()=>assert.equal(await bonus('questAttackSpeedPct'),speedBefore+10));
   await claim(tower,14);
   await climb(15,async()=>assert.equal(await strength(),strengthBefore+100));
   const bagsBefore=(await inventory()).items.filter(i=>i.definition_id==='senzu-bean-bag').reduce((n,i)=>n+Number(i.quantity),0);
   await claim(tower,16);
   assert.equal((await inventory()).items.filter(i=>i.definition_id==='senzu-bean-bag').reduce((n,i)=>n+Number(i.quantity),0),bagsBefore+1);
   const redBeans=(await inventory()).items.filter(i=>i.definition_id==='zen-bean-red').reduce((n,i)=>n+Number(i.quantity),0);
   if(!redBeans){const bag=(await inventory()).items.find(i=>i.definition_id==='senzu-bean-bag');await post('/inventory',{action:'open',itemId:bag.id,operationId:randomUUID()});}
   await claim(tower,17);
   assert.equal(await bonus('questMaxHp'),hpBefore+30);
   if((await get('')).level<35)assert.equal((await claim(tower,18,409)).error,'quest_requirement_unmet');
   await request('/api/v1/auth/logout',{});
   token=(await request('/api/v1/auth/login',credentials)).token;
   assert.equal((await get('/world-position')).position.mapId,'highTowerForest');
   assert.equal((await get('/quests')).quests.find(q=>q.quest_id===tower).step_index,18);
   const towerMap=snapshot.maps.find(m=>m.id==='highTowerForest');
   const northPortal=towerMap.portals.find(p=>p.to==='mountainLake');assert.ok(northPortal);
   const northId=northPortal.portalId??('xy:'+northPortal.x+':'+northPortal.y);
   async function walkTo(map,goal){
    const from=(await get('/world-position')).position;assert.equal(from.mapId,map.id);
    const path=findTestWalk(map.geometry,from,goal);assert.ok(path,'Walk on '+map.id);
    for(const p of path){await sleep(105);await post('/world-position/move',p);}
   }
   for(const attribute of ['strength','speed','endurance','intelligence','ki'])await train(attribute,6);
   await walkTo(towerMap,p=>isNearWorldEncounter(towerMap,{...p,mapId:towerMap.id},'mob'));
   for(let attempt=0;attempt<40&&(await get('')).level<35;attempt++)await hunt('hightowerforest:mob:0',600000);
   assert.ok((await get('')).level>=35,'Earn level 35');
   await claim(tower,18);
   assert.equal((await claim(tower,19,409)).error,'quest_requirement_unmet');
   // Level 35 alone is not sufficient to guarantee a win: prepare through
   // the normal training interface, and handle a real loss by training again.
   async function winStory(questId,expectedStep){
    let last;
    for(let attempt=0;attempt<4;attempt++){
     last=(await post('/quests/fight',{questId,expectedStep})).battle;
     if(last.outcome==='win')return last;
     assert.equal((await claim(questId,expectedStep,409)).error,'quest_requirement_unmet');
     for(const attribute of ['strength','speed','endurance','intelligence','ki'])await train(attribute,6);
    }
    assert.fail('Story duel '+questId+':'+expectedStep+' ended '+last?.outcome+' at level '+(await get('')).level+'; final combat: '+JSON.stringify({player:{hp:last?.player?.hp,attack:last?.player?.attack,armor:last?.player?.armor},enemy:{hp:last?.enemy?.hp,attack:last?.enemy?.attack,armor:last?.enemy?.armor},rounds:last?.rounds}));
   }
   for(let i=0;i<3;i++)for(const attribute of ['strength','speed','endurance','intelligence','ki'])await train(attribute,6);
   await winStory(tower,19);
   await claim(tower,19);
   assert.ok((await inventory()).items.some(i=>i.definition_id==='quest-red-staff'));
   assert.equal((await claim(tower,20)).progress.completed,true);
   await walkTo(towerMap,p=>Math.hypot(p.x-northPortal.x,p.y-northPortal.y)<50);
   assert.equal((await post('/world-position/portal',{portalId:northId})).position.mapId,'mountainLake');
   const north='north-journey',lake=snapshot.maps.find(m=>m.id==='mountainLake');
   assert.equal((await get('/world-map')).map.geometryApproved,true);
   assert.ok(!(await get('/quests/pickups')).pickups.some(p=>p.id==='north-pickup-ball'));
   await start(north);for(const step of [0,1,2])await claim(north,step);
   const pickup=(await get('/quests/pickups')).pickups.find(p=>p.id==='north-pickup-ball');assert.ok(pickup);
   assert.equal((await claim(north,3,409)).error,'quest_requirement_unmet');
   assert.equal((await post('/quests/pickup',{pickupId:pickup.id},409)).error,'pickup_out_of_range');
   await walkTo(lake,p=>Math.hypot(p.x-pickup.x,p.y-pickup.y)<=35);
   const collected=await post('/quests/pickup',{pickupId:pickup.id});assert.equal(collected.pickup.itemId,'quest-three-star-ball');
   assert.equal((await post('/quests/pickup',{pickupId:pickup.id},409)).error,'pickup_already_claimed');
   assert.ok(!(await get('/quests/pickups')).pickups.some(p=>p.id===pickup.id));
   await claim(north,3);assert.ok(!(await inventory()).items.some(i=>i.definition_id==='quest-three-star-ball'));
   await claim(north,4);await claim(north,5);
   assert.equal((await claim(north,6,409)).error,'quest_requirement_unmet');
   assert.equal((await get('/quests/catalog')).catalog.find(q=>q.id===north).count,200);
   const forester='north-forester';
   await start(forester);await claim(forester,0);
   assert.equal((await claim(forester,1,409)).error,'quest_requirement_unmet');
   const quantity=async id=>(await inventory()).items.filter(i=>i.definition_id===id).reduce((n,i)=>n+Number(i.quantity),0);
   // Use earned beans and train normally before entering the higher-level exp zone.
   for(const attribute of ['strength','speed','endurance','intelligence','ki'])await train(attribute,6);
   const earnedBag=(await inventory()).items.find(i=>i.definition_id==='senzu-bean-bag');
   if(earnedBag)await post('/inventory',{action:'open',itemId:earnedBag.id,operationId:randomUUID()});
   await walkTo(lake,p=>isNearWorldEncounter(lake,{...p,mapId:lake.id},'mob'));
   const catalogQuest=async id=>(await get('/quests/catalog')).catalog.find(q=>q.id===id);
   let kills=0;
   for(let attempt=0;attempt<40;attempt++){
    if((await catalogQuest(north)).counterReady)break;
    const old=await catalogQuest(forester);
    const result=await hunt('mountainlake:mob:0',600000);kills+=result.kills;
    if(old?.stepIndex===1&&(await catalogQuest(forester)).counterReady){
     assert.equal((await catalogQuest(forester)).counter,'100');
     const before=await strength();await claim(forester,1);assert.equal(await strength(),before+100);
     assert.equal((await catalogQuest(forester)).counter,'0');
    }
   }
   assert.ok(kills>=200,'200 actual northern kills required');
   assert.equal((await catalogQuest(north)).counter,'200');
   const beforeVillageBag=await quantity('senzu-bean-bag');
   await claim(north,6);assert.equal(await quantity('senzu-bean-bag'),beforeVillageBag+1);
   await claim(north,7);
   await winStory(north,8);await claim(north,8);
   await claim(north,9);
   await winStory(north,10);
   const rescueStrength=await strength();await claim(north,10);assert.equal(await strength(),rescueStrength+100);
   await winStory(north,11);
   const rescueDefense=await bonus('questDefenseBonus');await claim(north,11);
   assert.equal(await bonus('questDefenseBonus'),rescueDefense+100);
   assert.equal(await quantity('quest-chief-daughter'),1);
   await claim(north,12);await claim(north,13);
   assert.equal(await quantity('quest-chief-daughter'),0);
   assert.equal(await quantity('quest-three-star-ball'),1);
   const materials=['smith-scouter','smith-ki','smith-ore'];
   const beforeMaterials=await Promise.all(materials.map(quantity));await claim(north,14);
   for(let i=0;i<materials.length;i++)assert.equal(await quantity(materials[i]),beforeMaterials[i]+1);
   if((await get('')).level<50)assert.equal((await claim(north,15,409)).error,'quest_requirement_unmet');
   const villageBag=(await inventory()).items.find(i=>i.definition_id==='senzu-bean-bag');
   if(villageBag)await post('/inventory',{action:'open',itemId:villageBag.id,operationId:randomUUID()});
   for(let attempt=0;attempt<60&&(await get('')).level<50;attempt++){
    await hunt('mountainlake:mob:0',600000);
    const stage=await catalogQuest(forester);
    if(stage?.stepIndex===2&&stage.counterReady){
     assert.equal(stage.counter,'200');
     const before=await strength();await claim(forester,2);assert.equal(await strength(),before+100);
    }
   }
   assert.ok((await get('')).level>=50,'Earn level 50 using original northern mobs');
   assert.equal((await claim(north,15)).progress.completed,true);
   const townPos=(await get('/world-position')).position,town=snapshot.maps.find(m=>m.id==='mountainTown');
   assert.deepEqual({mapId:townPos.mapId,x:townPos.x,y:townPos.y},{mapId:'mountainTown',...town.spawn});
   assert.equal((await get('/world-map')).map.geometryApproved,true);
   const traveler='mountain-town-journey';await start(traveler);
   await winStory(traveler,0);await claim(traveler,0);await claim(traveler,1);
   const zeniBefore=BigInt((await get('')).wallets.zeni??0);
   await claim(traveler,2);assert.equal(BigInt((await get('')).wallets.zeni),zeniBefore+10n);
   if((await get('')).level<60)assert.equal((await claim(traveler,3,409)).error,'quest_requirement_unmet');
   await start('mountain-town-treasures');await claim('mountain-town-treasures',0);
   assert.equal((await claim('mountain-town-treasures',1,409)).error,'quest_requirement_unmet');
   // [55] Moby miasteczka są liczone od postaci z treningiem na każdy poziom. Po jednej turze
   // próg 60 wypadał dokładnie na ostatnim z 60 polowań, więc bohater trenuje trzy tury.
   for(let i=0;i<3;i++)for(const attribute of ['strength','speed','endurance','intelligence','ki'])await train(attribute,6);
   await walkTo(town,p=>isNearWorldEncounter(town,{...p,mapId:town.id},'mob'));
   let townHunts=0;
   for(;townHunts<60&&(await get('')).level<60;townHunts++)await hunt('mountaintown:mob:0',600000);
   assert.ok((await get('')).level>=60,'Earn level 60');
   console.log('town hunts',townHunts);
   await claim(traveler,3);assert.equal((await claim(traveler,4)).progress.completed,true);
   const armyPortal=town.portals.find(p=>p.to==='armyBase');assert.ok(armyPortal);
   await walkTo(town,p=>Math.hypot(p.x-armyPortal.x,p.y-armyPortal.y)<50);
   const armyId=armyPortal.portalId??('xy:'+armyPortal.x+':'+armyPortal.y);
   assert.equal((await post('/world-position/portal',{portalId:armyId})).position.mapId,'armyBase');
   const army=snapshot.maps.find(m=>m.id==='armyBase'),chapter='pierwsza-podroz-kontynuacja',warrior='nowy-quest-2';
   assert.equal((await get('/world-map')).map.geometryApproved,true);
   await start(chapter);await claim(chapter,0);
   for(let i=0;i<4;i++)for(const attribute of ['strength','speed','endurance','intelligence','ki'])await train(attribute,6);
   const ballsBefore=await quantity('quest-three-star-ball');
   for(const step of [1,2,3,4]){
    assert.equal((await claim(chapter,step,409)).error,'quest_requirement_unmet');
    await winStory(chapter,step);await claim(chapter,step);
   }
   assert.equal(await quantity('quest-three-star-ball'),ballsBefore+2);
   await claim(chapter,5);assert.equal(await quantity('quest-three-star-ball'),ballsBefore+3);
   if((await get('')).level<70)assert.equal((await claim(chapter,6,409)).error,'quest_requirement_unmet');
   await walkTo(army,p=>isNearWorldEncounter(army,{...p,mapId:army.id},'mob'));
   for(let attempt=0;attempt<60&&(await get('')).level<65;attempt++)await hunt('armybase:mob:0',600000);
   assert.ok((await get('')).level>=65,'Earn level 65');
   await start(warrior);await claim(warrior,0);
   assert.equal((await catalogQuest(warrior)).counter,'0');
   const strong=await hunt('armybase:mob:1',600000);
   assert.ok(strong.kills>0);
   assert.equal(Number((await catalogQuest(warrior)).counter),Math.min(1000,strong.kills));
   const beforeSuper=Number((await catalogQuest(warrior)).counter);
   const superMob=await hunt('armybase:mob:2',600000);
   assert.equal(Number((await catalogQuest(warrior)).counter),Math.min(1000,beforeSuper+superMob.kills));
   const collector='nowy-quest-3';
   assert.equal((await catalogQuest(collector)).started,false);
   await start(collector);
   if(await quantity('quest-turtle-stone')<50)assert.equal((await claim(collector,0,409)).error,'quest_requirement_unmet');
   // Finish the warrior challenge before leaving the Red Ribbon base.
   for(let attempt=0;attempt<120&&(!(await catalogQuest(warrior)).counterReady||(await get('')).level<70);attempt++)await hunt('armybase:mob:0',600000);
   assert.ok((await get('')).level>=70,'Earn level 70');
   assert.equal((await catalogQuest(warrior)).counter,'1000');
   const warriorStats=(await get('')).stats;
   await claim(warrior,1);
   const rewardedStats=(await get('')).stats;
   for(const key of ['strength','speed','endurance','intelligence','ki'])assert.equal(Number(rewardedStats[key]),Number(warriorStats[key])+500);
   assert.equal((await claim(warrior,1,409)).error,'quest_step_conflict');
   const warriorItems=['small-dragon-balls','red-ribbon-badge','dragon-radar','quest-turtle-stone'];
   const warriorQuantities=await Promise.all(warriorItems.map(quantity));
   await winStory(warrior,2);await claim(warrior,2);
   for(let i=0;i<warriorItems.length;i++)assert.equal(await quantity(warriorItems[i]),warriorQuantities[i]+20);
   assert.equal((await claim(warrior,3)).progress.completed,true);
   await claim(chapter,6);
   const sector=snapshot.maps.find(m=>m.id==='centralSector'),sectorPos=(await get('/world-position')).position;
   assert.deepEqual({mapId:sectorPos.mapId,x:sectorPos.x,y:sectorPos.y},{mapId:'centralSector',...sector.spawn});
   assert.equal((await catalogQuest(chapter)).stepIndex,7);
   assert.equal((await get('/world-map')).map.geometryApproved,true);
   // Continue beyond level 70 using real combat, movement and rewards.
   await winStory(chapter,7);await claim(chapter,7);await claim(chapter,8);
   assert.equal((await catalogQuest(chapter)).counter,'0');
   assert.equal((await claim(chapter,9,409)).error,'quest_requirement_unmet');
   for(let i=0;i<2;i++)for(const attribute of ['strength','speed','endurance','intelligence','ki'])await train(attribute,6);
   await walkTo(sector,p=>isNearWorldEncounter(sector,{...p,mapId:sector.id},'mob'));
   let sectorKills=0;
   for(let attempt=0;attempt<120&&(!(await catalogQuest(chapter)).counterReady||(await get('')).level<75);attempt++){
    const result=await hunt('centralsector:mob:0',600000);sectorKills+=result.kills;
   }
   assert.ok(sectorKills>=1000,'Earn 1000 real Opryszek kills, got '+sectorKills);
   assert.equal((await catalogQuest(chapter)).counter,'1000');
   assert.ok((await get('')).level>=75,'Earn level 75');
   const statKeys=['strength','speed','endurance','intelligence','ki'];
   const beforeSectorReward=(await get('')).stats;
   await claim(chapter,9);
   const afterSectorReward=(await get('')).stats;
   for(const key of statKeys)assert.equal(Number(afterSectorReward[key]),Number(beforeSectorReward[key])+1000);
   assert.equal((await claim(chapter,9,409)).error,'quest_step_conflict');
   await claim(chapter,10);
   assert.equal((await post('/quests/fight',{questId:chapter,expectedStep:11},409)).error,'quest_wrong_map');
   const banditPortal=sector.portals.find(p=>p.to==='banditLand');assert.ok(banditPortal);
   await walkTo(sector,p=>Math.hypot(p.x-banditPortal.x,p.y-banditPortal.y)<50);
   assert.equal((await post('/world-position/portal',{portalId:banditPortal.portalId??('xy:'+banditPortal.x+':'+banditPortal.y)})).position.mapId,'banditLand');
   await winStory(chapter,11);await claim(chapter,11);
   const beforeStaff=await quantity('quest-old-staff');
   await claim(chapter,12);assert.equal(await quantity('quest-old-staff'),beforeStaff+1);
   assert.equal((await claim(chapter,12,409)).error,'quest_step_conflict');
   assert.equal((await claim(chapter,13)).progress.completed,true);
   const stadium2=snapshot.maps.find(m=>m.id==='nowa-mapa-5'),atStadium=(await get('/world-position')).position;
   assert.deepEqual({mapId:atStadium.mapId,x:atStadium.x,y:atStadium.y},{mapId:stadium2.id,...stadium2.spawn});
   assert.equal((await get('/world-map')).map.geometryApproved,true);
   const tournament='nowy-quest-4';await start(tournament);
   for(const step of [0,1,2,3,4])await claim(tournament,step);
   // Stronger opponents still require legitimate character preparation.
   for(let i=0;i<5;i++)for(const attribute of statKeys)await train(attribute,6);
   for(const step of [5,6,7]){
    assert.equal((await claim(tournament,step,409)).error,'quest_requirement_unmet');
    if(step===7){
     // The first complete journey reached the final but lost to TenShin.
     // Build sufficient attack and survival via ordinary paid-in-time training.
     // Do not change published combat rules, equipment, levels or enemy stats.
     for(const [attribute,target] of [['strength',32000],['endurance',50000],['speed',5000]]){
      for(let attempt=0;attempt<120&&Number((await get('')).stats[attribute])<target;attempt++)await train(attribute,6);
      assert.ok(Number((await get('')).stats[attribute])>=target,'Final preparation: '+attribute);
     }
    }
    await winStory(tournament,step);await claim(tournament,step);
   }
   await claim(tournament,8);await claim(tournament,9);
   assert.equal((await claim(tournament,10)).progress.completed,true);
   await request('/api/v1/auth/logout',{});
   token=(await request('/api/v1/auth/login',credentials)).token;
   const progress=(await get('/quests')).quests;
   assert.equal(progress.find(q=>q.quest_id===chapter).completed,true);
   assert.equal(progress.find(q=>q.quest_id===tournament).completed,true);
   assert.equal((await get('/world-position')).position.mapId,'nowa-mapa-5');
   console.log('journey deaths',deaths);
   // Pomiar: 29. Więcej znaczy, że gra zrobiła się trudniejsza, a trening po śmierci to ukrywa.
   assert.ok(deaths<=35,'Deaths in the journey: '+deaths);

  }finally{Math.random=originalRandom;}
 }finally{if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
});
