// [43a] Pula bonusów form finalnych. Które bonusy istnieją i co robią, wynika z kodu; nazwę, krok,
// maks. poziom i ceny ustawia kreator (combat_rules „form_pool”). Postęp liczy się osobno dla formy i bonusu.
export const formBonusKinds=Object.freeze({
 stats:'× wszystkie statystyki',zenkaiBoostPct:'%',zenkaiPowerPct:'%',zenkaiBoostChancePct:'%',zenkaiPowerChancePct:'%',
 mobDropPct:'%',critDamagePct:'%',techCritDamagePct:'%',mobLevel:' poz.',expPct:'%',goldPct:'%',divineKiPct:'%',
 trainingBasePct:'%',mergeChancePct:'%',trainingResultPct:'%',particleDropPct:'%'
});
// Bonusy, dla których w grze nie ma jeszcze mechaniki: widać je, ale nie można ich kupić (nikt nie płaci za nic).
export const unavailableFormBonuses=Object.freeze(['zenkaiPowerChancePct','mergeChancePct']);
const whole=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const only=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k));
export function validateFormPool(data){
 const fail=message=>{throw Object.assign(Error('invalid_content_definition'),{details:{message}});};
 if(!only(data,['name','prices','bonuses'])||typeof data.name!=='string'||!data.name.trim()||data.name.length>60)fail('Podaj nazwę puli (do 60 znaków).');
 if(!Array.isArray(data.prices)||!data.prices.length||data.prices.length>10)fail('Podaj od 1 do 10 progów cen.');
 let last=0;
 for(const p of data.prices){
  if(!only(p,['toLevel','cost'])||!whole(p.toLevel,last+1,100)||!whole(p.cost,1,1000000000))fail('Progi cen: rosnące poziomy 1–100, cena to liczba całkowita od 1.');
  last=p.toLevel;
 }
 if(!Array.isArray(data.bonuses))fail('Brak listy bonusów.');
 const ids=new Set();
 for(const b of data.bonuses){
  if(!only(b,['id','name','step','maxLevel'])||!Object.hasOwn(formBonusKinds,b.id)||ids.has(b.id))fail('Nieznany albo powtórzony bonus.');
  ids.add(b.id);
  if(typeof b.name!=='string'||!b.name.trim()||b.name.length>60)fail('Każdy bonus musi mieć nazwę (do 60 znaków).');
  if(typeof b.step!=='number'||!(b.step>0&&b.step<=1000)||(b.id==='mobLevel'&&!Number.isInteger(b.step)))fail(b.name+': krok to liczba większa od 0 (poziom mobów: całkowita).');
  if(!whole(b.maxLevel,1,last))fail(b.name+': maks. poziom od 1 do '+last+' (ostatni próg cen).');
 }
 return data;
}
export const formBonusCost=(pool,level)=>pool.prices.find(p=>level<=p.toLevel)?.cost??null;
// levels: { idBonusu: poziom } → { idBonusu: wartość }, tylko kupione i z mechaniką.
export function formPoolValues(pool,levels){
 const out={};
 for(const b of pool.bonuses){
  const level=Math.min(b.maxLevel,levels?.[b.id]??0);
  if(level>0&&!unavailableFormBonuses.includes(b.id))out[b.id]=Math.round(level*b.step*100)/100;
 }
 return out;
}
