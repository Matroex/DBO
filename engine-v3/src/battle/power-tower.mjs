// Wieża Mocy (task [38]): wspinaczka to walka światowa w trybie 'tower' z falami bez końca.
// Dzięki temu blokada innych działań, liczenie po wylogowaniu, fasolki i odbiór łupu są wspólne z walką z mobami.
// Jedna wspinaczka trwa do porażki, najwyżej maxHours z zasad wieży (zamiast limitu world_clock); to też ogranicza zaległości po nieobecności.
import {revisionContent} from '../content/content-cache.mjs';
import {readZenEffects,activeZenExpiry} from '../character/zen-effects.mjs';
import {loadWorldSettings} from './world-settings.mjs';
import {refreshWorldPlayer} from './world-player.mjs';
import {worldEnemyState,loadWorldEnemy} from './world-enemy.mjs';
import {loadPowerTowerRules,groupsOnFloor,towerStats,techniqueSchedule,towerStatKeys} from '../content/power-tower-rules.mjs';
import {enemyStatFactors} from './world-hit-input.mjs';
import {WORLD_CLOCK,enemyInterval,legacyWorldClockRules,validateWorldClockRules} from '../../dist/domain/world-clock.js';
import {attackRules,shotFactors,intelligenceReduction} from '../../dist/domain/techniques.js';
import {techniqueLevels} from '../client/technique-levels.mjs';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';

export const powerTowerEncounterId='power-tower:climb';

