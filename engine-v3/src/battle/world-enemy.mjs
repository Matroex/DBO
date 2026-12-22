import {worldMobStats} from '../../dist/domain/world-mob.js';
import {revisionContent} from '../content/content-cache.mjs';
const statKeys=['strength','speed','endurance','intelligence','ki','attack','defense','hp'];
export async function loadWorldEnemy(c,revisionId,enemyId,playerLevel=null){
 // Pamiętamy surowe dane; poziom zależny od gracza liczymy po odczycie.
 const rows=await revisionContent(c,revisionId,'enemy:'+enemyId,async()=>(await c.query("SELECT kind,definition_id,data FROM content_definitions WHERE revision_id=$1 AND ((kind='enemy' AND definition_id=$2) OR (kind='combat_rules' AND definition_id='world_mob_stats'))",[revisionId,enemyId])).rows);
 const e=rows.find(r=>r.kind==='enemy')?.data;
 if(!e||!['mob','boss'].includes(e.mode)||typeof e.name!=='string'||typeof e.mapId!=='string'||!Number.isSafeInteger(e.level)||e.level<1)throw Error('Unknown world enemy');
 const rules=rows.find(r=>r.kind==='combat_rules')?.data;
 if(e.mode==='mob'&&!rules)throw Error('Missing mob rules');
 // Potwory kwatery mają poziom walczącej postaci.
 const level=e.mapId==='kwatera'&&e.mode==='mob'&&playerLevel?playerLevel:e.level;
 const stats=e.mode==='mob'?{...worldMobStats(rules,e.mapId,level),...e.combat}:e.stats;
 if(!stats||statKeys.some(k=>typeof stats[k]!=='number'||!Number.isFinite(stats[k])||stats[k]<0)||stats.hp<=0)throw Error('Invalid world enemy stats');
 return {...e,level,id:enemyId,stats};
}
export function worldEnemyState(e,at,nextAttack){
 return {id:e.id,name:e.name,level:e.level,hp:e.stats.hp,max:e.stats.hp,speed:e.stats.speed,intelligence:e.stats.intelligence,stunResistancePct:e.stats.stunResistancePct??0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null,nextAttack:at+nextAttack,rewarded:false};
}
