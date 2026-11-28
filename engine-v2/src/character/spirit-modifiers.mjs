import {loadResolvedEquipment} from '../battle/player-snapshot.mjs';
import {validateItemScalingRules} from '../../dist/domain/item-scaling.js';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';

export function spiritEquipmentModifiers(items){
 return {
  signChancePct:sumEquipment(items.map(i=>i.sign),['spiritualPointChancePct']),
  earnChancePct:sumEquipment(items.map(i=>i.resolved),['spiritualEarnChancePct']),
  extraPointChancePct:sumEquipment(items.map(i=>i.resolved),['spiritualPointChancePct'])
 };
}
export async function loadSpiritModifiers(c,characterId){
 const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
 if(!revision)throw Error('missing_content');
 const {rows}=await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id IN ('item_scaling','sign_bonuses')",[revision.id]);
 const rules=Object.fromEntries(rows.map(r=>[r.definition_id,r.data]));
 const items=await loadResolvedEquipment(c,characterId,revision.id,validateItemScalingRules(rules.item_scaling),rules.sign_bonuses);
 return spiritEquipmentModifiers(items);
}
