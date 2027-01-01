import {dailyTimeZone} from '../content/daily-rules.mjs';
import {loadEnemyStatRules,enemyStats,minHitPct} from './enemy-stats.mjs';
import {enemyInterval} from '../../dist/domain/world-clock.js';
import {worldEnemyState} from './world-enemy.mjs';
import {enemyStatFactors} from './world-hit-input.mjs';
import {loadSpiritBonuses} from '../character/spirit.mjs';
import {loadGearSources} from './player-snapshot.mjs';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';
import {loadHighTowerRules,legacyHighTowerRules} from '../content/high-tower-rules.mjs';

export const highTowerDungeon={id:'mountainlake:dungeon',mapId:'mountainLake',mode:'dungeon',name:'Wyzwanie Wysokiej Wieży'};
export const manualHighTowerDungeonId='mountainlake:dungeon-manual';
const names=['Rycerz wieży','Rycerz elity','Strażnik wieży'];
// Piętro ma waves + piętro × wavesPerFloor fal; ostatnia fala to dowódca.
export const floorWaves=(rules,floor)=>rules.waves+floor*rules.wavesPerFloor;
const stages=rules=>Array.from({length:rules.floors},(_,floor)=>Array.from({length:floorWaves(rules,floor)},(_,wave)=>({floor,wave,commander:wave===floorWaves(rules,floor)-1}))).flat();

export function dungeonProgress(stage,shape=legacyHighTowerRules()){
 const current=stages(shape)[stage];
 if(!current)throw Error('Invalid dungeon stage');
 return {floor:current.floor+1,wave:current.wave+1,waves:floorWaves(shape,current.floor),floors:shape.floors};
}

export async function hasDungeonCatalog(c,revisionId=null){
 const {rows:[row]}=await c.query(`SELECT count(*)::int AS available FROM content_definitions
 WHERE revision_id=COALESCE($1::uuid,(SELECT id FROM content_revisions WHERE status='published'))
   AND ((kind='loot_table' AND definition_id IN ('world_dungeon','world_hidden','world_dungeon_completion'))
    OR (kind='item' AND definition_id='high-tower-chest'))`,[revisionId]);
 return row.available===4;
}

// Dzienny limit: liczba z kreatora (domyślnie 1) + rangi „Limit wejść do dungeonu” z Rozwoju Duchowego + dodatkowe wejścia z chipów/planów (dungeonEntries).
// `known`: spirit i sprzęt z migawki PvM już odczytanej w tej samej transakcji i rewizji (podgląd mapy).
// Zajęcie wejścia go nie podaje, więc zawsze czyta stan od nowa.
export async function dungeonEntryLimit(c,characterId,revisionId=null,known=/** @type {{spirit:{dungeon:number},equipment:any[]}|undefined} */(undefined)){
 const revision=revisionId??(await c.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0]?.id;
 const spirit=(known?.spirit??await loadSpiritBonuses(c,characterId)).dungeon;
 const equipment=known?.equipment??(revision?(await loadGearSources(c,characterId,revision)).equipment:[]);
 const gear=Math.trunc(Number(sumEquipment(equipment,['dungeonEntries']))||0);
 return (await loadHighTowerRules(c,revision)).entries+spirit+Math.max(0,gear);
}

export async function dungeonEntriesRemaining(c,characterId,revisionId=null,known=/** @type {Parameters<typeof dungeonEntryLimit>[3]} */(undefined)){
 const limit=await dungeonEntryLimit(c,characterId,revisionId,known);
 const {rows:[row]}=await c.query('SELECT used FROM character_high_tower_entries WHERE character_id=$1 AND entry_day=(clock_timestamp() AT TIME ZONE $2)::date',[characterId,dailyTimeZone]);
 return {entriesRemaining:Math.max(0,limit-(row?.used??0)),entryLimit:limit};
}

export async function reserveDungeonEntry(c,characterId,revisionId=null){
 const {rows:[character]}=await c.query('SELECT level FROM characters WHERE id=$1',[characterId]);
 if(character.level<(await loadHighTowerRules(c,revisionId)).requiredLevel)throw Error('dungeon_level_required');
 const limit=await dungeonEntryLimit(c,characterId,revisionId);
 // Pierwsze wejście dnia to INSERT bez warunku, więc limit 0 trzeba odrzucić wcześniej.
 if(limit<1)throw Error('dungeon_daily_limit');
 const saved=await c.query(
  'INSERT INTO character_high_tower_entries(character_id,entry_day,used) VALUES($1,(clock_timestamp() AT TIME ZONE $2)::date,1) ON CONFLICT(character_id,entry_day) DO UPDATE SET used=character_high_tower_entries.used+1 WHERE character_high_tower_entries.used<$3 RETURNING used',
  [characterId,dailyTimeZone,limit]
 );
 if(!saved.rowCount)throw Error('dungeon_daily_limit');
}

// Osłabienie przeciwników ze sprzętu dotyczy też tempa ich ataków, również w kolejnych falach dungeonu.
// kiTree: węzeł 11 Szybkości spowalnia też tempo ataków przeciwników.
export function weakenEnemies(enemies,equipment,boss,clockRules,at,kiTree){
 const gear=enemyStatFactors(equipment),tempo=1-Math.min(100,kiTree?.spdTempo?.value??0)/100;
 const speed=gear.speed*tempo,intelligence=gear.intelligence;
 if(speed<1||intelligence<1)for(const x of enemies){x.speed*=speed;x.intelligence*=intelligence;x.nextAttack=at+enemyInterval(x.speed,boss,clockRules);}
 return enemies;
}
// base: poziom, od którego liczą się strażnicy (automat: stała 50, tryb ręczny: poziom postaci).
// legacy: tryb ręczny zostaje przy wzorze sprzed [55] (bez wzorcowej postaci i bez minimum trafienia).
export async function loadDungeonWaves(c,revisionId,clockRules,{base=50,legacy=false}={}){
 const rules=await loadHighTowerRules(c,revisionId);
 const loaded=await loadEnemyStatRules(c,revisionId),statRules=legacy?{...loaded,mob:null}:loaded;
 const all=stages(rules);
 const definitions=all.map(({floor,commander},stage)=>Array.from({length:commander?1:3},(_,slot)=>{
  const level=base+floor*5+(commander?8:slot*2);
  const stats=enemyStats(statRules,'mob',level,{},highTowerDungeon.mapId);
  const multiplier=commander?1.15:1;
  return {id:'high-tower:'+floor+':'+(commander?'commander':slot),slot,level,name:commander?'Dowódca piętra '+(floor+1):names[slot],
   stats:{...stats,hp:Math.round(stats.hp*(commander?2:1)),attack:stats.attack*multiplier,defense:stats.defense*multiplier},
   dungeonCommander:commander,dungeonFinal:stage===all.length-1,minHitPct:minHitPct(statRules,'mob')};
 }));
 const enemy=(e,at)=>({...worldEnemyState(e,at,enemyInterval(e.stats.speed,false,clockRules)),slot:e.slot,dungeonCommander:e.dungeonCommander,dungeonFinal:e.dungeonFinal});
 return {
  rules,enemies:definitions.flat(),
  wave:(stage,at)=>definitions[stage]?.map(e=>enemy(e,at))??null,
  // Tryb ręczny: piętro to jeden szereg strażników (po jednym na falę) zakończony dowódcą.
  floor:(floor,at)=>{const list=definitions.filter((_,stage)=>all[stage].floor===floor);return list.length?list.map((wave,i)=>{const e=wave[i%wave.length];return {...enemy(e,at),stats:e.stats};}):null;}
 };
}
