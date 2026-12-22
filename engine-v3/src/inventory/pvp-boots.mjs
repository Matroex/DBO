import {scaleItem,validateItemScalingRules} from '../../dist/domain/item-scaling.js';
import {qualityRecipeTier} from '../../dist/domain/quality-upgrade.js';

// Only the noncombat base effects of equipped PvP boots apply outside duels.
export async function bootUtilities(c,characterId,revisionId){
 const {rows:[row]}=await c.query(`SELECT i.definition_id,i.upgrade_level,i.quality_id,d.data,s.data AS scaling
 FROM inventory_items i JOIN content_definitions d ON d.revision_id=$2 AND d.kind='item' AND d.definition_id=i.definition_id
 JOIN content_definitions s ON s.revision_id=$2 AND s.kind='combat_rules' AND s.definition_id='item_scaling'
 WHERE i.character_id=$1 AND i.equipment_slot='pvp:buty' AND i.definition_id IN ('pvp-70-buty','pvp-449-buty')`,[characterId,revisionId]);
 if(!row)return {};
 const d=row.data;
 const stats=scaleItem(validateItemScalingRules(row.scaling),d.base,qualityRecipeTier(row.quality_id),row.upgrade_level,true,true,{},true,d.growth,row.definition_id);
 return {smith:stats.upgradeChancePct,base:stats.trainingBaseBonusPercent,result:stats.trainingResultPct};
}
