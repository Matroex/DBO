import {resolveStoredPlans} from '../battle/stored-plans.mjs';
import {validateItemScalingRules,scaleItem,isEndlessEquipment} from '../../dist/domain/item-scaling.js';
import {resolveSignBonuses} from '../../dist/domain/signs.js';
import {qualityRecipeTier} from '../../dist/domain/quality-upgrade.js';
import {effectiveInheritance} from './lineage.mjs';
const reinforceable=['opaska','naszyjnik','kolczyki','zbroja','bron','pierscien','pas','rekawice','buty'];
export async function loadItemViewRules(db){
 const rules=Object.fromEntries((await db.query("SELECT d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id IN ('item_scaling','sign_bonuses')")).rows.map(r=>[r.definition_id,r.data]));
 // Bazy i skalowanie przedmiotów do liczenia dziedziczenia z historii przekuć (lineage).
 rules.itemDefs=new Map((await db.query("SELECT d.definition_id,jsonb_build_object('base',d.data->'base','growth',d.data->'growth') AS data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.data->>'stackable'='false'")).rows.map(r=>[r.definition_id,{base:r.data.base??{},...(r.data.growth?{growth:r.data.growth}:{})}]));
 return rules;
}
// Statystyki do dymka przedmiotu (jak w głównej wersji gry): ta sama ścieżka co w walce —
// skalowanie jakością i ulepszeniem, bonusy znaków, wzmocnienie oraz bonusy z planów/czipów.
export function itemTooltipView(rules,item,d){
 try{
  if(d?.stackable!==false||!Array.isArray(d.qualityIds)||!d.qualityIds.includes(item.quality_id))return null;
  const scaling=validateItemScalingRules(rules.item_scaling);
  const base=scaleItem(scaling,d.base??{},qualityRecipeTier(item.quality_id),Number(item.upgrade_level),true,true,effectiveInheritance(scaling,rules.itemDefs,item),isEndlessEquipment(item.definition_id),d.growth);
  const signRules=rules.sign_bonuses??{};
  const sign=Object.hasOwn(signRules,item.definition_id)?resolveSignBonuses(scaling,signRules[item.definition_id],Number(item.upgrade_level)):null;
  const resolved=resolveStoredPlans({...base,...(sign??{})},d.slot,item.attributes??{});
  return {stats:{...base,...(sign??{})},signBonuses:sign?Object.entries(sign).map(([key,value])=>({key,value})):null,planBonuses:resolved.planBonuses,reinforced:item.attributes?.reinforced===true&&reinforceable.includes(d.slot)};
 }catch{return null;}
}
// Pola definicji potrzebne klientowi do dymka.
export function itemDefinitionView(d,extra={}){
 return {name:d.name,slot:d.slot,stackable:d.stackable,requiredLevel:d.requiredLevel??1,requiredRace:d.requiredRace??null,...(d.requiredRaces?{requiredRaces:d.requiredRaces}:{}),image:typeof d.image==='string'?d.image:null,description:typeof d.description==='string'?d.description:'',...extra};
}
