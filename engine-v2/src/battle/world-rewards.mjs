import {recordDailyActivity} from '../character/daily-activities.mjs';
import {randomUUID} from 'node:crypto';
import {changeDashboardMetric} from '../character/dashboard-metrics.mjs';
import {defaultItemQuality} from '../content/item-definition.mjs';
import {loadSmithRules} from '../inventory/smith-experience.mjs';
import {smithProfessionProgress} from '../../dist/domain/smith-profession.js';
import {recordQuestKill} from '../content/quest-service.mjs';
import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {loadWorldEnemy} from './world-enemy.mjs';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';
import {mobRewardXp,validateMobXpRules} from '../../dist/domain/mob-rewards.js';
import {rollWorldMobLoot} from '../../dist/domain/world-loot.js';
import {rollLoot} from '../../dist/domain/loot.js';
export async function calculateWorldKill(c,row,kill,random=Math.random){
 const p=await loadPlayerSnapshot(c,row.character_id,row.revision_id);
 const e=await loadWorldEnemy(c,row.revision_id,kill.enemy.id);
 const gear=(...keys)=>sumEquipment(p.equipment,keys);
 const defs=(await c.query("SELECT kind,definition_id,data FROM content_definitions WHERE revision_id=$1 AND (kind='loot_table' OR (kind='combat_rules' AND definition_id='mob_xp'))",[row.revision_id])).rows;
 const rules=defs.find(d=>d.kind==='combat_rules')?.data;
 const tables=Object.fromEntries(defs.filter(d=>d.kind==='loot_table'&&d.definition_id.startsWith('world_')).map(d=>[d.definition_id.slice(6),d.data]));
 const boss=e.mode==='boss';
 const xp=boss?BigInt(e.exp):mobRewardXp(validateMobXpRules(rules),e.level,kill.playerLevel,e.variant??1,{guildEducation:p.guild.education,gearExpPct:gear('expBonusPct','experienceBonusPct'),spiritExp:p.spirit.exp,skillMobPct:p.skills.mobExp,gearMobPct:gear('mobExpPct'),skillDoublePct:p.skills.doublePvmExp,gearDoublePct:gear('doublePvmExpChance'),chipDoublePct:0},random);
 const goldBase=boss?e.gold:e.stats.gold;
 const goldValue=Math.floor(goldBase*(1+(gear('goldBonusPct','battleGoldBonusPct')+20*p.spirit.gold+(boss?0:p.skills.mobGold+gear('mobGoldPct')))/100));
 if(!Number.isSafeInteger(goldValue)||goldValue<0)throw Error('Invalid world gold');
 const bonuses={gearPct:gear('mobDropChancePct','mobDropChance'),chipPct:0,spiritPct:p.spirit.drop,doublePct:gear('doubleMobDropChance')};
 const smith=boss?null:(await c.query('SELECT experience FROM character_smith_progress WHERE character_id=$1',[row.character_id])).rows[0];
 const smithBonusPct=boss?0:smithProfessionProgress(Number(smith?.experience??0),await loadSmithRules(c,row.revision_id)).smithDropBonus;
 const drops=boss?rollLoot(e.drops??[],{gearPct:0,chipPct:0,spiritPct:0,doublePct:p.skills.doubleBossDrop+gear('doubleBossRewardsChance')},random):rollWorldMobLoot(tables,{mapId:e.mapId,name:e.name,playerLevel:kill.playerLevel,smithBonusPct,bonuses,customRows:e.drops},random);
 const items=[];
 for(const d of drops){
  const item=(await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[row.revision_id,d.itemId])).rows[0]?.data;
  const qualityId=defaultItemQuality(item);
  if(!qualityId)throw Error('Missing or invalid loot item '+d.itemId);
  items.push({definitionId:d.itemId,qualityId,quantity:d.quantity});
 }
 if(!boss){
  const points=Math.trunc(1+p.spirit.battlePoints+gear('battlePointsBonus'));
  if(!Number.isSafeInteger(points)||points<0)throw Error('Invalid battle points reward');
  if(points>0)await changeDashboardMetric(c,{characterId:row.character_id,metric:'battlePoints',delta:BigInt(points),operationId:randomUUID()});
 }
 await recordDailyActivity(c,{characterId:row.character_id,kind:boss?'bosses':'kills',at:new Date(kill.at)});
 await recordQuestKill(c,{characterId:row.character_id,mapId:e.mapId,enemyName:e.name,bossId:boss?e.id:null,variant:e.variant,enemyId:e.id,battleRevisionId:row.revision_id});
 return {xp,gold:BigInt(goldValue),items};
}
