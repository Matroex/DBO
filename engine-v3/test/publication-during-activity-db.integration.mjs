import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {PowerTowerService} from '../src/character/power-tower.mjs';
import {SpiritService,settleSpiritJobs} from '../src/character/spirit-session.mjs';
import {WorldService} from '../src/battle/world-service.mjs';
import {buildWorldStart,buildWorldContext} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';
import {settleStaleWorldBattles} from '../src/battle/world-worker.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {isEndlessEquipment} from '../dist/domain/item-scaling.js';
import {fitsEquipmentSet} from '../src/client/item-categories.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {StudioPublication} from '../src/content/studio-publication.mjs';
import {TrainingService} from '../src/character/training-service.mjs';
import {enrollTournament} from '../src/battle/tournament-enrollment.mjs';
import {changeWallet} from '../src/economy/wallet.mjs';
import {listBagUpgrades,upgradeBagItem} from '../src/inventory/upgrade.mjs';
import {studioPublisher,patchDefinition} from './helpers/publish-during-activity.mjs';

// Walka i sesja trzymają wersję treści ze startu. Po publikacji z wyższym limitem ulepszeń
// przedmiot ulepszony ponad dawny limit liczy się z nowym limitem.
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
test.after(()=>pool.end());
const rows=async(sql,args)=>(await pool.query(sql,args)).rows;

const map={id:'mountainLake',name:'Górskie Jezioro',sizeX:50,sizeY:30,mobs:{x:320,y:320,label:'Moby'},dungeon:{x:100,y:100,label:'Wieża'}};
const world=new WorldService(pool,{buildStart:buildWorldStart,buildContext:buildWorldContext,calculateKill:calculateWorldKill});
const dungeonWorld=new WorldService(pool,{buildStart:(c,request,now)=>buildWorldStart(c,request,now,{enforceAccess:true,loadMap:async()=>map}),buildContext:buildWorldContext,calculateKill:calculateWorldKill});

const publishedRevision=async()=>(await rows("SELECT id FROM content_revisions WHERE status='published'"))[0].id;
const definition=async(kind,id)=>(await rows('SELECT data FROM content_definitions WHERE revision_id=$1 AND kind=$2 AND definition_id=$3',[await publishedRevision(),kind,id]))[0].data;

let publisher;
async function publish(change){
 publisher??=studioPublisher(pool,(await new AuthService(pool).register('pub_'+randomUUID().slice(0,8),'test-password')).id);
 return (await publisher)(change);
}

async function hero({level=50}={}){
 const account=await new AuthService(pool).register('pa_'+randomUUID().slice(0,8),'test-password');
 const {id}=await new CharacterService(pool).create(account.id,{name:'Pa '+randomUUID().slice(0,8),raceId:'saiyan'});
 await pool.query('UPDATE characters SET level=$2 WHERE id=$1',[id,level]);
 await pool.query('UPDATE character_stats SET value=100000 WHERE character_id=$1',[id]);
 await pool.query("INSERT INTO character_quest_progress(character_id,quest_id,revision_id,step_index) SELECT $1,'forest-roshi',id,1 FROM content_revisions WHERE status='published' ON CONFLICT(character_id,quest_id) DO UPDATE SET step_index=1",[id]);
 // Broń z limitem: przedmiotów bez końca ulepszeń limit nie dotyczy.
 const {definition_id:weapon}=(await rows("SELECT definition_id FROM content_definitions WHERE revision_id=$1 AND kind='item' AND data->>'slot'='bron' AND data->>'stackable'='false' AND data->'qualityIds' ? 'common' AND coalesce(data->>'category','pvm')='pvm' AND data->>'requiredRace' IS NULL AND data->'requiredRaces' IS NULL ORDER BY definition_id",[await publishedRevision()])).find(x=>!isEndlessEquipment(x.definition_id));
 await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,equipment_slot) VALUES($1,$2,'common',1,'main:bron')",[id,weapon]);
 return {account:account.id,id};
}

// Publikuje wyższy limit i ulepsza noszoną broń ponad limit wersji, na której trwa aktywność.
async function raiseLimitAndUpgrade(h){
 const old=await publishedRevision(),{maxUpgrade}=await definition('combat_rules','item_scaling');
 await publish(patchDefinition('combat_rules','item_scaling',{maxUpgrade:maxUpgrade+5}));
 await pool.query("UPDATE inventory_items SET upgrade_level=$2 WHERE character_id=$1 AND equipment_slot='main:bron'",[h.id,maxUpgrade+3]);
 return {old,level:maxUpgrade+3};
}

