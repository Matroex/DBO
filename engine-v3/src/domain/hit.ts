import {type CombatRules,dodgePct,criticalMultiplier,effectiveArmor,damageAfterArmor} from './combat.js';
export interface HitInput {
 firstDefensePct?:number;bypassPct?:number;
 attack:number;armor:number;attackerSpeed:number;defenderSpeed:number;technique:boolean;
 penetrationPct:number;criticalChancePct:number;
 // [41a] Efekty techniki, tylko na ten atak: cios nie do uniknięcia i mnożnik krytyka nie mniejszy niż podany.
 noDodge?:boolean;minCriticalMultiplier?:number;
 // [T-013] Od takiej szansy na unik (%) nieudany unik losuje się drugi raz.
 secondDodgeFromPct?:number;
 criticalBonusPct:number;criticalReductionPct:number;
 averageDamagePct:number;outgoingRacePct:number;incomingRacePct:number;techniqueReductionPct:number;
 // [T-009] Tyle % obrażeń techniki pomija redukcję technik (inteligencja i bonusy).
 techniqueIgnorePct?:number;
 // [46b] PvP: dodatkowa redukcja technik tnie resztę po inteligencji, zamiast się do niej dodawać.
 stacked?:boolean;
 extraTechniqueReductionPct?:number;intelligenceReduction:number;guardReduction:number;forcedCriticalMultiplier?:number;
}
// Redukcja z inteligencji ma własny limit 50% (reguły technik); razem z bonusami zewnętrznymi nie przekroczy 80%.
export const maxTechniqueReduction=.8;
export interface HitResult {damage:number;critical:boolean;dodged:boolean}
export function resolveHit(r:CombatRules,i:HitInput,random:()=>number):HitResult{
 const finite=(n:number)=>{if(!Number.isFinite(n))throw Error('Invalid hit input');return n;};
 const positive=(n:number)=>Math.max(0,finite(n));
 const fraction=(n:number)=>Math.min(1,positive(n));
 const roll=(pct:number)=>{const chance=Math.min(100,positive(pct));if(chance===0)return false;const value=random();if(!Number.isFinite(value)||value<0||value>=1)throw Error('Invalid random sample');return value*100<chance;};
 if(!i.noDodge){
  const chance=dodgePct(r,i.defenderSpeed,i.attackerSpeed);
  if(roll(chance)||i.secondDodgeFromPct!==undefined&&chance>=i.secondDodgeFromPct&&roll(chance))return {damage:0,critical:false,dodged:true};
 }
 const attack=roll(i.firstDefensePct??0)?i.attack*.75:i.attack;
 if(roll(i.bypassPct??0))i={...i,intelligenceReduction:0,extraTechniqueReductionPct:0,incomingRacePct:0,techniqueReductionPct:0,criticalReductionPct:0,guardReduction:0};
 const armor=effectiveArmor(r,i.armor,i.penetrationPct,i.technique);
 const extra=i.technique?positive(i.extraTechniqueReductionPct??0)/100:0;
 const techniqueCut=i.stacked?1-(1-fraction(i.intelligenceReduction))*(1-fraction(extra)):positive(i.intelligenceReduction+extra);
 const left=(1-Math.min(maxTechniqueReduction,techniqueCut))*Math.max(0,1-(i.technique?positive(i.techniqueReductionPct):0)/100);
 const ignore=i.technique?fraction((i.techniqueIgnorePct??0)/100):0;
 const base=damageAfterArmor(r,attack,armor)*Math.max(0,1+finite(i.averageDamagePct)/100)
 *(left+(1-left)*ignore)*(1+positive(i.outgoingRacePct)/100)
 *Math.max(0,1-positive(i.incomingRacePct)/100);
 const forced=positive(i.forcedCriticalMultiplier??0);
 const critical=base>0&&(forced>0||roll(i.criticalChancePct));
 const multiplier=forced||Math.max(criticalMultiplier(r,i.technique,i.criticalBonusPct),positive(i.minCriticalMultiplier??0));
 const damage=(critical?base*multiplier*(1-fraction(i.criticalReductionPct/100)):base)*(1-fraction(i.guardReduction));
 if(!Number.isFinite(damage))throw Error('Damage overflow');
 return {damage,critical,dodged:false};
}
export function stunChance(chancePct:number,resistancePct:number){
 if(!Number.isFinite(chancePct)||!Number.isFinite(resistancePct))throw Error('Invalid stun input');
 const clamp=(n:number)=>Math.min(100,Math.max(0,n));
 return clamp(chancePct)*(1-clamp(resistancePct)/100);
}
