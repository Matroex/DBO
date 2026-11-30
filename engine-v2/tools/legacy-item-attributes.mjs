import {planRollBounds,resolveStoredPlans,validPair} from '../src/battle/stored-plans.mjs';
import {reforgeInheritance} from '../dist/domain/item-scaling.js';
import {isEquipmentSlot} from '../src/content/item-definition.mjs';
const fail=()=>{throw Error('legacy_item_modifier_invalid');};
const numeric=s=>typeof s==='string'&&/^-?\d+(?:\.\d+)?$/.test(s)&&Number.isFinite(Number(s))?Number(s):fail();
const reinforcedSlots=new Set(['opaska','naszyjnik','kolczyki','zbroja','bron','pierscien','pas','rekawice','buty']);
// Legacy refs encode inheritance (~r), old reinforcement (~p), and exact rolls (~b).
// Preserve values, not the current random roll pools: old valid rolls may outlive pool changes.
export function legacyItemAttributes(decoded,definition){
 if(!decoded.hasModifiers)return {};
 if(definition.stackable!==false||!isEquipmentSlot(definition.slot))fail();
 const suffix=/^(?:~r([^~]+))?(~p)?(?:~b([^~]+))?$/.exec(decoded.modifiers);
 if(!suffix)fail();
 const [,inheritanceRaw,reinforcedRaw,rollsRaw]=suffix;
 const attributes={};
 if(inheritanceRaw){
  const entries=inheritanceRaw.split(',').map(entry=>{
   const parts=entry.split(':');if(parts.length!==2)fail();
   const [key,raw]=parts,value=numeric(raw);
   if(value<=0||value>1e15)fail();
   return [key,value];
  });
  if(new Set(entries.map(([k])=>k)).size!==entries.length)fail();
  const inheritance=Object.fromEntries(entries);
  let supported;
  try{supported=reforgeInheritance(inheritance,1);}catch{fail();}
  if(entries.some(([k,v])=>!Object.hasOwn(supported,k)||supported[k]!==v))fail();
  attributes.inheritance=inheritance;
 }
 if(reinforcedRaw){if(!reinforcedSlots.has(definition.slot))fail();attributes.reinforced=true;}
 if(rollsRaw){
  const rolls=rollsRaw.split(',').map(entry=>{
   const parts=entry.split(':');
   if(parts.length!==3)fail();
   const [key,raw,pvpRaw]=parts,value=numeric(raw),pvp=numeric(pvpRaw);
   let bounds;try{bounds=planRollBounds(key);}catch{fail();}
   const {min,max,scale}=bounds;
   if(value<min||value>max||!Number.isInteger(value*scale))fail();
   if(key==='attackPair'){if(pvp!==Math.ceil(value/2))fail();}
   else if(key==='essenceAttackPair'){if(pvp!==value)fail();}
   else if(key==='averageDamagePair'){if(!validPair(value,pvp))fail();}
   else if(pvp!==0)fail();
   return [key,value,pvp];
  });
  if(rolls.length+Number(!!reinforcedRaw)>4||new Set(rolls.map(r=>r[0])).size!==rolls.length)fail();
  const averages=rolls.filter(r=>['averageDamagePct','averageTechniqueDamagePct','averageDamagePair'].includes(r[0]));
  if(averages.length&&(definition.slot!=='esencja'||(averages.some(r=>r[0]==='averageDamagePair')?averages.length!==1:averages.length!==2)))fail();
  attributes.plans=rolls;
  const resolved=resolveStoredPlans({},definition.slot,attributes);
  if(JSON.stringify(resolved.planBonuses)!==JSON.stringify(rolls))fail();
 }
 return attributes;
}