// Cofamy start o minutę, żeby rozliczenie miało co policzyć.
const ageBattle=battleId=>pool.query(`UPDATE active_world_battles SET state=state
 ||jsonb_build_object('started',(state->>'started')::numeric-60000,'processedThrough',(state->>'processedThrough')::numeric-60000) WHERE id=$1`,[battleId]);
const place=(h,mapId)=>pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,$2,100,100,now()) ON CONFLICT(character_id) DO UPDATE SET map_id=excluded.map_id,position_x=100,position_y=100,position_at=now()",[h.id,mapId]);

async function settlesAndStops(service,h,battle){
 await service.settle(h.account,h.id,battle.id);
 assert.equal((await service.stop(h.account,h.id,battle.id)).status,'finished');
}

// Pierwszy w pliku: przywraca z historii na świeżej bazie.
test('a version from history on which fights cannot start is not restored',async()=>{
 const h=await hero(),maps=(await (await createWorldRuntime(pool)).initialSnapshot()).maps,loadMaps=async()=>maps,studio=new StudioPublication(pool);
 // Bez rozpoczętych misji: inaczej przywrócenie blokowałby audyt questów, a nie brak zasad walki.
 await pool.query('DELETE FROM character_quest_progress WHERE character_id=$1',[h.id]);
 // Prawdziwa wersja z migracji, sprzed statystyk mobów (212).
 const [{id:old}]=await rows('SELECT id FROM content_revisions WHERE revision=17');
 const review=await studio.review(old,loadMaps);
 const restore=await studio.activate({revisionId:old,expectedPublishedId:await publishedRevision(),expectedFingerprint:review.fingerprint,actorAccountId:h.account,loadMaps,restore:true}).then(()=>'restored',e=>e.message);
 const battle=await world.start(h.account,h.id,'forest:mob:0');
 await world.stop(h.account,h.id,battle.id);
 assert.equal(restore,'content_runtime_conflict');
 assert.equal(review.ok,false);
 assert.ok(review.runtimeIssues.some(i=>i.reason==='missing_mob_rules'),JSON.stringify(review.runtimeIssues));
});

test('items and signs above the old limit use the new limit in an older revision',async()=>{
 const h=await hero(),signs=await definition('combat_rules','sign_bonuses');
 const {definition_id:signed,data}=(await rows("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=ANY($2::text[]) AND data->>'slot'<>'bron' AND coalesce(data->>'category','pvm')='pvm' ORDER BY definition_id",[await publishedRevision(),Object.keys(signs)])).find(x=>!isEndlessEquipment(x.definition_id));
 await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,equipment_slot) VALUES($1,$2,$3,1,$4)",[h.id,signed,data.qualityIds[0],'main:'+data.slot]);
 const {old,level}=await raiseLimitAndUpgrade(h);
 await pool.query('UPDATE inventory_items SET upgrade_level=$2 WHERE character_id=$1',[h.id,level]);
 const before=await loadPlayerSnapshot(pool,h.id,old),after=await loadPlayerSnapshot(pool,h.id,await publishedRevision());
 assert.equal(before.attack.max,after.attack.max);
 assert.deepEqual(before.equipment,after.equipment);
});

test('a publication raising the limit and changing the growth curve does not mix them in an older revision',async()=>{
 const h=await hero();
 const old=await publishedRevision(),{maxUpgrade,flatGrowth}=await definition('combat_rules','item_scaling');
 const weapon=()=>pool.query("SELECT upgrade_level FROM inventory_items WHERE character_id=$1 AND equipment_slot='main:bron'",[h.id]);
 await pool.query('UPDATE inventory_items SET upgrade_level=$2 WHERE character_id=$1',[h.id,maxUpgrade]);
 const within=await loadPlayerSnapshot(pool,h.id,old);
 await publish(patchDefinition('combat_rules','item_scaling',{maxUpgrade:maxUpgrade+5,flatGrowth:flatGrowth+0.5}));
 // W starym limicie walka dalej liczy się zasadami swojej wersji.
 assert.equal((await weapon()).rows[0].upgrade_level,maxUpgrade);
 assert.deepEqual((await loadPlayerSnapshot(pool,h.id,old)).equipment,within.equipment);
 // Ponad starym limitem: limit i krzywa razem z publikacji.
 await pool.query('UPDATE inventory_items SET upgrade_level=$2 WHERE character_id=$1',[h.id,maxUpgrade+3]);
 const before=await loadPlayerSnapshot(pool,h.id,old),after=await loadPlayerSnapshot(pool,h.id,await publishedRevision());
 assert.deepEqual(before.equipment,after.equipment);
});

