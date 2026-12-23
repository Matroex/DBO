// Wspólne dla serwera i kreatora: 5 poziomów i rasy techniki, także dla treści zapisanej przed tabelą poziomów
// (stare rewizje i szkice): Działo KI ma wtedy dawne wartości i jest tylko dla Demona Mrozu, reszta ma to samo na każdym poziomie.
export const legacyCannon=Object.freeze({races:['demon-mrozu'],kiAttackFactor:0.5,singleTarget:true,shots:[1,2,3,4,7],cost:[null,300,500,1000,5000],baseDamage:[null,200,500,1000,1500]});
const legacy=t=>t.id==='dzialo_ki'&&!t.levels;
export function techniqueRaces(t){return t.races??(legacy(t)?legacyCannon.races:null);}
export function raceAllowed(t,raceId){const races=techniqueRaces(t);return !races||races.includes(raceId);}
export function techniqueLevels(t){
 if(t.levels)return t.levels;
 const cannon=t.id==='dzialo_ki';
 return Array.from({length:5},(_,i)=>({costKi:cannon&&i?legacyCannon.cost[i]:t.cost,baseDamage:cannon&&i?legacyCannon.baseDamage[i]:t.baseDamage,cooldownMs:t.cooldownMs??20000,
  ...(t.cooldownRounds===undefined?{}:{cooldownRounds:t.cooldownRounds}),durationRounds:1,...(cannon?{shots:legacyCannon.shots[i]}:{})}));
}
