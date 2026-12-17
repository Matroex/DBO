// Existing techniques without explicit progression retain legacy costs.
export const legacyTechniqueUpgrades=Object.freeze({fala_uderzeniowa:Object.freeze([{"to":2,"gold":5000,"kiStat":200,"level":250,"particles":{"zenkai":500}},{"to":3,"gold":15000,"kiStat":10000,"level":500,"particles":{"zenkai":1500}},{"to":4,"gold":50000,"kiStat":1000000,"level":"G200","particles":{"zenkai":5000}},{"to":5,"gold":1000000,"kiStat":100000000,"level":"B50","particles":{"zenkai":10000}}].map(Object.freeze))});
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
// Koszt w cząsteczkach: { zenkai: 500 }.
const validParticleCost=p=>!!p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length>0&&Object.keys(p).length<=12&&Object.entries(p).every(([id,n])=>/^[a-z0-9-]{1,40}$/.test(id)&&int(n,1,Number.MAX_SAFE_INTEGER));
export function validateTechniqueUpgrades(rows){
 if(!Array.isArray(rows)||rows.length>4)throw Error('invalid_technique_definition');
 for(const [i,s] of rows.entries()){
  if(!s||typeof s!=='object'||Array.isArray(s)||Object.keys(s).length!==(s.particles===undefined?4:5)||s.to!==i+2||(s.particles!==undefined&&!validParticleCost(s.particles))||!int(s.gold,0,Number.MAX_SAFE_INTEGER)||!int(s.kiStat,0,Number.MAX_SAFE_INTEGER))throw Error('invalid_technique_definition');
  // Ranks 4/5 require the original rebirth tiers until the rebirth system exists.
  // Poziom postaci jest liczbą; stare techniki rang 4-5 mogą mieć wymóg odrodzenia (G/B) zamiast liczby.
  if(!int(s.level,1,2147483647)&&(s.to<=3||typeof s.level!=='string'||!(s.to===4?/^G[1-9][0-9]{0,8}$/:/^B[1-9][0-9]{0,8}$/).test(s.level)))throw Error('invalid_technique_definition');
 }
 return structuredClone(rows);
}
export function techniqueUpgradeSteps(technique){
 return validateTechniqueUpgrades(technique.upgrades??(Object.hasOwn(legacyTechniqueUpgrades,technique.id)?legacyTechniqueUpgrades[technique.id]:[]));
}
// PostgreSQL attribute values are fixed-scale decimal strings. Compare exactly to
// an integer threshold rather than converting fractional attributes to BigInt directly.
export function meetsTechniqueKi(value,threshold){
 if(typeof value==='number'){
  if(!Number.isFinite(value)||value<0)throw Error('invalid_character_ki');
  return value>=threshold;
 }
 if(typeof value!=='string'||!/^\d+(?:\.\d+)?$/.test(value))throw Error('invalid_character_ki');
 return BigInt(value.split('.')[0])>=BigInt(threshold);
}
