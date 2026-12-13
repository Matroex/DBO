// Bulma z Panelu Twórcy: wspólny magazyn konta i przenośna kapsuła postaci.
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const need=ok=>{if(!ok)throw Error('invalid_storage_rules');};
const keys=(v,count)=>record(v)&&Object.keys(v).length===count;
const text=(v,max)=>typeof v==='string'&&v.length<=max;
const whole=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;

export const capsuleItemId='kapsula-cc'; // przedmiot, który dostaje gracz
export const warehousePages=4,warehouseCells=warehousePages*60,capsuleCellsMax=60;
export const defaultGreeting='Cześć! Jestem Bulma. Mogę przechować Twoje rzeczy w magazynie albo zmieścić je w kapsule.';
export const emptyStorageRules=()=>({keepers:[],
 warehousePrice:1000000,warehouseText:'Magazyn jest wspólny dla wszystkich Twoich postaci. Pierwsze otwarcie kosztuje.',
 capsulePrice:10000000,capsuleText:'Przynieś mi Specjalną Kapsułę CC i opłatę, a zrobię z niej przenośny magazyn.',
 ingredientId:'special-cc-capsule',upgradePrices:[20000000,40000000,60000000,80000000,100000000],baseSlots:30,upgradeSlots:6});

export const capsuleSlots=(rules,level)=>Math.min(capsuleCellsMax,rules.baseSlots+level*rules.upgradeSlots);

export function validateStorageRules(data){
 need(keys(data,9)&&Array.isArray(data.keepers)&&data.keepers.length<=200);
 const ids=new Set();
 for(const k of data.keepers){
  need(keys(k,3)&&typeof k.id==='string'&&/^[a-z0-9-]{1,64}$/.test(k.id)&&!ids.has(k.id));ids.add(k.id);
  need(text(k.name,80)&&k.name.trim().length>0&&text(k.greeting,500));
 }
 need(whole(data.warehousePrice,0,1e12)&&whole(data.capsulePrice,0,1e12)&&text(data.warehouseText,500)&&text(data.capsuleText,500));
 need(typeof data.ingredientId==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/i.test(data.ingredientId)&&data.ingredientId!==capsuleItemId);
 need(Array.isArray(data.upgradePrices)&&data.upgradePrices.length<=10&&data.upgradePrices.every(p=>whole(p,0,1e12)));
 need(whole(data.baseSlots,6,capsuleCellsMax)&&whole(data.upgradeSlots,1,30));
 need(data.baseSlots+data.upgradePrices.length*data.upgradeSlots<=capsuleCellsMax);
 return structuredClone(data);
}