test('map battle is settled, stopped and a new one starts',async()=>{
 const h=await hero(),battle=await world.start(h.account,h.id,'forest:mob:0');
 await ageBattle(battle.id);
 await raiseLimitAndUpgrade(h);
 await settlesAndStops(world,h,battle);
 const next=await world.start(h.account,h.id,'forest:mob:0');
 assert.equal((await world.stop(h.account,h.id,next.id)).status,'finished');
});

test('map battle is moved forward by the worker',async()=>{
 const h=await hero(),battle=await world.start(h.account,h.id,'forest:mob:0');
 await ageBattle(battle.id);
 await raiseLimitAndUpgrade(h);
 await pool.query('UPDATE characters SET last_seen_at=now() WHERE id=$1',[h.id]);
 const errors=[];
 await settleStaleWorldBattles(pool,world,{onError:e=>errors.push(e.message)});
 assert.deepEqual(errors,[]);
 await world.stop(h.account,h.id,battle.id);
});

test('dungeon battle is settled and stopped',async()=>{
 const h=await hero();
 await place(h,'mountainLake');
 const battle=await dungeonWorld.start(h.account,h.id,'mountainlake:dungeon');
 await ageBattle(battle.id);
 await raiseLimitAndUpgrade(h);
 await settlesAndStops(dungeonWorld,h,battle);
});

test('power tower climb is settled and stopped',async()=>{
 const h=await hero(),tower=new PowerTowerService(pool);
 const {battle}=await tower.start(h.account,h.id);
 await ageBattle(battle.id);
 await raiseLimitAndUpgrade(h);
 await settlesAndStops(world,h,battle);
 assert.equal((await tower.view(h.account,h.id)).battle?.status??'finished','finished');
});

test('world boss battle ends and frees the boss',async()=>{
 const h=await hero();
 await pool.query("INSERT INTO world_boss_state(boss_id,map_id,path,since) VALUES('buu','forest','[[100,100],[140,100]]',$1) ON CONFLICT(boss_id) DO UPDATE SET map_id=excluded.map_id,path=excluded.path,since=excluded.since,battle_id=NULL,available_at=0",[Date.now()+3600000]);
 await place(h,'forest');
 const battle=await world.start(h.account,h.id,'worldboss:buu');
 await ageBattle(battle.id);
 await raiseLimitAndUpgrade(h);
 await settlesAndStops(world,h,battle);
 const [boss]=await rows("SELECT battle_id FROM world_boss_state WHERE boss_id='buu'");
 assert.equal(boss.battle_id,null);
});

// Przesuwa sesję w przeszłość: tyle czasu minęło od startu.
const elapse=(h,seconds)=>pool.query("UPDATE training_jobs j SET starts_at=t.start,ends_at=t.start+(j.ends_at-j.starts_at) FROM (SELECT clock_timestamp()-make_interval(secs=>$2) AS start) t WHERE j.character_id=$1 AND j.kind='spirit' AND j.status='active'",[h.id,seconds]);
const job=async h=>(await rows("SELECT status,parameters->>'processed' AS processed FROM training_jobs WHERE character_id=$1 AND kind='spirit' ORDER BY starts_at",[h.id]));

test('spirit session is read, cancelled and followed by a new one',async()=>{
 const h=await hero(),spirit=new SpiritService(pool);
 await spirit.start(h.account,h.id,5);
 await raiseLimitAndUpgrade(h);
 await elapse(h,90);
 assert.equal((await spirit.status(h.account,h.id)).session.processed,1);
 await elapse(h,150);
 assert.equal((await spirit.cancel(h.account,h.id)).status,'cancelled');
 await spirit.start(h.account,h.id,5);
 await spirit.cancel(h.account,h.id);
});

test('a finished spirit session does not block the next start',async()=>{
 const h=await hero(),spirit=new SpiritService(pool);
 await spirit.start(h.account,h.id,5);
 await raiseLimitAndUpgrade(h);
 await elapse(h,600);
 await spirit.start(h.account,h.id,5);
 assert.deepEqual((await job(h)).map(j=>j.status).sort(),['active','completed']);
});

