import {revisionDefinitions} from '../content/content-cache.mjs';
import {dailyTimeZone} from '../content/daily-rules.mjs';
import {worldMobStats} from '../../dist/domain/world-mob.js';
import {enemyInterval} from '../../dist/domain/world-clock.js';
import {worldEnemyState} from './world-enemy.mjs';
import {loadSpiritBonuses} from '../character/spirit.mjs';
import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';

export const highTowerDungeon={id:'mountainlake:dungeon',mapId:'mountainLake',mode:'dungeon',name:'Wyzwanie Wysokiej Wieży'};
export const manualHighTowerDungeonId='mountainlake:dungeon-manual';
export const dungeonMinimumLevel=50;
const names=['Rycerz wieży','Rycerz elity','Strażnik wieży'];
const waves=Array.from({length:5},(_,floor)=>Array.from({length:4+floor},(_,wave)=>({floor,wave,commander:wave===3+floor}))).flat();

export function dungeonProgress(stage){
 const current=waves[stage];
 if(!current)throw Error('Invalid dungeon stage');
 return {floor:current.floor+1,wave:current.wave+1,waves:4+current.floor,floors:5};
}

export async function hasDungeonCatalog(c,revisionId=null){
 const {rows:[row]}=await c.query(`SELECT count(*)::int AS available FROM content_definitions
 WHERE revision_id=COALESCE($1::uuid,(SELECT id FROM content_revisions WHERE status='published'))
   AND ((kind='loot_table' AND definition_id IN ('world_dungeon','world_hidden','world_dungeon_completion'))
    OR (kind='item' AND definition_id='high-tower-chest'))`,[revisionId]);
 return row.available===4;
}

// Dzienny limit: 1 + rangi „Limit wejść do dungeonu” z Rozwoju Duchowego + dodatkowe wejścia z chipów/planów (dungeonEntries).
export async function dungeonEntryLimit(c,characterId,revisionId=null){
 const revision=revisionId??(await c.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0]?.id;
 const spirit=(await loadSpiritBonuses(c,characterId)).dungeon;
 const gear=revision?Math.trunc(Number(sumEquipment((await loadPlayerSnapshot(c,characterId,revision)).equipment,['dungeonEntries']))||0):0;
 return 1+spirit+Math.max(0,gear);
}

export async function dungeonEntriesRemaining(c,characterId,revisionId=null){
 const limit=await dungeonEntryLimit(c,characterId,revisionId);
 const {rows:[row]}=await c.query('SELECT used FROM character_high_tower_entries WHERE character_id=$1 AND entry_day=(clock_timestamp() AT TIME ZONE $2)::date',[characterId,dailyTimeZone]);
 return {entriesRemaining:Math.max(0,limit-(row?.used??0)),entryLimit:limit};
}

export async function reserveDungeonEntry(c,characterId,revisionId=null){
 const {rows:[character]}=await c.query('SELECT level FROM characters WHERE id=$1',[characterId]);
 if(character.level<dungeonMinimumLevel)throw Error('dungeon_level_required');
 const saved=await c.query(
  'INSERT INTO character_high_tower_entries(character_id,entry_day,used) VALUES($1,(clock_timestamp() AT TIME ZONE $2)::date,1) ON CONFLICT(character_id,entry_day) DO UPDATE SET used=character_high_tower_entries.used+1 WHERE character_high_tower_entries.used<$3 RETURNING used',
  [characterId,dailyTimeZone,await dungeonEntryLimit(c,characterId,revisionId)]
 );
 if(!saved.rowCount)throw Error('dungeon_daily_limit');
}

export async function loadDungeonWaves(c,revisionId,clockRules){
 const mobRules=(await revisionDefinitions(c,revisionId,'combat_rules',['world_mob_stats'])).get('world_mob_stats');
 const definitions=waves.map(({floor,commander},stage)=>Array.from({length:commander?1:3},(_,slot)=>{
  const level=50+floor*5+(commander?8:slot*2);
  const stats=worldMobStats(mobRules,highTowerDungeon.mapId,level);
  const multiplier=commander?1.15:1;
  return {id:'high-tower:'+floor+':'+(commander?'commander':slot),slot,level,name:commander?'Dowódca piętra '+(floor+1):names[slot],
   stats:{...stats,hp:Math.round(stats.hp*(commander?2:1)),attack:stats.attack*multiplier,defense:stats.defense*multiplier},
   dungeonCommander:commander,dungeonFinal:stage===waves.length-1};
 }));
 return {
  enemies:definitions.flat(),
  wave:(stage,at)=>definitions[stage]?.map(e=>({...worldEnemyState(e,at,enemyInterval(e.stats.speed,false,clockRules)),slot:e.slot,dungeonCommander:e.dungeonCommander,dungeonFinal:e.dungeonFinal}))??null
 };
}
