// Sety: serie przedmiotów PvP (id pvp-myth-<seria>-<miejsce>). Bonusy elementów ustawia kreator (combat_rules/item_sets).
import {bonusName,creatorBonuses} from './bonus-labels.mjs';
const four=['zbroja','rekawice','pas','buty'],five=[...four,'opaska'];
export const itemSets=Object.freeze([
 ['beerus','Set Zniszczenia',five],['whis','Set Anioła',five],['goku','Set Sportowego Gościa',four],['frieza','Set Demonów Mrozu',five],
 ['cell','Set Perfekcyjnego Androida',five],['dende','Set Wszechmogącego',four],['gogeta','Set Tańca Scalenia',four],['piccolo','Set Szatana Serduszko',five]
].map(([id,name,slots])=>Object.freeze({id,name,items:Object.freeze(slots.map(slot=>'pvp-myth-'+id+'-'+slot))})));
export const setWheres={all:'wszędzie',pvp:'PvP',pvm:'PvM'};
// Bonusy działające tylko poza pojedynkiem: miejsce działania jest na stałe PvM.
export const pvmOnlyKeys=new Set(['expBonusPct','mobExpPct','doublePvmExpPct','chipDoublePvmExpPct','bossDailyLimit','bossRespawnMinutes','bossDamageReductionPct','monsterDamageReductionPct',
 'dropChancePct','chipDropChancePct','doubleMobDropChance','doubleBossRewardsChance','mobGoldPct','battleGoldBonusPct','particleDoubleChancePct','particleTripleChancePct','kiParticlePct','smithDropChancePct',
 'dungeonEntries','battlePointsBonus','pvmAttackPct','moveSpeedPct','trainingBaseBonusPercent','chipTrainingBasePct','trainingResultPct','spiritualPointChancePct','spiritualEarnChancePct',
 'upgradeChancePct','qualityChancePct','upgradeMaterialDiscount','merchantDiscountPct','hpRegenPct','kiRegenPct']);
// Bez par ataku (wymagają przeliczenia), bonusów „stałych” (dublują zwykłe) i jeszcze niedziałających.
export const setBonusKeys=()=>Object.keys(creatorBonuses()).filter(k=>!/^fixed_|Pair$/.test(k)&&!bonusName(k).endsWith('jeszcze nie działa'));

export function validateItemSets(data){
 const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
 need(data&&typeof data==='object'&&!Array.isArray(data));
 const items=new Set(itemSets.flatMap(s=>s.items)),keys=new Set(setBonusKeys());
 for(const [id,b] of Object.entries(data)){
  need(items.has(id)&&b&&typeof b==='object'&&Object.keys(b).length===3&&keys.has(b.key));
  need(typeof b.value==='number'&&b.value>0&&b.value<=1000000);
  need(Object.hasOwn(setWheres,b.where)&&(!pvmOnlyKeys.has(b.key)||b.where==='pvm'));
 }
 return data;
}
// Od dwóch założonych elementów setu działa bonus każdego z nich. Każdy bonus osobno, żeby aliasy kluczy się nie zjadały.
export function setBonuses(rules,wornIds,mode){
 const worn=new Set(wornIds);
 return itemSets.flatMap(set=>{
  const on=set.items.filter(id=>worn.has(id));
  if(on.length<2)return [];
  return on.flatMap(id=>{const b=rules?.[id];return b&&(b.where==='all'||b.where===mode)?[{[b.key]:b.value}]:[];});
 });
}
// Blok setu w dymku; wornIds to elementy założone w zestawie PvP właściciela.
export function setView(rules,itemId,wornIds,nameOf){
 const set=itemSets.find(s=>s.items.includes(itemId));
 if(!set)return null;
 const worn=new Set(wornIds),active=set.items.filter(id=>worn.has(id)).length>=2;
 return {name:set.name,active,parts:set.items.map(id=>({name:nameOf(id)??id,on:active&&worn.has(id),...(rules?.[id]??{})}))};
}
