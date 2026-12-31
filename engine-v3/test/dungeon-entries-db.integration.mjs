import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {worldMapHandler} from '../src/battle/world-map-http.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {resetContentCache} from '../src/content/content-cache.mjs';
import {sumEquipment} from '../dist/domain/equipment-bonuses.js';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {legacyHighTowerRules} from '../src/content/high-tower-rules.mjs';
import {reserveDungeonEntry,dungeonEntriesRemaining,dungeonEntryLimit} from '../src/battle/high-tower-dungeon.mjs';
test('spirit dungeon bonus raises the daily entry limit',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
  const player=await auth.register('dng_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Dng '+suffix,raceId:'saiyan'});
  await pool.query('UPDATE characters SET level=50 WHERE id=$1',[hero.id]);
  assert.equal(await dungeonEntryLimit(pool,hero.id),1);
  await reserveDungeonEntry(pool,hero.id);
  await assert.rejects(reserveDungeonEntry(pool,hero.id),/dungeon_daily_limit/);
  await pool.query("INSERT INTO character_spirit_progress(character_id,bonuses) VALUES($1,$2::jsonb) ON CONFLICT(character_id) DO UPDATE SET bonuses=EXCLUDED.bonuses",[hero.id,JSON.stringify({dungeon:2})]);
  assert.deepEqual(await dungeonEntriesRemaining(pool,hero.id),{entriesRemaining:2,entryLimit:3});
  await reserveDungeonEntry(pool,hero.id);await reserveDungeonEntry(pool,hero.id);
  await assert.rejects(reserveDungeonEntry(pool,hero.id),/dungeon_daily_limit/);
  assert.deepEqual(await dungeonEntriesRemaining(pool,hero.id),{entriesRemaining:0,entryLimit:3});
 }finally{await pool.end();}
});

test('[52a] zero wejść z kreatora nie wpuszcza ani razu',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
  const player=await auth.register('dn0_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Dn0 '+suffix,raceId:'saiyan'});
  await pool.query('UPDATE characters SET level=50 WHERE id=$1',[hero.id]);
  // Osobna wersja treści, żeby pamięć podręczna opublikowanej nie miała starych zasad.
  const {rows:[{id}]}=await pool.query("INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE status='published' RETURNING id");
  await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=(SELECT id FROM content_revisions WHERE status='published') AND definition_id<>'high_tower'",[id]);
  await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','high_tower',$2)",[id,JSON.stringify({...legacyHighTowerRules(),entries:0})]);
  await assert.rejects(reserveDungeonEntry(pool,hero.id,id),/dungeon_daily_limit/);
  assert.equal((await pool.query('SELECT 1 FROM character_high_tower_entries WHERE character_id=$1',[hero.id])).rowCount,0);
 }finally{await pool.end();}
});

