import {upgradeRulesV1 as rules} from '../../dist/domain/upgrade-rules-v1.js';
import {validateQualityRecipes} from '../../dist/domain/quality-upgrade.js';
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const id=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_-]{0,127}$/.test(v);
const need=v=>{if(!v)throw Error('invalid_content_definition');};
export const currencyIds=['gold','dragon_coin','zeni'];
export const legacyUpgradeTuning=()=>({chances:[...rules.chances],goldPerStep:rules.goldPerStep,endlessPenaltyPerStep:rules.endlessPenaltyPerStep,endlessChanceFloor:rules.endlessChanceFloor,blockedSlots:[]});
export function validateUpgradeTuning(d){
 const int=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max,pct=v=>Number.isFinite(v)&&v>=0&&v<=100;
 need(record(d)&&Object.keys(d).length===5&&Array.isArray(d.chances)&&d.chances.length===rules.chances.length&&d.chances.every(pct));
 need(int(d.goldPerStep,1e12)&&pct(d.endlessPenaltyPerStep)&&pct(d.endlessChanceFloor));
 need(Array.isArray(d.blockedSlots)&&d.blockedSlots.length<=64&&d.blockedSlots.every(s=>typeof s==='string'&&s.length>0&&s.length<=64));
 return structuredClone(d);
}
export function validateUpgradeCatalog(data){
 need(record(data)&&Object.keys(data).every(k=>['upgradeRecipes','evolutions'].includes(k)));
 for(const kind of ['upgradeRecipes','evolutions']){
  const rows=data[kind]??{};
  need(record(rows)&&Object.keys(rows).length<=20000);
  for(const [key,r] of Object.entries(rows)){
   const parts=key.split(':'),[race,source,level]=parts;
   need(id(race)&&id(source)&&parts.length===(kind==='evolutions'?2:3));
   if(kind==='upgradeRecipes')need(/^[1-9][0-9]*$/.test(level)&&Number(level)<=2147483647);
   need(record(r)&&Object.keys(r).every(k=>['chance','gold','currency','materials','target'].includes(k)));
   need(r.currency===undefined||currencyIds.includes(r.currency));
   if(kind==='upgradeRecipes')need(Number.isFinite(r.chance)&&r.chance>=0&&r.chance<=100);
   else need(r.chance===undefined);
   if(kind==='evolutions'||r.gold!==undefined)need(Number.isSafeInteger(r.gold)&&r.gold>=0);
   need(Array.isArray(r.materials)&&r.materials.length<=30&&r.materials.every(m=>record(m)&&id(m.id)&&m.id!==source&&Number.isSafeInteger(m.count)&&m.count>=1&&m.count<=4000));
   need(new Set(r.materials.map(m=>m.id)).size===r.materials.length);
   if(r.target!==undefined)need((kind==='evolutions'||Number(level)===rules.reforgeLevel+1)&&(r.target===null||id(r.target)&&r.target!==source));
  }
 }
 return structuredClone(data);
}
export function validateQualityCatalog(data){
 need(record(data)&&Object.keys(data).length===1);
 validateQualityRecipes(data.recipes);
 return structuredClone(data);
}
