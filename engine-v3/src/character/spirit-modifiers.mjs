import {loadGuildBonuses,guildFrom} from './guild-bonuses.mjs';
import {rebirthBonuses} from './rebirth-counters.mjs';
import {loadResolvedEquipment,readCharacterStates,resolveEquipment,guildRules} from '../battle/player-snapshot.mjs';
import {revisionDefinitions} from '../content/content-cache.mjs';
import {withTree} from '../content/rebirth-rules.mjs';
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
// To samo co loadSpiritModifiers dla wielu postaci: stany czytane raz, treść z pamięci. Zwraca loadModifiers dla settleSpiritJob;
// liczy dopiero na żądanie, więc sesja bez nowej minuty nie sprawdza ekwipunku, tak jak przy rozliczaniu po kolei.
export async function spiritModifiersLoader(c,characterIds){
 const states=characterIds.length?await readCharacterStates(c,characterIds):new Map();
 return async(_,id,revisionId)=>{
  const state=states.get(id),rules=await revisionDefinitions(c,revisionId,'combat_rules',['item_scaling','sign_bonuses','rebirth']);
  const items=await resolveEquipment(c,state,revisionId,validateItemScalingRules(rules.get('item_scaling')),rules.get('sign_bonuses'),'main');
  const stats=Object.fromEntries(Object.entries(state.stats??{}).map(([k,v])=>[k,Number(v)]));
  const modifiers=spiritEquipmentModifiers(items,stats);
  const guild=guildFrom(state.guild,await guildRules(c,revisionId));
  const rebirthRules=rules.get('rebirth'),reborn=state.rebirth;
  const rebirth=reborn&&String(rebirthRules?.enabled)==='true'?withTree(reborn.bonuses,rebirthRules.tree,reborn.path,reborn.nodes,reborn.levels):{};
  return {...modifiers,earnChancePct:modifiers.earnChancePct+guild.education+Number(rebirth.spirit??0)};
 };
}
