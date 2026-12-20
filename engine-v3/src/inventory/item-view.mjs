import {kiImage} from '../client/item-categories.mjs';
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
  if(d?.slot==='energia-ki'||d?.stackable!==false||!Array.isArray(d.qualityIds)||!d.qualityIds.includes(item.quality_id))return null;
  const scaling=validateItemScalingRules(rules.item_scaling);
  const base=scaleItem(scaling,d.base??{},qualityRecipeTier(item.quality_id),Number(item.upgrade_level),true,true,effectiveInheritance(scaling,rules.itemDefs,item),d.category==='pvp'||isEndlessEquipment(item.definition_id),d.growth);
  const signRules=rules.sign_bonuses??{};
  const sign=Object.hasOwn(signRules,item.definition_id)?resolveSignBonuses(scaling,signRules[item.definition_id],Number(item.upgrade_level)):null;
  const resolved=resolveStoredPlans({...base,...(sign??{})},d.slot,item.attributes??{},item.definition_id);
  return {...(d.slot==='bron'&&d.category==='pvp'?{pvpWeapon:true}:{}),stats:{...base,...(sign??{})},signBonuses:sign?Object.entries(sign).map(([key,value])=>({key,value})):null,planBonuses:resolved.planBonuses,reinforced:item.attributes?.reinforced===true&&reinforceable.includes(d.slot)};
 }catch{return null;}
}
// Pola definicji potrzebne klientowi do dymka.
export function itemDefinitionView(d,extra={},item){
 if(d.slot==='energia-ki')extra={...extra,image:kiImage(d.image,item?.quality_id??d.defaultQualityId)};
 if(item?.definition_id?.startsWith('energia-ki-') && d.slot==='energia'){
  const value=item.attributes?.kiStage;
  const kiStage=Number.isInteger(value)&&value>=1&&value<=5?value:1;
  extra={...extra,kiStage,image:d.image?.replace(/-01\.webp$/, '-0'+kiStage+'.webp'),
   description:[d.description,'Stopień energii: '+kiStage+'/5'].filter(Boolean).join(' ')};
 }
 return {name:d.name,slot:d.slot,stackable:d.stackable,requiredLevel:d.requiredLevel??1,requiredRace:d.requiredRace??null,...(d.requiredRaces?{requiredRaces:d.requiredRaces}:{}),image:typeof d.image==='string'?d.image:null,description:typeof d.description==='string'?d.description:'',...extra};
}
