export interface TechniqueRules {kiAttackFactor:number;intelligenceReductionFactor:number;maxIntelligenceReduction:number;cooldownRounds:number}
export function validateTechniqueRules(input:unknown):TechniqueRules{
 if(!input||typeof input!=='object')throw Error('Invalid technique rules');
 const v=input as Record<string,unknown>;
 const read=(k:string,max:number)=>{const n=v[k];if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>max)throw Error('Invalid technique rule '+k);return n;};
 const cooldownRounds=read('cooldownRounds',100000);if(!Number.isInteger(cooldownRounds))throw Error('Invalid cooldown');
 return {kiAttackFactor:read('kiAttackFactor',1e6),intelligenceReductionFactor:read('intelligenceReductionFactor',1),maxIntelligenceReduction:read('maxIntelligenceReduction',1),cooldownRounds};
}
const nonnegative=(n:number)=>{if(!Number.isFinite(n)||n<0)throw Error('Invalid technique value');return n;};
export function techniqueReady(r:TechniqueRules,round:number,lastRound:number|undefined,ki:number,cost:number){
 return nonnegative(ki)>=nonnegative(cost)&&(lastRound===undefined||round-lastRound>r.cooldownRounds);
}
export function attackRules(r:TechniqueRules,id?:string){
 return id==='dzialo_ki'?{...r,kiAttackFactor:0.5}:r;
}
export function shotFactors(id?:string,shots?:number){
 if(id!=='dzialo_ki')return [1];
 if(!shots||![1,2,3,4,7].includes(shots))throw Error('Invalid KI cannon volley');
 return Array.from({length:shots},(_,i)=>0.9**i);
}
export function techniqueAttack(r:TechniqueRules,base:number,modeAttack:number,kiStat:number,valuePct:number,damagePct:number){
 const result=(nonnegative(base)+nonnegative(modeAttack)+nonnegative(kiStat)*r.kiAttackFactor)*(1+valuePct/100)*(1+damagePct/100);
 if(!Number.isFinite(result))throw Error('Invalid technique damage');return Math.max(0,result);
}
// Inteligencja vs inteligencja: za każdy 1% więcej inteligencji obrońcy niż atakującego redukcja obrażeń technik rośnie o intelligenceReductionFactor p.p. (domyślnie 1), do maxIntelligenceReduction (50%).
export function intelligenceReduction(r:TechniqueRules,defenderIntelligence:number,attackerIntelligence:number){
 const defender=nonnegative(defenderIntelligence),attacker=nonnegative(attackerIntelligence);
 const morePct=attacker>0?(defender/attacker-1)*100:defender>0?Infinity:0;
 return Math.min(r.maxIntelligenceReduction,Math.max(0,morePct*r.intelligenceReductionFactor/100));
}