// [T-070] Limit liczy się bez pełnego snapshotu walki, a ma wyjść tak samo jak z niego, dla każdego źródła.
test('dungeon entry limit matches the full battle snapshot for every source, and the map reads the character state once',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const sql=async(text,params)=>(await pool.query(text,params)).rows;
 const suffix=Date.now().toString(36),account=await new AuthService(pool).register('dns_'+suffix,'test-password');
 const {id:hero}=await new CharacterService(pool).create(account.id,{name:'Dns '+suffix,raceId:'saiyan'});
 await sql('UPDATE characters SET level=500 WHERE id=$1',[hero]);
 await sql('DELETE FROM inventory_items WHERE character_id=$1',[hero]);
 const [{id:revision}]=await sql("SELECT id FROM content_revisions WHERE status='published'");
 // Bonusy wpisane wprost do opublikowanej treści, przed pierwszym odczytem; po teście wracają.
 const editContent=async(text,params)=>{
  const c=await pool.connect();
  try{await c.query('BEGIN');await c.query('SET LOCAL session_replication_role=replica');await c.query(text,params);await c.query('COMMIT');}finally{c.release();}
  resetContentCache();
 };
 const restore=[];
 t.after(async()=>{for(const undo of restore.reverse())await undo();await pool.end();});
 const setDefinition=async(kind,id,change)=>{
  const [before]=await sql('SELECT data FROM content_definitions WHERE revision_id=$1 AND kind=$2 AND definition_id=$3',[revision,kind,id]);
  await editContent('INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(revision_id,kind,definition_id) DO UPDATE SET data=EXCLUDED.data',[revision,kind,id,JSON.stringify(change(structuredClone(before?.data)))]);
  restore.push(()=>before?editContent('UPDATE content_definitions SET data=$4::jsonb WHERE revision_id=$1 AND kind=$2 AND definition_id=$3',[revision,kind,id,JSON.stringify(before.data)])
   :editContent('DELETE FROM content_definitions WHERE revision_id=$1 AND kind=$2 AND definition_id=$3',[revision,kind,id]));
 };
 await setDefinition('item','sayan-50-zbroja',d=>({...d,base:{...d.base,dungeonEntries:1}}));
 await setDefinition('item','kolekcjoner-gwiazd',d=>({...d,base:{...d.base,dungeonEntries:1}}));
 await setDefinition('combat_rules','sign_bonuses',d=>({...d,'sayan-250-buty':[{key:'dungeonEntries',base:1,mode:'flat',threshold:0}]}));
 await setDefinition('combat_rules','item_sets',d=>({...d,'pvp-myth-goku-zbroja':{key:'dungeonEntries',value:1,where:'pvm'},'pvp-myth-goku-pas':{key:'dungeonEntries',value:2,where:'pvm'}}));
 await setDefinition('combat_rules','high_tower',d=>({...(d??legacyHighTowerRules()),entries:2}));

 const wear=(definition,slot,attributes={})=>sql("INSERT INTO inventory_items(id,character_id,definition_id,quality_id,upgrade_level,quantity,equipment_slot,attributes) VALUES($1,$2,$3,'common',0,1,$4,$5::jsonb)",[randomUUID(),hero,definition,slot,JSON.stringify(attributes)]);
 // Zapytania całego żądania mapy i odczyty stanu postaci (najdroższa część snapshotu).
 // Pełny snapshot walki poznajemy po części, której odczyt samego sprzętu nie ma.
 let queries=0,stateReads=0,fullReads=0,spiritReads=0;
 const count=text=>{queries++;if(/AS worn,/.test(text))stateReads++;if(/AS skills,/.test(text))fullReads++;if(/character_spirit_progress/.test(text))spiritReads++;};
 const counted={connect:async()=>{const c=await pool.connect();return {query:(text,values)=>{count(text);return c.query(text,values);},release:()=>c.release()};}};
 const map={id:'mountainLake',name:'Górskie Jezioro',sizeX:50,sizeY:30,mobs:{x:320,y:320,label:'Moby'},dungeon:{x:100,y:100,label:'Wieża'}};
 const handler=worldMapHandler({authenticate:async()=>({id:account.id})},counted,async()=>map);
 await sql("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'mountainLake',100,100,now()) ON CONFLICT(character_id) DO UPDATE SET map_id='mountainLake'",[hero]);

 const recording=c=>({query:(text,values)=>{count(text);return c.query(text,values);}});
 // Kontrola licznika: bez niej zmiana tekstu zapytania zostawiłaby asercje fullReads puste.
 await loadPlayerSnapshot(recording(pool),hero,revision);
 assert.equal(fullReads,1,'the full snapshot read is recognised');

 const source=async(label,expected,add)=>{
  await add?.();
  const snapshot=await loadPlayerSnapshot(pool,hero,revision);
  const gear=Math.max(0,Math.trunc(sumEquipment(snapshot.equipment,['dungeonEntries'])));
  assert.equal(2+snapshot.spirit.dungeon+gear,expected,label+' (snapshot)');
  assert.equal(await dungeonEntryLimit(pool,hero),expected,label);
  queries=stateReads=spiritReads=0;
  const response=await handler({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+hero+'/world-map');
  const tower=response.body.map.encounters.filter(e=>e.mode==='dungeon');
  assert.deepEqual(tower.map(e=>[e.entryLimit,e.entriesRemaining]),[[expected,expected],[expected,expected]],label+' (mapa)');
  t.diagnostic(`${label}: limit ${expected}, world-map queries ${queries}, state reads ${stateReads}, spirit reads ${spiritReads}`);
  assert.equal(stateReads,1,label);
  assert.equal(spiritReads,1,label);
 };
 await source('kreator',2);
 await source('rozwój duchowy',4,()=>sql("INSERT INTO character_spirit_progress(character_id,bonuses) VALUES($1,'{\"dungeon\":2}') ON CONFLICT(character_id) DO UPDATE SET bonuses=EXCLUDED.bonuses",[hero]));
 await source('statystyki przedmiotu',5,()=>wear('sayan-50-zbroja','main:zbroja'));
 await source('znak',6,()=>wear('sayan-250-buty','main:buty'));
 await source('plan',7,()=>wear('starter-blue-kimono','main:rekawice',{plans:[['dungeonEntries',1]]}));
 await source('zwój wzmocnienia',8,()=>wear('starter-black-boots','main:pas',{lost:[['dungeonEntries',1,0]]}));
 await source('tytuł',9,()=>sql("INSERT INTO character_titles(character_id,title_id,active) VALUES($1,'kolekcjoner-gwiazd',true)",[hero]));
 await source('set z zestawu PvP',12,async()=>{await wear('pvp-myth-goku-zbroja','pvp:zbroja');await wear('pvp-myth-goku-pas','pvp:pas');});
 await source('plan w zestawie PvP się nie liczy',12,()=>wear('starter-black-boots','pvp:buty',{plans:[['dungeonEntries',1]]}));
 await source('medale i seria nic nie dodają',12,async()=>{
  await sql("INSERT INTO character_medals(character_id,medal_id,tier) VALUES($1,'pogromca-potworow',5)",[hero]);
  await sql("INSERT INTO character_streaks(character_id,days,shields,checked_day) VALUES($1,30,0,(now() AT TIME ZONE 'Europe/Warsaw')::date)",[hero]);
 });

 // Nieudany podgląd nie zabiera limitu ze sprzętu: mapa czyta wtedy ekwipunek sama.
 let broken=false;
 const flaky={connect:async()=>{const c=await pool.connect();return {query:async(text,values)=>{if(!broken&&/AS worn,/.test(text)){broken=true;throw Error('preview_down');}count(text);return c.query(text,values);},release:()=>c.release()};}};
 fullReads=0;
 const fallback=await worldMapHandler({authenticate:async()=>({id:account.id})},flaky,async()=>map)({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+hero+'/world-map');
 assert.ok(broken,'the preview read failed');
 assert.equal(fullReads,0,'the fallback limit reads the gear only');
 assert.deepEqual(fallback.body.map.encounters.filter(e=>e.mode==='dungeon').map(e=>e.entryLimit),[12,12]);

 // Wejście liczy limit świeżo: zdjęty przedmiot od razu go obniża, w tej samej transakcji.
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  stateReads=fullReads=0;
  for(let i=0;i<11;i++)await reserveDungeonEntry(recording(c),hero);
  assert.deepEqual([stateReads,fullReads],[11,0],'every entry reads the gear afresh, never the full snapshot');
  await c.query("DELETE FROM inventory_items WHERE character_id=$1 AND equipment_slot='main:zbroja'",[hero]);
  await assert.rejects(reserveDungeonEntry(c,hero),/dungeon_daily_limit/);
 }finally{await c.query('ROLLBACK');c.release();}
});