// Fala przeciwników: grupy mobów 0..groups-1, a po nich boss piętra.
// kiTree: węzeł 11 Szybkości spowalnia też tempo ataków przeciwników.
export function towerWave(rules,{floor,group,groups},at,clockRules,equipment,kiTree){
 const boss=group>=groups,weaken=enemyStatFactors(equipment);
 return Array.from({length:boss?1:rules.mobsPerGroup},(_,slot)=>{
  const stats=towerStats(rules,floor,group,boss);
  const e={id:'tower:'+floor+':'+group+':'+slot,name:boss?'Strażnik Piętra':'Strażnik Wieży Mocy',level:floor,stats};
  const state={...worldEnemyState(e,at,0),slot,stats,floor,towerBoss:boss};
  // Osłabienie przeciwników ze sprzętu, także w tempie ataków.
  state.speed*=weaken.speed*(1-Math.min(100,kiTree?.spdTempo?.value??0)/100);state.intelligence*=weaken.intelligence;
  state.nextAttack=at+enemyInterval(state.speed,boss,clockRules);
  if(boss){
   if(rules.bossHealPct>0)Object.assign(state,{healAmount:Math.round(stats.hp*rules.bossHealPct/100),healEveryMs:rules.bossHealSeconds*1000,nextHealAt:at+rules.bossHealSeconds*1000});
   const schedule=techniqueSchedule(rules,floor);
   if(schedule)Object.assign(state,{casts:schedule.attacks,castIndex:0,castEveryMs:schedule.everySeconds*1000,nextCastAt:at+schedule.everySeconds*1000});
  }
  return state;
 });
}
// Technika bossa: (atak + KI bossa × współczynnik techniki) × moc z kreatora; Działo KI strzela serią jak u gracza.
export function towerCast(techniques,hero,enemy,cast,input,equipment,definition){
 const factor=attackRules(techniques,cast.id,definition?.kiAttackFactor).kiAttackFactor;
 // [41a] Wchłonięcie: postać zabrała bossowi siłę, KI i inteligencję.
 const gain=hero.absorbed,loss=enemy.fx?.absorbed;
 // [T-013] enemyKiFactor: węzeł 11 Szybkości osłabia też KI i inteligencję bossa.
 const tempo=input.enemyKiFactor??1;
 const attack=(Math.max(0,input.attack-(loss?.attack??0))+Math.max(0,enemy.stats.ki*enemyStatFactors(equipment).ki*tempo-(loss?.ki??0))*factor)*cast.powerPct/100;
 return {
  input:{...input,attack,technique:true,intelligenceReduction:intelligenceReduction(techniques,(hero.techniqueIntelligence??0)+(gain?.intelligence??0),Math.max(0,enemy.intelligence*tempo-(loss?.intelligence??0))),techniqueReductionPct:sumEquipment(equipment,['techniqueReductionPct'])},
  shots:shotFactors(definition&&techniqueLevels(definition)[cast.level-1].shots)
 };
}
export async function buildTowerStart(c,{characterId},now=Date.now()){
 const revisionId=(await c.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0]?.id;
 if(!revisionId)throw Error('No published content');
 const rules=await loadPowerTowerRules(c,revisionId);
 const clockRow=(await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='world_clock'",[revisionId])).rows[0];
 const clockRules={...validateWorldClockRules(clockRow?.data??legacyWorldClockRules),maxDurationMs:rules.maxHours*3600000};
 await c.query('INSERT INTO character_power_tower(character_id) VALUES($1) ON CONFLICT DO NOTHING',[characterId]);
 const {rows:[tower]}=await c.query('SELECT floor FROM character_power_tower WHERE character_id=$1',[characterId]);
 const floor=tower.floor+1;
 const settings=await loadWorldSettings(c,characterId);
 const state={started:now,processedThrough:now,status:'running',mode:'tower',guardian:false,clockRules,generation:0,kills:0,dungeonStage:0,
  tower:{floor,group:0,groups:groupsOnFloor(rules,floor)},
  hero:{hp:0,ki:0,nextWaveAt:now,waveEnabled:settings.waveEnabled,techniqueId:settings.techniqueId??'fala_uderzeniowa',nextGreenAt:now,greenUntil:activeZenExpiry(await readZenEffects(c,characterId),'green',now)},
  enemies:[],nextRegen:now+clockRules.regenMs,nextZenUse:now+clockRules.beanCheckMs,nextBossRegen:null,settings};
 const {snapshot}=await refreshWorldPlayer(c,state,{character_id:characterId,revision_id:revisionId});
 state.hero.hp=state.hero.maxHp;state.hero.ki=state.hero.maxKi;
 state.enemies=towerWave(rules,state.tower,now,clockRules,snapshot.equipment,snapshot.kiTree);
 state.nextHeroAttack=now+WORLD_CLOCK.firstHeroAttackMs;
 return {revisionId,state};
}
// Następna grupa albo boss; po bossie kolejne piętro. Bez końca.
export function nextTowerWave(rules,state,at,equipment,kiTree){
 const t=state.tower;
 if(t.group<t.groups)t.group++;
 else{t.floor++;t.group=0;t.groups=groupsOnFloor(rules,t.floor);}
 return towerWave(rules,t,at,state.clockRules,equipment,kiTree);
}

// Drop: listy z kreatora dla przedziału pięter; bez nich to, co daje mob (boss) o najbliższym poziomie.
export async function towerCatalog(c,revisionId){
 const {enemies,tables}=await revisionContent(c,revisionId,'tower-catalog',async()=>({
  enemies:(await c.query("SELECT definition_id,data->>'mode' AS mode,data->'level' AS level FROM content_definitions WHERE revision_id=$1 AND kind='enemy' AND data->>'mode' IN ('mob','boss') AND data->>'mapId'<>'kwatera' ORDER BY definition_id",[revisionId])).rows,
  tables:(await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='loot_table' AND definition_id LIKE 'world\\_%'",[revisionId])).rows
 }));
 return {rules:await loadPowerTowerRules(c,revisionId),enemies,loaded:new Map(),tables:Object.fromEntries(tables.map(d=>[d.definition_id.slice(6),d.data]))};
}
export async function similarEnemy(c,revisionId,catalog,mode,level){
 let best=null;
 for(const e of catalog.enemies)if(e.mode===mode&&(!best||Math.abs(e.level-level)<Math.abs(best.level-level)))best=e;
 if(!best)return null;
 if(!catalog.loaded.has(best.definition_id))catalog.loaded.set(best.definition_id,await loadWorldEnemy(c,revisionId,best.definition_id,level));
 return catalog.loaded.get(best.definition_id);
}
// Zaliczone piętro: zapis postępu i Zenkai w tej samej transakcji co rozliczenie walki.
export async function completeTowerFloor(c,{characterId,floor,level,perLevel,random}){
 const stat=towerStatKeys[Math.min(4,Math.floor(random()*5))],gain=Math.round(perLevel*level);
 const saved=await c.query(`UPDATE character_power_tower SET floor=$2,best_floor=GREATEST(best_floor,$2),zenkai_${stat}=zenkai_${stat}+$3 WHERE character_id=$1 AND floor=$2-1`,[characterId,floor,gain]);
 if(saved.rowCount!==1)throw Error('Invalid tower floor');
}
