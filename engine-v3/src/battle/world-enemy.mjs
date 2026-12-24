import {loadEnemyStatRules,enemyStats,minHitPct} from './enemy-stats.mjs';
import {revisionContent} from '../content/content-cache.mjs';
const statKeys=['strength','speed','endurance','intelligence','ki','attack','defense','hp'];
export async function loadWorldEnemy(c,revisionId,enemyId,playerLevel=null){
 // Pamiętamy surowe dane; poziom zależny od gracza liczymy po odczycie.
 const e=await revisionContent(c,revisionId,'enemy:'+enemyId,async()=>(await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='enemy' AND definition_id=$2",[revisionId,enemyId])).rows[0]?.data);
 if(!e||!['mob','boss'].includes(e.mode)||typeof e.name!=='string'||typeof e.mapId!=='string'||!Number.isSafeInteger(e.level)||e.level<1)throw Error('Unknown world enemy');
 // Potwory kwatery mają poziom walczącej postaci.
 // Przycięte do limitu kreatora: starsza zawartość i poziom gracza nie mogą wydłużyć liczenia treningów.
 const level=Math.min(1000000,e.mapId==='kwatera'&&e.mode==='mob'&&playerLevel?playerLevel:e.level);
 if(e.mode==='boss'&&!(e.stats?.hp>0))throw Error('Invalid world enemy stats');
 const rules=await loadEnemyStatRules(c,revisionId);
 const stats=enemyStats(rules,e.mode,level,e.mode==='mob'?e.combat:e.stats,e.mapId);
 if(!stats||statKeys.some(k=>typeof stats[k]!=='number'||!Number.isFinite(stats[k])||stats[k]<0)||stats.hp<=0)throw Error('Invalid world enemy stats');
 return {...e,level,id:enemyId,stats,minHitPct:minHitPct(rules,e.mode,e.mapId)};
}
export function worldEnemyState(e,at,nextAttack){
 return {id:e.id,name:e.name,level:e.level,hp:e.stats.hp,max:e.stats.hp,speed:e.stats.speed,intelligence:e.stats.intelligence,stunResistancePct:e.stats.stunResistancePct??0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null,nextAttack:at+nextAttack,rewarded:false,...(e.minHitPct?{minHitPct:e.minHitPct}:{})};
}