test('spirit sessions are settled for a whole group',async()=>{
 const h=await hero();
 await new SpiritService(pool).start(h.account,h.id,5);
 await raiseLimitAndUpgrade(h);
 await elapse(h,600);
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await settleSpiritJobs(c,[h.id]);
  await c.query('COMMIT');
 }finally{c.release();}
 assert.deepEqual(await job(h),[{status:'completed',processed:'5'}]);
});

test('release review of an older version agrees with restore about a pending reward for a carried item',async()=>{
 const h=await hero(),old=await publishedRevision(),item='nowsza-zbroja';
 const first=await publish((c,draft)=>c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT revision_id,kind,$2,data||$3::jsonb FROM content_definitions WHERE revision_id=$1 AND kind='item' AND data->>'slot'='bron' AND data->>'stackable'='false' AND data->'qualityIds' ? 'common' ORDER BY definition_id LIMIT 1",[draft,item,JSON.stringify({id:item,name:'Nowsza Zbroja'})]));
 await publish(patchDefinition('item',item,{slot:'zbroja'}));
 // Wykucie rozpoczęte przed drugą publikacją i zapisane po niej zostawia nagrodę z dawnym slotem.
 await pool.query("INSERT INTO craft_attempts(character_id,operation_id,revision_id,recipe_id,status,result) VALUES($1,$2,$3,'test','pending',$4::jsonb)",[h.id,randomUUID(),first,JSON.stringify({definitionId:item})]);
 try{
  const maps=(await (await createWorldRuntime(pool)).initialSnapshot()).maps,loadMaps=async()=>maps,studio=new StudioPublication(pool);
  const review=await studio.review(old,loadMaps);
  await assert.rejects(studio.activate({revisionId:old,expectedPublishedId:await publishedRevision(),expectedFingerprint:review.fingerprint,actorAccountId:h.account,loadMaps,restore:true}),/content_runtime_conflict/);
  assert.equal(review.ok,false);
  assert.ok(review.runtimeIssues.some(i=>i.definition_id===item&&i.reason==='missing_pending_reward'),JSON.stringify(review.runtimeIssues));
 }finally{await pool.query('DELETE FROM craft_attempts WHERE character_id=$1',[h.id]);}
});

test('training starts after a finished spirit session',async()=>{
 const h=await hero();
 await new SpiritService(pool).start(h.account,h.id,5);
 await raiseLimitAndUpgrade(h);
 await elapse(h,600);
 await new TrainingService(pool).start(h.account,h.id,'strength',1);
 assert.deepEqual((await job(h)).map(j=>j.status),['completed']);
});

test('tournament enrollment settles a spirit session of an older revision',async()=>{
 // Zegar ustawiony na otwarte zapisy; dzień, którego nie używa inny test.
 const clock=async()=>({day:'2000-01-01',phase:'open'});
 const enroll=async h=>{
  const c=await pool.connect();
  try{await c.query('BEGIN');await changeWallet(c,{characterId:h.id,currencyId:'gold',delta:100000n,operationId:randomUUID(),reason:'test'});await c.query('COMMIT');}finally{c.release();}
  return enrollTournament(pool,h.account,h.id,'21-50',{clock});
 };
 const first=await enroll(await hero()),h=await hero();
 await new SpiritService(pool).start(h.account,h.id,5);
 await raiseLimitAndUpgrade(h);
 await elapse(h,600);
 assert.equal((await enroll(h)).tournamentId,first.tournamentId);
 assert.deepEqual((await job(h)).map(j=>j.status),['completed']);
});

test('a sign bonus on an endless item counts above the upgrade limit, also at the smith',async()=>{
 const h=await hero(),{maxUpgrade,flatGrowth}=await definition('combat_rules','item_scaling');
 const owner={accountId:h.account,characterId:h.id};
 const {definition_id:item,data}=(await rows("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND data->>'slot'<>'bron' AND data->>'stackable'='false' AND coalesce(data->>'category','pvm')='pvm' ORDER BY definition_id",[await publishedRevision()])).find(x=>isEndlessEquipment(x.definition_id));
 // Bez umiejętności Kowalstwo kowal nie ulepsza.
 await pool.query("INSERT INTO character_skills(character_id,skill_id,level) VALUES($1,'kowalstwo',1)",[h.id]);
 // Do ulepszenia druga sztuka noszonej broni, na poziomie, na którym szansa nie jest jeszcze pełna.
 const {rows:[bag]}=await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,upgrade_level,bag_slot) SELECT character_id,definition_id,quality_id,1,7,0 FROM inventory_items WHERE character_id=$1 RETURNING id",[h.id]);
 const entry=async()=>(await listBagUpgrades(pool,owner)).items.find(i=>i.id===bag.id);
 const signs=await definition('combat_rules','sign_bonuses');
 // Próg ponad limitem: bonus przycięty do limitu nie istniałby wcale.
 await publish(patchDefinition('combat_rules','sign_bonuses',{[item]:[{key:'upgradeChancePct',base:10,mode:'flat',threshold:maxUpgrade+2}]}));
 try{
  const without=(await entry()).quote.chance;
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,upgrade_level,equipment_slot) VALUES($1,$2,$3,1,$4,$5)",[h.id,item,data.qualityIds[0],maxUpgrade+3,'main:'+data.slot]);
  const snapshot=await loadPlayerSnapshot(pool,h.id,await publishedRevision());
  const bonus=Math.ceil(10*flatGrowth)+(data.base?.upgradeChancePct??0);
  assert.ok(snapshot.equipment.some(i=>i.upgradeChancePct===bonus),JSON.stringify(snapshot.equipment));
  const listed=await entry();
  // Kowal dodaje do swojej szansy całe 20% z noszonego przedmiotu.
  assert.deepEqual([without,listed.quote.chance],[51,71]);
  const c=await pool.connect();
  try{await c.query('BEGIN');await changeWallet(c,{characterId:h.id,currencyId:listed.quote.currency??'gold',delta:BigInt(listed.quote.gold),operationId:randomUUID(),reason:'test'});await c.query('COMMIT');}finally{c.release();}
  for(const [n,material] of listed.quote.materials.entries())await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,$2,'common',$3,$4)",[h.id,material.id,material.count,n+1]);
  const result=await upgradeBagItem(pool,{...owner,itemId:bag.id,operationId:randomUUID(),expectedQuote:listed.quoteKey});
  assert.equal(result.quote.chance,listed.quote.chance);
 }finally{await publish(patchDefinition('combat_rules','sign_bonuses',signs));}
});

