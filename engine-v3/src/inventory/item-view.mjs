import {pvpPool} from '../battle/plan-pools.mjs';
import {kiImage} from '../client/item-categories.mjs';
import {setView} from '../client/item-sets.mjs';
import {kiView} from './ki-energy.mjs';
import {orbAttributes,orbBonusPct,orbName,orbPower,readOrb} from './ki-orb.mjs';
import {qualityOrder} from '../content/item-definition.mjs';
const attributeNames={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI'};
import {resolveStoredPlans} from '../battle/stored-plans.mjs';
import {validateItemScalingRules,scaleItem,isEndlessEquipment} from '../../dist/domain/item-scaling.js';
import {resolveSignBonuses} from '../../dist/domain/signs.js';
import {qualityRecipeTier} from '../../dist/domain/quality-upgrade.js';
import {effectiveInheritance} from './lineage.mjs';
import {markView} from './marks.mjs';
import {takesMarks} from '../client/marks.mjs';
const reinforceable=['opaska','naszyjnik','kolczyki','zbroja','bron','pierscien','pas','rekawice','buty'];
export async function loadItemViewRules(db){
 const rules=Object.fromEntries((await db.query("SELECT d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id IN ('item_scaling','sign_bonuses','item_sets','mark_rules')")).rows.map(r=>[r.definition_id,r.data]));
 // Własne zakresy pul PvP z kreatora (podświetlenie maksymalnych wartości).
 rules.pvpPools=(await db.query("SELECT d.data->'pvp' AS pvp FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='plan_rules' AND d.definition_id='equipment-plans'")).rows[0]?.pvp??{};
 // Bazy i skalowanie przedmiotów do liczenia dziedziczenia z historii przekuć (lineage).
 rules.itemDefs=new Map((await db.query("SELECT d.definition_id,jsonb_build_object('name',d.data->'name','base',d.data->'base','growth',d.data->'growth') AS data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.data->>'stackable'='false'")).rows.map(r=>[r.definition_id,{name:r.data.name,base:r.data.base??{},...(r.data.growth?{growth:r.data.growth}:{})}]));
 return rules;
}
// Statystyki do dymka przedmiotu (jak w głównej wersji gry): ta sama ścieżka co w walce —
// skalowanie jakością i ulepszeniem, bonusy znaków, wzmocnienie oraz bonusy z planów/czipów.
export function itemTooltipView(rules,item,d,wornPvp=[]){
 try{
  if(d?.slot==='energia-ki'||d?.stackable!==false||!Array.isArray(d.qualityIds)||!d.qualityIds.includes(item.quality_id))return null;
  const scaling=validateItemScalingRules(rules.item_scaling);
  const base=scaleItem(scaling,d.base??{},qualityRecipeTier(item.quality_id),Number(item.upgrade_level),true,true,effectiveInheritance(scaling,rules.itemDefs,item),d.category==='pvp'||isEndlessEquipment(item.definition_id),d.growth,item.definition_id);
  const signRules=rules.sign_bonuses??{};
  const sign=Object.hasOwn(signRules,item.definition_id)?resolveSignBonuses(scaling,signRules[item.definition_id],Number(item.upgrade_level)):null;
  const resolved=resolveStoredPlans({...base,...(sign??{})},d.slot,item.attributes??{},item.definition_id);
  return {...(d.slot==='bron'&&d.category==='pvp'?{pvpWeapon:true}:{}),stats:{...base,...(sign??{})},signBonuses:sign?Object.entries(sign).map(([key,value])=>({key,value})):null,planBonuses:resolved.planBonuses,lostBonuses:resolved.lostBonuses,...(d.category==='pvp'&&pvpPool(d.slot)?{planMax:Object.fromEntries((rules.pvpPools?.[d.slot]??pvpPool(d.slot)).map(([k,,max])=>[k,max]))}:{}),reinforced:item.attributes?.reinforced===true&&reinforceable.includes(d.slot),...(takesMarks(d)&&rules.mark_rules?{marks:markView(rules.mark_rules,item.attributes)}:{}),...(set=>set?{set}:{})(setView(rules.item_sets,item.definition_id,wornPvp,id=>rules.itemDefs?.get(id)?.name))};
 }catch{return null;}
}
// Pola definicji potrzebne klientowi do dymka.
export function itemDefinitionView(d,extra={},item){
 if(d.slot==='energia-ki'){
  const ki=item&&kiView(item.definition_id,item.quality_id,Number(item.upgrade_level??0),item.attributes);
  extra={...extra,image:kiImage(d.image,item?.quality_id??d.defaultQualityId),...ki&&{ki}};
 }
 // Kula Energii KI: nazwa zależy od poziomu, wygląd od jakości (mityczna ma wygląd legendarnej z mityczną ramką).
 if(d.slot==='energia'&&Object.hasOwn(orbAttributes,item?.definition_id??'')){
  const orb=readOrb(item.attributes),stage=Math.min(5,1+Math.max(0,qualityOrder.indexOf(item.quality_id)));
  extra={...extra,name:orbName(orb.level),image:d.image?.replace(/-0\d\.webp$/,'-0'+(item.quality_id==='mythic'?5:stage)+'.webp'),
   description:'Atrybut przewodni: '+attributeNames[orbAttributes[item.definition_id]]+' (+'+orbBonusPct+'% do atrybutu i jego treningu).\nPoziom kuli: '+orb.level+' · Moc Kuli: '+orbPower(orb)};
 }
 return {name:d.name,slot:d.slot,stackable:d.stackable,requiredLevel:d.requiredLevel??1,requiredRace:d.requiredRace??null,...(d.requiredRaces?{requiredRaces:d.requiredRaces}:{}),image:typeof d.image==='string'?d.image:null,description:typeof d.description==='string'?d.description:'',...extra};
}
