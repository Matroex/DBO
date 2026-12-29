import {loadGuildBonuses} from './guild-bonuses.mjs';
import {rebirthBonuses} from './rebirth-counters.mjs';
import {loadResolvedEquipment} from '../battle/player-snapshot.mjs';
import {validateItemScalingRules} from '../../dist/domain/item-scaling.js';
import {characterBonus} from '../../dist/domain/equipment-bonuses.js';

export function spiritEquipmentModifiers(items,stats={}){
 // Both legacy bonus entry points alias dbiMainBonus, including the master sign.
 const value=key=>characterBonus([stats],items.map(i=>i.resolved),[key]);
 const point=value('spiritualPointChancePct');
 return {signChancePct:point,earnChancePct:value('spiritualEarnChancePct'),extraPointChancePct:point};
}
export async function loadSpiritModifiers(c,characterId,revisionId){
 if(!revisionId){const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");revisionId=revision?.id;}
 if(!revisionId)throw Error('missing_content');
 const {rows}=await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id IN ('item_scaling','sign_bonuses')",[revisionId]);
 const rules=Object.fromEntries(rows.map(r=>[r.definition_id,r.data]));
 const items=await loadResolvedEquipment(c,characterId,revisionId,validateItemScalingRules(rules.item_scaling),rules.sign_bonuses);
 const stats=Object.fromEntries((await c.query('SELECT stat_id,value FROM character_stats WHERE character_id=$1',[characterId])).rows.map(r=>[r.stat_id,Number(r.value)]));
 const modifiers=spiritEquipmentModifiers(items,stats);
 const guild=await loadGuildBonuses(c,characterId,revisionId);
 return {...modifiers,earnChancePct:modifiers.earnChancePct+guild.education+Number((await rebirthBonuses(c,characterId,revisionId)).spirit??0)};
}
