// Snapshot postaci ma być taki sam jak przed przeniesieniem odczytów do jednego zapytania.
// Wzorzec (player-snapshot-parity.golden.json) zapisał kod sprzed zmiany; po świadomej zmianie zasad lub treści
// gry wygeneruj go od nowa: UPDATE_GOLDEN=1 node --test test/player-snapshot-parity-db.integration.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import pg from 'pg';
const {loadPlayerSnapshot}=await import(process.env.SNAPSHOT_SOURCE??'../src/battle/player-snapshot.mjs');
const golden=new URL('./player-snapshot-parity.golden.json',import.meta.url);
test('PvM and PvP snapshots match the values from the old separate reads',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const q=(text,values)=>pool.query(text,values);
 try{
  const revision=(await q("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const content=async(sql,values=[])=>(await q("SELECT definition_id AS id,data FROM content_definitions WHERE revision_id=$1 AND "+sql,[revision,...values])).rows;
  const account=(await q('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['parity_'+randomUUID(),'test'])).rows[0].id;
  const character=async slot=>(await q("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',$3,120) RETURNING id",[account,'Parity '+randomUUID().slice(0,8),slot])).rows[0].id;
  // Pusta postać: bez statystyk, gildii, ekwipunku i medali.
  const empty=await character(0),rich=await character(1);
  for(const stat of ['strength','speed','endurance','intelligence','ki'])await q('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,1000)',[rich,stat]);
  await q("INSERT INTO character_quest_bonuses(character_id,bonus_id,value) VALUES($1,'questDefenseBonus',11),($1,'questMaxHp',40),($1,'questAttackSpeedPct',3)",[rich]);
  await q('INSERT INTO character_power_tower(character_id,zenkai_strength,zenkai_ki) VALUES($1,7,9)',[rich]);
  await q("INSERT INTO character_skills(character_id,skill_id,level) VALUES($1,'medytacja',6),($1,'postawa',4)",[rich]);
  await q('INSERT INTO character_spirit_progress(character_id,bonuses) VALUES($1,$2)',[rich,JSON.stringify({stats:4,attack:3})]);
  const guild=(await q('INSERT INTO guilds(name,level,buildings) VALUES($1,40,$2) RETURNING id',['Par'+randomUUID().slice(0,8),JSON.stringify({arena:5,pantry:3,beds:2})])).rows[0].id;
  await q('INSERT INTO guild_members(character_id,guild_id) VALUES($1,$2)',[rich,guild]);
  await q("INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,'quarters',2)",[guild]);
  await q("INSERT INTO guild_hq_buffs(guild_id,day,active) VALUES($1,(now() AT TIME ZONE 'Europe/Warsaw')::date,3)",[guild]);
  const items=await content("kind='item' ORDER BY definition_id");
  const by=new Map(items.map(i=>[i.id,i.data]));
  const pick=(slot,filter=()=>true)=>{const item=items.find(i=>i.data.slot===slot&&!i.id.startsWith('pvp-')&&Object.keys(i.data.base??{}).length&&Array.isArray(i.data.qualityIds)&&filter(i));assert.ok(item,'item for '+slot);return item;};
  const wear=(definitionId,slot,attributes={},upgrade=5)=>q('INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,upgrade_level,equipment_slot,attributes) VALUES($1,$2,$3,1,$4,$5,$6::jsonb)',[rich,definitionId,by.get(definitionId).qualityIds.at(-1),upgrade,slot,JSON.stringify(attributes)]);
  const weapon=pick('bron'),armor=pick('zbroja'),source=items.find(i=>i.data.slot==='zbroja'&&i.id!==armor.id&&!i.id.startsWith('pvp-'));
  await wear(weapon.id,'main:bron',{marks:[{type:'zolw',level:1},{broken:true}],reinforced:true});
  await wear(armor.id,'main:zbroja',{lineage:[{id:source.id,q:2}]});
  await wear(pick('buty').id,'main:buty',{plans:[['hpPct',5,0]]});
  const orb=items.find(i=>i.id==='energia-ki-czerwona');
  await wear(orb.id,'main:energia');
  for(const slot of ['zbroja','rekawice','pas'])await wear('pvp-myth-beerus-'+slot,'pvp:'+slot,{plans:[['upgradeChancePct',2,0],['hpRegenPct',4,0]]});
  const title=items.find(i=>i.data.slot==='tytul');
  assert.ok(title);
  await q('INSERT INTO character_titles(character_id,title_id,active) VALUES($1,$2,true)',[rich,title.id]);
  const [medals]=await content("kind='combat_rules' AND definition_id='medals'");
  for(const medal of (medals?.data.medals??[]).slice(0,3))await q('INSERT INTO character_medals(character_id,medal_id,tier) VALUES($1,$2,1)',[rich,medal.id]);
  await q("INSERT INTO character_streaks(character_id,checked_day,days,shields) VALUES($1,(now() AT TIME ZONE 'Europe/Warsaw')::date-1,20,0)",[rich]);
  const transformation=(await content("kind='technique' AND data->>'kind'='transformation' ORDER BY definition_id"))[0];
  await q('INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,$2,2),($1,$3,1)',[rich,transformation.id,'fala_uderzeniowa']);
  await q("INSERT INTO character_transformation_state(character_id,technique_id,active_until) VALUES($1,$2,now()+interval '1 hour')",[rich,transformation.id]);
  const snapshot=async(id,options)=>{
   const x=JSON.parse(JSON.stringify(await loadPlayerSnapshot(pool,id,revision,options)));
   x.character.id='id';if(x.transformation)x.transformation.activeUntil='time';
   return x;
  };
  const actual={
   emptyPvm:await snapshot(empty),emptyPvp:await snapshot(empty,{mode:'pvp'}),
   richPvm:await snapshot(rich),richPvp:await snapshot(rich,{mode:'pvp'}),richSquad:await snapshot(rich,{mode:'pvp',squad:true})
  };
  await assert.rejects(loadPlayerSnapshot(pool,randomUUID(),revision),/Character missing/);
  if(process.env.UPDATE_GOLDEN)writeFileSync(golden,JSON.stringify({title:title.id,...actual},null,1)+'\n');
  else{const {title:_,...expected}=JSON.parse(readFileSync(golden,'utf8'));assert.deepStrictEqual(actual,expected);}
 }finally{await pool.end();}
});
