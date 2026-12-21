// Port of legacy itemById plan resolution; rolls are persisted server data.
import {lostBonusSpec} from './plan-pools.mjs';
const defs={
 allStatsPct:['Wszystkie statystyki',1,10,'%'],
 bleedChance:['Szansa na krwawienie',1,10,'%'],stunResistance:['Odporność na omdlenia',90,90,''],
 doubleMobDropChance:['Szansa na podwójny łup z mobów',1,10,'%'],particleDoubleChancePct:['Szansa na podwójny drop cząsteczek',1,10,'%'],particleTripleChancePct:['Szansa na potrójny drop cząsteczek',1,10,'%'],defense:['Obrona',50,500,''],
 hp:['Maksymalne HP',50,1000,''],critDamage:['Obrażenia krytyczne',1,10,'%'],
 maxHpPct:['Maksymalne HP',1,10,'%'],maxKiPct:['Maksymalne KI',1,10,'%'],
 hpRegenPct:['Regeneracja HP',1,10,'%'],kiRegenPct:['Regeneracja KI',1,10,'%'],maxKi:['Maksymalne KI',10,200,''],
 pvmAttackPct:['Wartość ataku PvM, bossowie i fabuła',1,10,'%'],attackValuePct:['Wartość ataku',1,10,'%'],
 techniqueValuePct:['Wartość ataku technik',1,10,'%'],critChance:['Szansa na trafienie krytyczne',1,10,'%'],
 armorPenetration:['Redukcja pancerza przeciwnika',1,10,'%'],defensePct:['Obrona',1,20,'%'],
 attackPair:['Wartość ataku (PvM–PvP)',1,100,''],criticalDamageReduction:['Redukcja otrzymanych obrażeń krytycznych',1,10,'%'],
 techniqueReductionPct:['Redukcja otrzymanych obrażeń technik',1,10,'%'],moveSpeedPct:['Szybkość ruchu',1,10,'%'],
 gloryBonus:['Punkty chwały z Pola Bitwy',1,10,''],spiritualPointChancePct:['Szansa na dodatkowy punkt duchowy',1,10,'%'],
 techniqueCritChance:['Szansa na trafienie krytyczne technik',1,10,'%'],techniqueCritDamage:['Obrażenia krytyczne technik',1,10,'%'],
 attackSpeedPct:['Szybkość ataku',1,20,'%'],mobExpPct:['EXP z mobów',1,20,'%'],
 doublePvmExpPct:['Szansa na podwójny EXP z PvM',1,5,'%'],trainingBaseBonusPercent:['Bazowa wartość treningu',1,5,'%'],
 bossRespawnMinutes:['Czas odrodzenia bossa',1,5,' min'],dropChancePct:['Szansa na drop przedmiotów',1,1,'%'],
 upgradeChancePct:['Szansa na ulepszenie przedmiotu',1,10,'%'],
 averageDamagePair:['Średnie obrażenia',-30,60,'%'],
 averageDamagePct:['średnich obrażeń',-30,60,'%'],
 averageTechniqueDamagePct:['średnich obrażeń technik',-30,60,'%'],
 chipDropChancePct:['Szansa na drop przedmiotów',.2,1,'%',10],
 combineChancePct:['Szansa na połączenie przedmiotu',1,10,'%'],
 qualityChancePct:['Szansa na podniesienie jakości przedmiotu',1,5,'%'],
 upgradeMaterialDiscount:['Materiał do ulepszenia',1,1,''],
 runeChancePct:['Szansa na osadzenie runy',1,10,'%'],
 merchantDiscountPct:['Ceny u handlarzy',1,10,'%'],
 chipDoublePvmExpPct:['Szansa na podwójne EXP z PvM',1,10,'%'],
 expBonusPct:['Premia do doświadczenia',1,20,'%'],
 battleGoldBonusPct:['Premia do złota z walk i mobów',1,10,'%'],
 doubleBossRewardsChance:['Szansa na podwójny łup z bossów',1,10,'%'],
 battlePointsBonus:['Dodatkowy punkt walki',1,1,''],
 chipTrainingBasePct:['Bazowa wartość treningu',1,10,'%'],
 trainingResultPct:['Premia do rezultatu treningu',1,10,'%'],
 spiritualEarnChancePct:['Szansa na punkt rozwoju duchowego',1,5,'%'],
 adventureChancePct:['Szansa na ukończenie przygody',1,10,'%'],
 dungeonEntries:['Dodatkowe wejście do dungeonu',1,1,''],
 essenceAttackPair:['Wartość ataku (PvM–PvP)',5,200,''],
 techniqueDamageBonusPct:['Obrażenia technik',1,10,'%'],
 enemyStatsReductionPct:['Statystyki przeciwnika',1,10,'%'],
 bossDamageReductionPct:['Redukcja obrażeń od bossów',1,10,'%'],
 monsterDamageReductionPct:['Redukcja obrażeń od mobów',1,10,'%'],
 mobGoldPct:['Premia do złota z mobów',1,10,'%'],
 smithDropChancePct:['Szansa na drop materiałów kowalskich',1,10,'%'],
 // Bonusy pul PvP i Zagubionego Zwoju wzmocnienia (zakresy w plan-pools.mjs).
 weaponReduction:['Redukcja obrażeń od broni: bicz, miecz, kij',1,10,'%'],
 damageReductionPct:['Redukcja obrażeń',1,10,'%'],
 critChanceReduction:['Redukcja szansy na trafienie krytyczne wroga',1,20,'%'],
 techCritChanceReduction:['Redukcja szansy na trafienie krytyczne technik wroga',1,20,'%'],
 enemyAttackReductionPct:['Redukcja wartości ataku wroga',1,20,'%'],
 enemyTechniqueAttackReductionPct:['Redukcja wartości ataku technik wroga',1,20,'%'],
 enemyStrengthReductionPct:['Redukcja siły wroga',1,10,'%'],enemySpeedReductionPct:['Redukcja szybkości wroga',1,10,'%'],
 enemyEnduranceReductionPct:['Redukcja wytrzymałości wroga',1,10,'%'],enemyIntelligenceReductionPct:['Redukcja inteligencji wroga',1,10,'%'],
 enemyKiReductionPct:['Redukcja KI wroga',1,10,'%'],
 flatAttack:['Wartość ataku',1,100000,''],techniqueAttack:['Wartość ataku technik',1,100000,''],
 zenkaiBoostPct:['Zenkai Boost',1,100,'%'],bossDailyLimit:['Dzienny limit walk z bossami',1,100,'']
};
for(const [k,label] of Object.entries({strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI'}))defs[k+'Pct']=[label,1,10,'%'];
for(const [r,[against,from]] of Object.entries({earthling:['Ziemianinowi','Ziemianina'],namekian:['Nameczaninowi','Nameczanina'],frostDemon:['Demonowi Mrozu','Demona Mrozu'],majin:['Majinowi','Majina'],saiyan:['Saiyanowi','Saiyana']})){defs['raceDamage_'+r]=['Obrażenia przeciwko '+against,1,10,'%'];defs['raceReduction_'+r]=['Redukcja obrażeń od '+from,1,10,'%'];defs['fixed_raceDamage_'+r]=['Obrażenia przeciwko '+against,1,1,'%'];}
const aliases={
    hp:['hp','maxHp','health'],maxKi:['kiPoints','maxKi','maxMp','mana','ki'],
    stunResistance:['stunResistance','faintResistance'],critChance:['critChance','criticalChance'],
    critDamage:['critDamage','criticalDamage'],techniqueCritChance:['techniqueCritChance','techCritChance'],
    techniqueCritDamage:['techniqueCritDamage','techCritDamage'],armorPenetration:['armorPenetration','enemyArmorReduction'],
    moveSpeedPct:['moveSpeedPct','moveSpeed'],attackSpeedPct:['attackSpeedPct','attackSpeed'],
    battleGoldBonusPct:['goldBonusPct','battleGoldBonusPct'],
    attackValuePct:['attackValuePct','attackBonusPct','attackPct','attackPowerPct','physicalAttackPct','bonusAttackPct']
   };
const averageKeys=['averageDamagePct','averageTechniqueDamagePct'];
const bonusSlots=new Set(['opaska','naszyjnik','kolczyki','zbroja','bron','pierscien','pas','rekawice','buty']);
export function validPair(a,b){return [a,b].every(n=>Number.isInteger(n)&&n>=-30&&n<=60)&&Math.max(a,b)>=0&&Math.max(a,b)<=5+Math.floor(55*Math.max(0,-Math.min(a,b))/30);}
const universalWeapons=new Set([
 'zaczarowany-czarny-kij','laska-mistrza-wierzy','laska-wszechmogacego','blogoslawiony-miecz',
 'pvp-240-universal','pvp-380-universal','pvp-460-universal','pvp-500-universal'
]);
export const hasFixedAverages=id=>universalWeapons.has(id);
function addRoll(item,key,value,pvp){
 if(key==='attackPair'||key==='essenceAttackPair'){item.planAttackPvm=(item.planAttackPvm??0)+value;item.planAttackPvp=(item.planAttackPvp??0)+pvp;}
 else if(key==='flatAttack'){item.planAttackPvm=(Number(item.planAttackPvm)||0)+value;item.planAttackPvp=(Number(item.planAttackPvp)||0)+value;}
 else if(key==='averageDamagePair'){item.averageDamagePct=value;item.averageTechniqueDamagePct=pvp;}
 else{const stat=key.replace(/^fixed_/,'');const names=aliases[stat]??[stat];const old=names.map(k=>item[k]).find(n=>typeof n==='number'&&Number.isFinite(n))??0;item[names[0]]=old+value;}
}
export function resolveStoredPlans(base,slot,attributes={},definitionId){
 const item={...base},stored=Array.isArray(attributes.plans)?attributes.plans.filter(Array.isArray):[];
 const fixed=slot==='bron'&&hasFixedAverages(definitionId);
 let rolls=stored;
 if(fixed){
  // Starszy egzemplarz bez zapisanej pary nie może zmieniać statystyk przy każdym odczycie.
  const values=averageKeys.map(key=>stored.find(r=>r[0]===key)?.[1]);
  const pair=validPair(...values)?values:[1,1];
  rolls=[...averageKeys.map((k,i)=>[k,pair[i],0]),...stored.filter(r=>!averageKeys.includes(r[0]))];
 }
 // Te same bonusy wpisane przedmiotowi w kreatorze działają jak wylosowane z planów.
 const paired=Number(item.attackPair)||0,essence=Number(item.essenceAttackPair)||0;
 if(paired||essence){item.planAttackPvm=paired+essence;item.planAttackPvp=Math.ceil(paired/2)+essence;}
 for(const key of Object.keys(item))if(key.startsWith('fixed_raceDamage_')){const stat=key.slice(6);item[stat]=(Number(item[stat])||0)+item[key];}
 const reinforced=attributes.reinforced===true&&['opaska','naszyjnik','kolczyki','zbroja','bron','pierscien','pas','rekawice','buty'].includes(slot);
 if(reinforced)item.allStats=(Number(item.allStats)||0)+5;
 const accepted=[];
 const seen=new Set(),separate=fixed||slot==='esencja'&&validPair(...averageKeys.map(k=>rolls.slice(0,4).find(r=>r[0]===k)?.[1]));
 for(const [key,value,pvp] of rolls){
  if(seen.size+(reinforced?1:0)>=4||!Object.hasOwn(defs,key)||seen.has(key))continue;
  const [,legacyMin,legacyMax,,scale=1]=defs[key];
  const min=averageKeys.includes(key)||key==='averageDamagePair'?legacyMin:0,max=averageKeys.includes(key)||key==='averageDamagePair'?legacyMax:1000000;
  if(typeof value!=='number'||!Number.isInteger(value*scale)||value<min||value>max||key==='attackPair'&&(!Number.isInteger(pvp)||pvp<0||pvp>500000||pvp!==Math.ceil(value/2))||key==='essenceAttackPair'&&pvp!==value)continue;
  if(averageKeys.includes(key)&&!separate||key==='averageDamagePair'&&(separate||slot!=='esencja'||!validPair(value,pvp)))continue;
  seen.add(key);accepted.push([key,value,pvp]);
  addRoll(item,key,value,pvp);
 }
 // Bonusy 5-7 z Zagubionego Zwoju wzmocnienia: osobna lista, poza limitem czterech zwykłych bonusów.
 const lostBonuses=[],lostSeen=new Set();
 if(Array.isArray(attributes.lost)&&bonusSlots.has(slot))for(const roll of attributes.lost){
  if(lostBonuses.length>=3)break;
  if(!Array.isArray(roll))continue;
  const [key,value]=roll,spec=lostBonusSpec(key);
  if(!spec||lostSeen.has(key)||typeof value!=='number'||!Number.isFinite(value)||value<0||value>1000000)continue;
  lostSeen.add(key);lostBonuses.push([key,value,0]);addRoll(item,key,value,0);
 }
 return {...item,planBonuses:accepted,lostBonuses};
}

export function planRollBounds(key){const d=Object.hasOwn(defs,key)?defs[key]:null;if(!d)throw Error('unknown_plan_bonus');return {min:d[1],max:d[2],scale:d[4]??1};}

export function planBonusCatalog(){return Object.fromEntries(Object.entries(defs).filter(([k])=>!averageKeys.includes(k)&&k!=='averageDamagePair').map(([k,d])=>[k,{label:d[0]||k,min:d[1],max:d[2],scale:d[4]??1}]));}
