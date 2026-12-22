// Kreator → Mistrz Znaków: NPC, procenty poziomów, szanse Sakwy znaków i ceny.
// Bez tej definicji (stara wersja zawartości) znaki nie dają bonusów.
import {markTypes,markLevels} from '../client/marks.mjs';

const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const need=ok=>{if(!ok)throw Error('invalid_mark_rules');};
const text=(v,max)=>typeof v==='string'&&v.length<=max;
const whole=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const list=(v,ok)=>need(Array.isArray(v)&&v.length===markLevels&&v.every(ok));

export const defaultMarkGreeting='Przynieś mi szczątki znaków, a zrobię z nich Sakwę znaków. Sprzedaję też narzędzia do ekwipunku.';

export function validateMarkRules(data){
 need(record(data)&&Object.keys(data).length===7&&Array.isArray(data.keepers)&&data.keepers.length<=200);
 const ids=new Set();
 for(const k of data.keepers){
  need(record(k)&&Object.keys(k).length===3&&typeof k.id==='string'&&/^[a-z0-9-]{1,64}$/.test(k.id)&&!ids.has(k.id));ids.add(k.id);
  need(text(k.name,80)&&k.name.trim().length>0&&text(k.greeting,500));
 }
 list(data.percents,n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1000);
 list(data.levelWeights,n=>whole(n,0,1e9));
 need(data.levelWeights.some(n=>n>0));
 need(record(data.typeWeights)&&Object.keys(data.typeWeights).every(key=>Object.hasOwn(markTypes,key))&&Object.values(data.typeWeights).every(n=>whole(n,0,1e9))&&Object.values(data.typeWeights).some(n=>n>0));
 need(whole(data.bagRemnants,1,1e9)&&whole(data.cleanerPrice,0,1e12)&&whole(data.siphonPrice,0,1e12));
 return structuredClone(data);
}
// Losowanie z wagami; `roll` zwraca liczbę całkowitą z [0, n).
export function rollWeighted(weights,roll){
 let left=roll(weights.reduce((sum,[,w])=>sum+w,0));
 for(const [key,w] of weights){if(left<w)return key;left-=w;}
 throw Error('Invalid mark weights');
}
export function rollMarkFromBag(rules,roll){
 const type=rollWeighted(Object.entries(rules.typeWeights),roll);
 const level=rollWeighted(rules.levelWeights.map((w,i)=>[i,w]),roll);
 return {type,level};
}
