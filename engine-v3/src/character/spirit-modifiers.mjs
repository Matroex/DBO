import {guildFrom} from './guild-bonuses.mjs';
import {readCharacterStates,resolveEquipment,guildRules} from '../battle/player-snapshot.mjs';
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
 return (await spiritModifiersLoader(c,[characterId]))(c,characterId,revisionId);
}
// Jedyne miejsce, w którym składa się bonusy ducha: nowe źródło dodajesz tutaj. Stany czytane raz, treść z pamięci.
// Zwraca loadModifiers dla settleSpiritJob; liczy dopiero na żądanie, więc sesja bez nowej minuty nie sprawdza ekwipunku.
export async function spiritModifiersLoader(c,characterIds){
 const states=characterIds.length?await readCharacterStates(c,characterIds):new Map();
 return async(_,id,revisionId)=>{
  // Klucze z bazy są małymi literami, id z adresu nie musi być. ?? {} zostaje dla postaci, której nie ma.
  const state=states.get(id.toLowerCase())??{},rules=await revisionDefinitions(c,revisionId,'combat_rules',['item_scaling','sign_bonuses','rebirth']);
  const items=await resolveEquipment(c,state,revisionId,validateItemScalingRules(rules.get('item_scaling')),rules.get('sign_bonuses'),'main');
  const stats=Object.fromEntries(Object.entries(state.stats??{}).map(([k,v])=>[k,Number(v)]));
  const modifiers=spiritEquipmentModifiers(items,stats);
  const guild=guildFrom(state.guild,await guildRules(c,revisionId));
  const rebirthRules=rules.get('rebirth'),reborn=state.rebirth;
  const rebirth=reborn&&String(rebirthRules?.enabled)==='true'?withTree(reborn.bonuses,rebirthRules.tree,reborn.path,reborn.nodes,reborn.levels):{};
  return {...modifiers,earnChancePct:modifiers.earnChancePct+guild.education+Number(rebirth.spirit??0)};
 };
}
