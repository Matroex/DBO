export interface CombatRules {normalCritPct:number;techniqueCritPct:number;speedDodgePct100?:number;speedDodgePct200?:number;speedDodgePct300?:number;speedDodgePct400?:number;speedDodgePct500?:number;techniqueArmorPct:number;minimumDamagePct:number;armorDivisor:number;reductionCurveK?:number}
// [46c] Unik z szybkości przy przewadze obrońcy 100, 200 … 500% (ostatni to limit). Domyślne dla rewizji sprzed migracji 213.
const speedDodge={speedDodgePct100:50,speedDodgePct200:75,speedDodgePct300:80,speedDodgePct400:85,speedDodgePct500:90};
// [46b] Malejące redukcje: najpierw suma ze wszystkich źródeł, a działa suma/(suma+K). K ustawia kreator.
export const defaultCurveK=100;
export const curve=(sum:number,k=defaultCurveK)=>sum>0?100*sum/(sum+k):0;
export function validateCombatRules(input:unknown):CombatRules {
 if(!input||typeof input!=='object')throw Error('Invalid combat rules');
 const v=input as Record<string,unknown>;
 const read=(k:string,min:number,max:number)=>{const n=v[k];if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)throw Error('Invalid combat rule: '+k);return n;};
 let previous=0;
 const steps=Object.fromEntries(Object.entries(speedDodge).map(([k,d])=>{const n=v[k]===undefined?d:read(k,previous,100);previous=n;return [k,n];}));
 return {...steps,normalCritPct:read('normalCritPct',0,1e6),techniqueCritPct:read('techniqueCritPct',0,1e6),techniqueArmorPct:read('techniqueArmorPct',0,100),minimumDamagePct:read('minimumDamagePct',0,100),armorDivisor:read('armorDivisor',.000001,1e6),reductionCurveK:v.reductionCurveK===undefined?defaultCurveK:read('reductionCurveK',.000001,1e6)};
}
const nonnegative=(n:number)=>{if(!Number.isFinite(n)||n<0)throw Error('Invalid combat value');return n;};
export function dodgePct(r:CombatRules,defenderSpeed:number,attackerSpeed:number){
 const low=nonnegative(attackerSpeed),high=nonnegative(defenderSpeed);
 if(high<=low)return 0;
 // Przewaga w setkach procent; przy szybkości atakującego 0 jest nieskończona, czyli limit.
 const steps=[0,...Object.entries(speedDodge).map(([k,d])=>r[k as keyof typeof speedDodge]??d)],last=steps.length-1,x=Math.min(last,(high-low)/low),i=Math.min(last-1,Math.floor(x));
 return steps[i]!+(steps[i+1]!-steps[i]!)*(x-i);
}
export function criticalMultiplier(r:CombatRules,technique:boolean,bonusPct:number){
 return ((technique?r.techniqueCritPct:r.normalCritPct)+nonnegative(bonusPct))/100;
}
export function effectiveArmor(r:CombatRules,armor:number,penetrationPct:number,technique:boolean){
 return nonnegative(armor)*(technique?r.techniqueArmorPct/100:1)*(1-curve(nonnegative(penetrationPct),r.reductionCurveK)/100);
}
export function damageAfterArmor(r:CombatRules,attack:number,armor:number){
 nonnegative(attack);nonnegative(armor);
 return attack===0?0:attack*Math.max(r.minimumDamagePct/100,1-armor/(r.armorDivisor*attack));
}
