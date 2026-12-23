// Definicja techniki z treści gry → pola formularza kreatora i z powrotem.
import {techniqueLevels,techniqueRaces,legacyCannon} from './technique-levels.mjs';

export const formDefaults=()=>({costKi:100,costHpPct:5,statMultiplier:1.2,damagePct:5,durationMinutes:60,durationRounds:3,cooldownRounds:10,backlashMultiplier:2});
export const activeDefaults=()=>({costKi:100,baseDamage:100,cooldownMs:20000,durationRounds:1});
export const five=factory=>Array.from({length:5},factory);
export const ranks=[2,3,4,5];

export function toForm(data,legacyUpgrades={}){
 const kind=data.kind??'active',cannon=data.id==='dzialo_ki',races=techniqueRaces(data);
 const saved=data.upgrades??(Object.hasOwn(legacyUpgrades,data.id)?legacyUpgrades[data.id]:[]);
 return {id:data.id,name:data.name??'',kind,description:data.description??'',allRaces:!races,races:races?.slice()??[],formId:data.formId,poolCurrency:data.poolCurrency??'',replaces:data.replaces??'',
  singleTarget:data.singleTarget??cannon,kiAttackFactor:data.kiAttackFactor??(cannon&&!data.levels?legacyCannon.kiAttackFactor:undefined),
  active:kind==='active'?structuredClone(techniqueLevels(data)):five(activeDefaults),
  forms:kind==='transformation'?structuredClone(data.levels):five(formDefaults),
  upgrades:ranks.map(to=>{const s=saved.find(r=>r.to===to);return s?{enabled:true,level:String(s.level),kiStat:s.kiStat,divineKi:s.divineKi,gold:s.gold,particles:{...s.particles}}:{enabled:false,level:'1',kiStat:0,gold:0,particles:{}};})};
}
export function toData(f){
 const transformation=f.kind==='transformation',levels=structuredClone(transformation?f.forms:f.active),first=levels[0];
 const upgrades=f.upgrades.map((u,i)=>({u,to:i+2})).filter(x=>x.u.enabled).map(({u,to})=>{
  const particles=Object.fromEntries(Object.entries(u.particles).filter(([,n])=>n!==undefined&&n!==0));
  const level=/^\d+$/.test(u.level.trim())?Number(u.level.trim()):u.level.trim().toUpperCase();
  return {to,gold:u.gold??null,kiStat:u.kiStat??null,...(u.divineKi?{divineKi:u.divineKi}:{}),level,...(Object.keys(particles).length?{particles}:{})};
 });
 return {id:f.id.trim(),name:f.name.trim(),cost:transformation?0:first.costKi??0,baseDamage:transformation?0:first.baseDamage??0,cooldownMs:transformation?0:first.cooldownMs??0,
  // Pusty wybór ras ma dojść do walidacji; brak pola znaczy „wszystkie”.
  ...(f.description.trim()?{description:f.description.trim()}:{}),...(f.allRaces?{}:{races:f.races}),
  ...(transformation?{kind:'transformation',formId:f.formId,...(f.poolCurrency?{poolCurrency:f.poolCurrency}:{}),...(f.replaces?{replaces:f.replaces}:{})}:{...(f.singleTarget||f.id==='dzialo_ki'?{singleTarget:f.singleTarget}:{}),...(f.kiAttackFactor===undefined?{}:{kiAttackFactor:f.kiAttackFactor}),...(first.cooldownRounds===undefined?{}:{cooldownRounds:first.cooldownRounds})}),
  levels:levels.map(l=>Object.fromEntries(Object.entries(l).filter(([,v])=>v!==undefined))),upgrades};
}
// Serwer sprawdza też kopie poziomu 1 z góry definicji; w formularzu to pola pierwszego wiersza tabeli.
export function formField(field){
 const top={cost:'costKi',baseDamage:'baseDamage',cooldownMs:'cooldownMs',cooldownRounds:'cooldownRounds'};
 return Object.hasOwn(top,field)?'levels.0.'+top[field]:field;
}