test('a tournament entrant keeps the sign bonus of an item above the upgrade limit',async()=>{
 // Osobny dzień: turniej bierze wersję opublikowaną przy pierwszych zapisach, już ze znakiem.
 const clock=async()=>({day:'2000-01-02',phase:'open'});
 const h=await hero(),{maxUpgrade}=await definition('combat_rules','item_scaling');
 // Turniej liczy zestaw PvP, więc przedmiot bez końca ulepszeń musi do niego pasować.
 const {definition_id:item,data}=(await rows("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND data->>'slot' NOT IN ('energia') AND data->>'stackable'='false' ORDER BY definition_id",[await publishedRevision()])).find(x=>isEndlessEquipment(x.definition_id)&&fitsEquipmentSet(x.definition_id,x.data,'pvp'));
 const signs=await definition('combat_rules','sign_bonuses');
 await publish(patchDefinition('combat_rules','sign_bonuses',{[item]:[{key:'upgradeChancePct',base:10,mode:'flat',threshold:maxUpgrade+2}]}));
 try{
  await pool.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,upgrade_level,equipment_slot) VALUES($1,$2,$3,1,$4,$5)',[h.id,item,data.qualityIds[0],maxUpgrade+3,'pvp:'+data.slot]);
  const c=await pool.connect();
  try{await c.query('BEGIN');await changeWallet(c,{characterId:h.id,currencyId:'gold',delta:100000n,operationId:randomUUID(),reason:'test'});await c.query('COMMIT');}finally{c.release();}
  await enrollTournament(pool,h.account,h.id,'21-50',{clock});
  const [{participant}]=await rows('SELECT participant FROM tournament_entrants WHERE character_id=$1',[h.id]);
  // Znak: 10 na progu, o poziom wyżej 20 (krzywa wzrostu ×2).
  assert.deepEqual(participant.snapshot.equipment.map(i=>i.upgradeChancePct),[20]);
 }finally{await publish(patchDefinition('combat_rules','sign_bonuses',signs));}
});
