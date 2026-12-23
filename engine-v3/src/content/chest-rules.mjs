// Szkatułki i klucze [47a]: ukryty drop i losowana zawartość. Edycja: Kreator → Szkatułki i klucze.
import {rollLoot} from '../../dist/domain/loot.js';
import {revisionDefinitions} from './content-cache.mjs';

export const chestRuleId='chest_rules';
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
const id=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(v);
const whole=(v,max)=>Number.isSafeInteger(v)&&v>=1&&v<=max;
const chance=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;

function validatePool(pool,min){
 need(Array.isArray(pool)&&pool.length>=min&&pool.length<=1000);
 const seen=new Set();
 for(const row of pool){
  need(record(row)&&Object.keys(row).every(k=>['itemId','quantity','weight','qualityId'].includes(k)));
  need(id(row.itemId)&&whole(row.quantity,1000000)&&whole(row.weight,1e9)&&(row.qualityId===undefined||id(row.qualityId)));
  const key=row.itemId+'|'+(row.qualityId??'');need(!seen.has(key));seen.add(key);
 }
}
export function validateChestRules(data){
 need(record(data)&&Object.keys(data).every(k=>['chests','bossChests'].includes(k))&&Array.isArray(data.chests)&&data.chests.length<=50);
 const used=new Set();
 for(const c of data.chests){
  need(record(c)&&Object.keys(c).length===5&&id(c.chestId)&&id(c.keyId)&&chance(c.chestChancePct)&&chance(c.keyChancePct));
  // Klucz pasuje tylko do jednej szkatułki.
  for(const item of [c.chestId,c.keyId]){need(!used.has(item));used.add(item);}
  validatePool(c.pool,1);
 }
 // [53a] Skrzynie bossów: bez klucza; pusta pula jest dozwolona i oznacza, że nie da się jej otworzyć.
 need(data.bossChests===undefined||Array.isArray(data.bossChests)&&data.bossChests.length<=200);
 for(const c of data.bossChests??[]){
  need(record(c)&&Object.keys(c).length===4&&id(c.chestId)&&chance(c.chancePct)&&!used.has(c.chestId));
  used.add(c.chestId);
  need(Array.isArray(c.bosses)&&c.bosses.length<=100&&c.bosses.every(id)&&new Set(c.bosses).size===c.bosses.length);
  validatePool(c.pool,0);
 }
 return structuredClone(data);
}
export function chestReferenceIssues(rules,items){
 const issues=[],add=(code,target)=>issues.push({code,target});
 for(const c of [...rules.chests,...rules.bossChests??[]]){
  for(const item of c.keyId?[c.chestId,c.keyId]:[c.chestId])if(!items.has(item))add('missing_chest_item',item);
  for(const row of c.pool){
   const qualities=items.get(row.itemId)?.qualityIds;
   if(!qualities||row.qualityId&&!qualities.includes(row.qualityId))add('missing_chest_reward',row.itemId);
  }
 }
 return issues;
}
// Przypięte rewizje sprzed [47a] nie mają tej definicji. Publikacja ją zwalidowała, więc tu tylko czytamy.
export async function loadChestRules(c,revisionId){
 return (await revisionDefinitions(c,revisionId,'combat_rules',[chestRuleId])).get(chestRuleId)??null;
}
// Ukryty drop: bez progu poziomu, a zwiększa go wyłącznie Precyzyjny Smoczy Radar (hiddenPct).
export function rollChestDrops(rules,hiddenPct,random){
 if(!rules)return [];
 const rows=rules.chests.flatMap(c=>[{itemId:c.chestId,quantity:1,chancePct:c.chestChancePct},{itemId:c.keyId,quantity:1,chancePct:c.keyChancePct}]);
 return rollLoot(rows,{gearPct:0,chipPct:0,spiritPct:0,doublePct:0,relativePct:hiddenPct},random);
}
// [53a] Zwycięstwo nad bossem: stała szansa skrzyni, żadne premie do dropu jej nie zmieniają.
export const rollBossChests=(rules,bossId,random)=>(rules?.bossChests??[])
 .filter(c=>c.bosses.includes(bossId)&&random()*100<c.chancePct).map(c=>({itemId:c.chestId,quantity:1}));
// Jedna pozycja z puli; `roll(n)` zwraca liczbę całkowitą z [0, n).
export function drawFromPool(pool,roll){
 let left=roll(pool.reduce((sum,row)=>sum+row.weight,0));
 for(const row of pool){if(left<row.weight)return row;left-=row.weight;}
 throw Error('Invalid chest weights');
}
