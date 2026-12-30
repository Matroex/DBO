import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {grantItem} from '../src/inventory/repository.mjs';
import {TravelService} from '../src/character/travel.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {loadWorldMoveSpeedPct,loadWorldMapSpeedPct,mapSpeedCapPct,bootsMapPct} from '../src/battle/world-travel-policy.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {readZenEffects,activeZenExpiry,purpleMoveSpeedPct,saveZenExpiry} from '../src/character/zen-effects.mjs';
import {queueEffect,hasEffect,bootsTravelPct} from '../src/character/premium-effects.mjs';
import {characterBonus} from '../dist/domain/equipment-bonuses.js';
import {resetContentCache} from '../src/content/content-cache.mjs';

// [M35] Szybkość ruchu liczy się bez snapshotu walki, a ma wyjść dokładnie tak samo jak z niego.
test('move speed matches the full battle snapshot for every source, and travel stays cheap',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const sql=async(text,params)=>(await pool.query(text,params)).rows;
 const suffix=Date.now().toString(36);
 const account=await new AuthService(pool).register('speed_'+suffix,'test-password');
 const {id:hero}=await new CharacterService(pool).create(account.id,{name:'Speed '+suffix,raceId:'saiyan'});
 const [{id:revision}]=await sql("SELECT id FROM content_revisions WHERE status='published'");
 // Bonusy setów ustawia kreator: tu wpisane wprost do opublikowanej treści, przed pierwszym odczytem.
 const setRules={'pvp-myth-goku-zbroja':{key:'moveSpeedPct',value:7,where:'pvm'},'pvp-myth-goku-pas':{key:'moveSpeedPct',value:3,where:'pvm'}};
 const editContent=async(text,params)=>{
  const c=await pool.connect();
  try{await c.query('BEGIN');await c.query('SET LOCAL session_replication_role=replica');await c.query(text,params);await c.query('COMMIT');}finally{c.release();}
  resetContentCache();
 };
 const [before]=await sql("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='item_sets'",[revision]);
 await editContent("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','item_sets',$2::jsonb) ON CONFLICT(revision_id,kind,definition_id) DO UPDATE SET data=EXCLUDED.data",[revision,JSON.stringify(setRules)]);
 t.after(async()=>{
  if(before)await editContent("UPDATE content_definitions SET data=$2::jsonb WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='item_sets'",[revision,JSON.stringify(before.data)]);
  else await editContent("DELETE FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='item_sets'",[revision]);
  await pool.end();
 });

 // Wzorzec: dawne liczenie z pełnego snapshotu.
 const fromSnapshot=async bootsPct=>{
  const snapshot=await loadPlayerSnapshot(pool,hero,revision);
  return characterBonus([snapshot.stats],snapshot.equipment,['moveSpeedPct'])+(activeZenExpiry(await readZenEffects(pool,hero),'purple',Date.now())?purpleMoveSpeedPct:0)
   +(await hasEffect(pool,hero,'buty-odrzutowe')?bootsPct:0);
 };
 let previous=0;
 const source=async(label,add,changes=true)=>{
  await add?.();
  const expected=await fromSnapshot(bootsTravelPct);
  assert.equal(await loadWorldMoveSpeedPct(pool,hero),expected,label);
  assert.equal(await loadWorldMapSpeedPct(pool,hero),Math.min(mapSpeedCapPct,await fromSnapshot(bootsMapPct)),label+' (mapa)');
  // Źródło naprawdę coś zmienia, więc porównanie nie przechodzi na samych zerach.
  if(add)assert[changes?'notEqual':'equal'](expected,previous,label);
  t.diagnostic(`${label}: ${expected}%`);
  previous=expected;
 };
 const wear=(definition,slot,{quality='common',level=0,attributes={}}={})=>sql('INSERT INTO inventory_items(id,character_id,definition_id,quality_id,upgrade_level,quantity,equipment_slot,attributes) VALUES($1,$2,$3,$4,$5,1,$6,$7::jsonb)',[randomUUID(),hero,definition,quality,level,slot,JSON.stringify(attributes)]);

 await sql('DELETE FROM inventory_items WHERE character_id=$1 AND equipment_slot IS NOT NULL',[hero]);
 await source('bez premii');
 await source('statystyka postaci',()=>sql("INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,'moveSpeedPct',2) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=2",[hero]));
 await source('założone buty: ulepszenie, dziedziczenie z przekuć i wylosowany plan',()=>wear('sayan-250-buty','main:buty',{level:9,attributes:{lineage:[{id:'starter-black-boots',q:0},{id:'sayan-50-buty',q:0}],plans:[['moveSpeedPct',6]]}}));
 await source('zbroja z ujemną szybkością',()=>wear('sayan-50-zbroja','main:zbroja'));
 await source('tytuł',()=>sql("INSERT INTO character_titles(character_id,title_id,active) VALUES($1,'kolekcjoner-gwiazd',true)",[hero]));
 await source('set z zestawu PvP działający w PvM',async()=>{await wear('pvp-myth-goku-zbroja','pvp:zbroja');await wear('pvp-myth-goku-pas','pvp:pas');});
 await source('buty w zestawie PvP nie liczą się poza walką',()=>wear('starter-black-boots','pvp:buty'),false);
 await source('fioletowy zen',()=>saveZenExpiry(pool,hero,'purple',Date.now()+600000));
 await source('buty odrzutowe',()=>queueEffect(pool,hero,'buty-odrzutowe',1));

 // Liczba zapytań jednej transakcji podróży posiadacza chmurki.
 const c=await pool.connect();
 try{await c.query('BEGIN');await grantItem(c,{characterId:hero,revisionId:revision,definitionId:'magiczna-chmurka',qualityId:'common',quantity:1,capacity:100});await c.query('COMMIT');}
 finally{c.release();}
 let queries=0;
 const counted={connect:async()=>{const client=await pool.connect();return {release:()=>client.release(),query:(...a)=>{queries++;return client.query(...a);}};}};
  const {adapters}=await createWorldRuntime(pool,{requireReviewedGeometry:false});
 // Świat z repozytorium nie ma zatwierdzonej geometrii; lot wymaga zatwierdzonej.
 const loadMap=async(c,id)=>{const map=await adapters.loadMap(c,id);return map&&{...map,geometry:{...map.geometry,complete:true}};};
 const travel=new TravelService(counted,{loadMaps:adapters.loadMaps,loadMap});
 const measure=async run=>{queries=0;const value=await run();return [value,queries];};
 // Odwiedzone wszystkie lokacje, żeby było dokąd polecieć.
 for(const {id} of await adapters.loadMaps(pool))await sql('INSERT INTO character_visited_maps(character_id,map_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[hero,id]);
 await travel.read(account.id,hero); // rozgrzewa pamięć treści
 const [view,readQueries]=await measure(()=>travel.read(account.id,hero));
 assert.equal(view.unlocked,true);
 let target,startQueries,started;
 for(const map of view.maps.filter(m=>m.id!==view.current)){
  try{[started,startQueries]=await measure(()=>travel.start(account.id,hero,map.id));target=map;break;}
  catch(e){if(e.message!=='travel_destination_unavailable')throw e;}
 }
 assert.ok(target,'jest dokąd lecieć');
 t.diagnostic(`GET /travel: ${readQueries} zapytań, start lotu: ${startQueries}`);

 // Odpowiedź startu mówi to samo co odczyt tuż po nim.
 const after=await travel.read(account.id,hero);
 const {remainingMs,...flight}=started.travel,{remainingMs:later,...flightAfter}=after.travel;
 assert.deepEqual(flight,{mapId:target.id,name:target.name});
 assert.deepEqual(flight,flightAfter);
 assert.ok(remainingMs>=later&&remainingMs<=target.seconds*1000,`${remainingMs} ${later} ${target.seconds}`);
 assert.deepEqual({...started,travel:null},{...after,travel:null});
 // Start to odczyt plus kilka kontroli i INSERT, a nie dwa pełne widoki (wtedy różnica to ponad 15 zapytań).
 assert.ok(startQueries-readQueries<=8,'start '+startQueries+', odczyt '+readQueries);
});
