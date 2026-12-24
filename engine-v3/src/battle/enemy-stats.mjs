// [55] Wzorcowa postać (statystyki startowe + trening na każdy poziom, bez sprzętu i przemian) i statystyki przeciwników mapy.
import {revisionContent} from '../content/content-cache.mjs';
import {trainingReward,baseTrainingHours,legacyTrainingRules,trainingAttributes} from '../character/training.mjs';
import {validateAttributeRules,pvmAttackRange,defense} from '../../dist/domain/attributes.js';
import {validateCombatRules} from '../../dist/domain/combat.js';
import {validateWorldMobRules,worldMobStats,worldBossStats,legacyMobStats} from '../../dist/domain/world-mob.js';

// Sumy nagród treningów od 1. poziomu; liczone raz i dokładane w górę (poziom 1 000 000 to ułamek sekundy).
const sums=new Map();
function trained(training,attribute,level){
 const key=attribute+JSON.stringify(training);
 let list=sums.get(key);
 if(!list)sums.set(key,list=[0]);
 for(let l=list.length;l<=level;l++)list.push(list[l-1]+trainingReward(attribute,baseTrainingHours,l,{},training));
 return list[level];
}
export function referenceStats({starter,training,attributes,mob},level){
 // Ciało (siła, szybkość, wytrzymałość) i duch (inteligencja, KI) mogą mieć inną bazę treningu.
 const body=trained(training,'strength',level),soul=trained(training,'intelligence',level);
 const stats=Object.fromEntries(trainingAttributes.map((k,i)=>[k,(starter[k]??0)+mob.trainingsPerLevel*(i<3?body:soul)/trainingAttributes.length]));
 return {...stats,attack:pvmAttackRange(attributes,stats.strength,0,0,0,0,0,0,[]).min,defense:defense(attributes,stats.endurance,0,0,0,0,0)};
}
export function loadEnemyStatRules(c,revisionId){
 return revisionContent(c,revisionId,'enemy-stat-rules',async()=>{
  const {rows}=await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND ((kind='combat_rules' AND definition_id IN ('world_mob_stats','training','attributes','hit')) OR (kind='starter_rules' AND definition_id='default'))",[revisionId]);
  const data=Object.fromEntries(rows.map(r=>[r.definition_id,r.data]));
  if(!data.world_mob_stats)throw Error('Missing mob rules');
  // Wersja sprzed [55] (bez wzorcowej postaci): walki trwające przy wdrożeniu liczą się po staremu.
  const legacy=data.world_mob_stats;
  return {legacy,mob:legacy.trainingsPerLevel===undefined?null:validateWorldMobRules(legacy),training:data.training??legacyTrainingRules,attributes:validateAttributeRules(data.attributes),hit:validateCombatRules(data.hit),starter:data.default?.stats??{}};
 });
}
// Moby map startowych zostają po staremu, bez minimalnych obrażeń (decyzja właściciela).
export const isStarterMob=(mode,mapId)=>mode==='mob'&&(mapId==='laguna'||mapId==='island');
const oldWay=(rules,mode,mapId)=>!rules.mob||isStarterMob(mode,mapId);
// mode: 'mob' albo 'boss'; own: statystyki z definicji (mob: combat, boss: stats).
export function enemyStats(rules,mode,level,own,mapId){
 // Przycięte do limitu kreatora: starsza zawartość i poziom gracza nie mogą wydłużyć liczenia treningów.
 level=Math.min(1000000,level);
 if(oldWay(rules,mode,mapId))return mode==='boss'?own:{...legacyMobStats(rules.legacy,mapId,level),...own};
 const ref=referenceStats(rules,level);
 return mode==='boss'?worldBossStats(rules.mob,ref,own??{}):{...worldMobStats(rules.mob,rules.hit,level,ref),...own};
}
export const minHitPct=(rules,mode,mapId)=>oldWay(rules,mode,mapId)?0:mode==='boss'?rules.mob.bossMinDamagePct:rules.mob.mobMinDamagePct;
