// Pule bonusów: osobne dla przedmiotów PvP (zwoje) i Zagubiony Zwój wzmocnienia (bonusy 5-7).
// Wpis: [klucz, min, max]. Wartość stała ma min === max. Klucze i etykiety: stored-plans.mjs.
export const races=['earthling','namekian','frostDemon','majin','saiyan'];
const attrs=(min,max)=>['strength','speed','endurance','intelligence','ki'].map(k=>[k+'Pct',min,max]);
const enemyStats=(min,max)=>['Strength','Speed','Endurance','Intelligence','Ki'].map(k=>['enemy'+k+'ReductionPct',min,max]);
const damage=(min,max)=>races.map(r=>['raceDamage_'+r,min,max]);
const reduction=(min,max)=>races.map(r=>['raceReduction_'+r,min,max]);
export const pvpPools=Object.freeze({
 opaska:[...attrs(1,10),['bleedChance',1,10],['stunResistance',90,90],['defensePct',1,10],['critDamage',1,10],['defense',50,500],['hp',50,1000],...reduction(1,10),['weaponReduction',1,10]],
 naszyjnik:[...attrs(1,10),['allStatsPct',1,10],['maxHpPct',1,10],['hp',50,1000],['maxKiPct',1,10],['maxKi',10,200],['hpRegenPct',1,10],['kiRegenPct',1,10],['defense',50,500],['critChance',1,10],['critDamage',1,10],['techniqueCritChance',1,10],['techniqueCritDamage',1,10]],
 kolczyki:[...attrs(1,10),['attackValuePct',1,10],['techniqueValuePct',1,10],['critChance',1,10],['armorPenetration',1,10],['techniqueCritChance',1,10]],
 zbroja:[['maxHpPct',1,10],['defensePct',1,20],['flatAttack',1,100],['criticalDamageReduction',1,10],['techniqueReductionPct',1,10],['trainingBaseBonusPercent',1,10],...enemyStats(1,10),...reduction(1,10)],
 bron:[['attackValuePct',1,10],['critChance',1,10],['critDamage',1,10],['techniqueCritChance',1,10],['techniqueCritDamage',1,10],['techniqueValuePct',1,10],['allStatsPct',1,10],...attrs(1,10),...damage(1,10)],
 pierscien:[['critChanceReduction',1,20],['techCritChanceReduction',1,20],['trainingBaseBonusPercent',1,5],['allStatsPct',1,10],['enemyStatsReductionPct',1,10],['enemyAttackReductionPct',1,20],['enemyTechniqueAttackReductionPct',1,20],...damage(1,5)],
 pas:[['defensePct',1,10],['maxHpPct',1,10],['trainingBaseBonusPercent',1,5],['allStatsPct',1,10],['damageReductionPct',1,10],['defense',50,500],...damage(1,10),...reduction(1,10)],
 rekawice:[['upgradeChancePct',1,10],['hpRegenPct',1,10],['kiRegenPct',1,10],['defense',50,500],['attackValuePct',1,10],['armorPenetration',1,10],['damageReductionPct',1,10],['weaponReduction',1,10],...damage(1,10)],
 buty:[['maxHpPct',1,10],['allStatsPct',1,10],['critChance',1,10],['techniqueCritChance',1,10],['hp',50,1000],['maxKi',10,200],['attackValuePct',1,10],...reduction(1,10)]
});
export const pvpPool=slot=>Object.hasOwn(pvpPools,slot)?pvpPools[slot]:null;
// Czwarty element: bonus tylko dla przedmiotów PvM (nie może wypaść na zestawie PvP).
export const lostPool=Object.freeze([
 ...damage(15,15),...reduction(15,15),
 ['hp',10000,10000],['maxKi',10000,10000],['maxKiPct',20,20],['maxHpPct',20,20],['defensePct',20,20],['defense',5000,5000],
 ...attrs(20,20),['allStatsPct',20,20],['damageReductionPct',20,20],['techniqueReductionPct',20,20],
 ['critDamage',20,20],['techniqueCritDamage',20,20],['critChanceReduction',30,30],['techCritChanceReduction',30,30],
 ['critChance',15,15],['techniqueCritChance',15,15],['upgradeChancePct',15,15],
 ['expBonusPct',100,100,true],['flatAttack',2000,2000],['techniqueAttack',3000,3000],['attackValuePct',20,20],['techniqueValuePct',20,20],
 ['trainingResultPct',50,50],['trainingBaseBonusPercent',15,15],['bossDailyLimit',5,5,true],['zenkaiBoostPct',15,15],
 ['doublePvmExpPct',20,20,true],['weaponReduction',15,15],
 ['averageDamagePct',10,20],['averageTechniqueDamagePct',10,20],
 ['enemyStatsReductionPct',20,20],...enemyStats(20,20)
].map(([key,min,max,pvmOnly])=>Object.freeze({key,min,max,pvmOnly:pvmOnly===true})));
export const lostBonusSpec=key=>lostPool.find(b=>b.key===key)??null;
export const lostSlots=Object.freeze(Object.keys(pvpPools));
export const lostBonusLimit=3;
