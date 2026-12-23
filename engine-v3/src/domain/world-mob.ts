import {damageAfterArmor,type CombatRules} from './combat.js';
// [55] Statystyki przeciwników mapy liczą się od wzorcowej postaci z ich poziomu.
export interface WorldMobRules {goldPerLevel:number;trainingsPerLevel:number;mobHits:number;mobStatPct:number;bossStatPct:number;mobMinDamagePct:number;bossMinDamagePct:number}
// Wersje zawartości sprzed [55] nie mają tych pól, a walki trzymają swoją wersję z chwili startu.
export const defaultReferenceRules=Object.freeze({trainingsPerLevel:1,mobHits:3,mobStatPct:50,bossStatPct:100,mobMinDamagePct:1,bossMinDamagePct:3});
const bounds={goldPerLevel:[0,1e12],trainingsPerLevel:[0,1000],mobHits:[1,1000],mobStatPct:[0,10000],bossStatPct:[0,10000],mobMinDamagePct:[0,100],bossMinDamagePct:[0,100]} as const;
export function validateWorldMobRules(input:unknown):WorldMobRules{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('invalid_content_definition');
 const data:Record<string,unknown>={...defaultReferenceRules,...input};
 return Object.fromEntries(Object.entries(bounds).map(([key,[min,max]])=>{
  const n=data[key];
  if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)throw Error('invalid_content_definition');
  return [key,n];
 })) as unknown as WorldMobRules;
}
export interface ReferenceStats {strength:number;speed:number;endurance:number;intelligence:number;ki:number;attack:number;defense:number}
const share=(n:number,pct:number)=>n*pct/100;
export function worldMobStats(r:WorldMobRules,hit:CombatRules,level:number,ref:ReferenceStats){
 const pct=r.mobStatPct,defense=share(ref.defense,pct);
 // HP: tyle, ile wzorcowa postać zdejmie w mobHits zwykłych trafień (bez krytyków).
 const hp=Math.max(1,Math.floor(r.mobHits*damageAfterArmor(hit,ref.attack,defense)));
 return {strength:share(ref.strength,pct),speed:share(ref.speed,pct),endurance:share(ref.endurance,pct),intelligence:0,ki:0,power:0,attack:share(ref.attack,pct),defense,hp,gold:level*r.goldPerLevel};
}
// HP bossa ustawia kreator; każda inna statystyka zapisana w definicji to wyjątek od wzoru.
export function worldBossStats(r:WorldMobRules,ref:ReferenceStats,own:Record<string,unknown>){
 const auto=Object.fromEntries(Object.entries(ref).map(([k,v])=>[k,share(v,r.bossStatPct)])) as unknown as ReferenceStats;
 return {...auto,...own} as ReferenceStats&Record<string,unknown>&{hp:number};
}
