// Existing techniques without explicit progression retain legacy costs.
export const legacyTechniqueUpgrades=Object.freeze({fala_uderzeniowa:Object.freeze([{"to":2,"gold":5000,"kiStat":200,"level":250,"particles":{"zenkai":500}},{"to":3,"gold":15000,"kiStat":10000,"level":500,"particles":{"zenkai":1500}},{"to":4,"gold":50000,"kiStat":1000000,"level":"G200","particles":{"zenkai":5000}},{"to":5,"gold":1000000,"kiStat":100000000,"level":"B50","particles":{"zenkai":10000}}].map(Object.freeze))});
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
// Koszt w cząsteczkach: { zenkai: 500 }.
const validParticleCost=p=>!!p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length>0&&Object.keys(p).length<=12&&Object.entries(p).every(([id,n])=>/^[a-z0-9-]{1,40}$/.test(id)&&int(n,1,Number.MAX_SAFE_INTEGER));
export function validateTechniqueUpgrades(rows){
 const fail=(field,message)=>{throw Object.assign(Error('invalid_technique_definition'),{details:{field,message}});};
 if(!Array.isArray(rows)||rows.length>4)fail('upgrades','Ulepszeń może być najwyżej 4 (poziomy 2–5).');
 for(const [i,s] of rows.entries()){
  const at='upgrades.'+i,rank='Ulepszenie na poziom '+(i+2)+': ';
  if(!s||typeof s!=='object'||Array.isArray(s)||Object.keys(s).length!==4+Number(s.particles!==undefined)+Number(s.divineKi!==undefined)||s.to!==i+2)fail(at,rank+'poziomy muszą iść po kolei, bez przerw.');
  if(s.particles!==undefined&&!validParticleCost(s.particles))fail(at+'.particles',rank+'koszt w cząsteczkach to liczby całkowite większe od 0.');
  if(!int(s.gold,0,Number.MAX_SAFE_INTEGER))fail(at+'.gold',rank+'złoto to liczba całkowita, 0 lub więcej.');
  if(!int(s.kiStat,0,Number.MAX_SAFE_INTEGER))fail(at+'.kiStat',rank+'statystyka KI to liczba całkowita, 0 lub więcej.');
  // Próg Boskiej KI jest opcjonalny i niczego nie zużywa.
  if(s.divineKi!==undefined&&!int(s.divineKi,1,Number.MAX_SAFE_INTEGER))fail(at+'.divineKi',rank+'Boska KI to liczba całkowita większa od 0.');
  // Poziom postaci to liczba albo odrodzenie (G200, B50), dopóki system odrodzeń nie istnieje.
  if(!int(s.level,1,2147483647)&&(typeof s.level!=='string'||!/^[GB][1-9][0-9]{0,8}$/.test(s.level)))fail(at+'.level',rank+'poziom to liczba albo odrodzenie, np. G200.');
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
