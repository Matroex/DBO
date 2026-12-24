// Bonusy przedmiotu: wspólne nazwy dla dymka i kreatora.
// Klucza spoza tej tabeli gra nie czyta, więc dymek go nie pokazuje.
const pct={
 mythKiPct:'KI',doubleWinPct:'Podwójna wygrana PvP',
    enemyCurrentHpPct:'Redukcja bieżącego HP wroga',
    enemyDefensePct:'Redukcja obrony wroga',
    drainBonusHpPct:'Szansa na wyniszczenie dodatkowego HP (−50%)',
    drainBonusKiPct:'Szansa na wyniszczenie dodatkowego KI (−50%)',
    criticalDefensePct:'Krytyczna obrona (−25% pierwszego trafienia)',
    criticalAttackPct:'Krytyczny atak (pomija redukcje po obronie)',
    agilityPct:'Zwinność (unik co 5. ataku)',
    healthBlessingPct:'Błogosławieństwo zdrowia (×2 HP)',
    freezePct:'Zmrożenie (ochrona statystyk)',
    shadowPct:'Walka z cieniem (ochrona chwały)',
    doubleAttackPct:'Szansa na dodatkowy atak podstawowy',doubleStrongestPct:'Szansa na podwojenie najsilniejszej statystyki na początku walki',
 kiPiercePct:'Przebicie KI',destructionPct:'Szansa na zniszczenie (−10% obrażeń wroga do końca walki)',angelDodgePct:'Szansa na anielski unik (2 tury)',
 doubleAllPct:'Szansa na podwojenie wszystkich statystyk na początku walki',bleedResistance:'Odporność na krwawienie',techniqueCriticalReductionPct:'Redukcja obrażeń krytycznych technik',
 allStatsPct:'Wszystkie statystyki',strengthPct:'Siła',speedPct:'Szybkość',endurancePct:'Wytrzymałość',intelligencePct:'Inteligencja',kiPct:'KI',
 maxHpPct:'Maksymalne HP',maxKiPct:'Maksymalne KI',hpRegenPct:'Regeneracja HP',kiRegenPct:'Regeneracja KI',
 attackValuePct:'Wartość ataku',pvmAttackPct:'Wartość ataku PvM, bossowie i fabuła',techniqueValuePct:'Wartość ataku technik',techniqueDamageBonusPct:'Obrażenia technik',techniqueBasePct:'Bazowy atak technik',
 averageDamagePct:'Średnie obrażenia',averageTechniqueDamagePct:'Średnie obrażenia technik',
 critChance:'Szansa na trafienie krytyczne',critDamage:'Obrażenia krytyczne',techniqueCritChance:'Szansa na trafienie krytyczne technik',techniqueCritDamage:'Obrażenia krytyczne technik',
 bleedChance:'Szansa na krwawienie',stunChance:'Szansa na ogłuszenie',stunResistance:'Odporność na omdlenia',armorPenetration:'Redukcja pancerza przeciwnika',armorBoostPct:'Wzmocnienie pancerza',defensePct:'Obrona',
 criticalDamageReduction:'Redukcja otrzymanych obrażeń krytycznych',techniqueReductionPct:'Redukcja otrzymanych obrażeń technik',extraTechniqueReductionPct:'Dodatkowa redukcja obrażeń technik',
 damageReductionPct:'Redukcja obrażeń',weaponReduction:'Redukcja obrażeń od broni: bicz, miecz, kij',
 critChanceReduction:'Redukcja szansy na trafienie krytyczne wroga',techCritChanceReduction:'Redukcja szansy na trafienie krytyczne technik wroga',
 enemyAttackReductionPct:'Redukcja wartości ataku wroga',enemyTechniqueAttackReductionPct:'Redukcja wartości ataku technik wroga',monsterDamageReductionPct:'Redukcja obrażeń od mobów',bossDamageReductionPct:'Redukcja obrażeń od bossów',bossDamageBonusPct:'Obrażenia zadawane bossom',allRaceDamagePct:'Silny przeciwko wszystkim rasom',
 enemyStatsReductionPct:'Statystyki przeciwnika',enemyStrengthReductionPct:'Siła przeciwnika',enemySpeedReductionPct:'Szybkość przeciwnika',enemyEnduranceReductionPct:'Wytrzymałość przeciwnika',enemyIntelligenceReductionPct:'Inteligencja przeciwnika',enemyKiReductionPct:'KI przeciwnika',
 attackSpeedPct:'Szybkość ataku',moveSpeedPct:'Szybkość ruchu',
 expBonusPct:'Premia do doświadczenia',mobExpPct:'EXP z mobów',doublePvmExpPct:'Szansa na podwójny EXP z PvM',chipDoublePvmExpPct:'Szansa na podwójne EXP z PvM',
 mobGoldPct:'Premia do złota z mobów',battleGoldBonusPct:'Premia do złota z walk i mobów',
 dropChancePct:'Szansa na drop przedmiotów',chipDropChancePct:'Szansa na drop przedmiotów (czip)',doubleMobDropChance:'Szansa na podwójny łup z mobów',doubleBossRewardsChance:'Szansa na podwójny łup z bossów',
 particleDoubleChancePct:'Szansa na podwójny drop cząsteczek',particleTripleChancePct:'Szansa na potrójny drop cząsteczek',kiParticlePct:'Szansa na Uśpioną cząstkę',smithDropChancePct:'Szansa na drop materiałów kowalskich',
 trainingBaseBonusPercent:'Bazowa wartość treningu',chipTrainingBasePct:'Bazowa wartość treningu (czip)',trainingResultPct:'Premia do rezultatu treningu',
 spiritualPointChancePct:'Szansa na dodatkowy punkt duchowy',spiritualEarnChancePct:'Szansa na punkt rozwoju duchowego',
 upgradeChancePct:'Szansa na ulepszenie przedmiotu',qualityChancePct:'Szansa na podniesienie jakości przedmiotu',
 techniqueDamagePct:'Premia do obrażeń technik',merchantDiscountPct:'Ceny u handlarzy'
};
// Czekają na mechanikę: kreator je proponuje z dopiskiem, dymek ich nie pokazuje. Po dodaniu mechaniki przenieść do pct.
const pending={combineChancePct:'Szansa na połączenie przedmiotu',runeChancePct:'Szansa na osadzenie runy',adventureChancePct:'Szansa na ukończenie przygody'};
const flat={
 strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',
 attackPair:'Para ataku (PvM–PvP)',essenceAttackPair:'Para ataku esencji (PvM–PvP)',
 attack:'Atak',attackMin:'Atak minimalny',attackMax:'Atak maksymalny',attackRange:'Zakres ataku',pvpAttack:'Atak PvP',
 techniqueAttack:'Atak technik',techniqueAttackMin:'Atak technik PvM',techniqueAttackMax:'Atak technik PvP',
 defense:'Obrona',hp:'HP',maxHp:'Maksymalne HP',ki:'KI',maxKi:'Maksymalne KI',allStats:'Wszystkie statystyki',
 bossRespawnMinutes:'Czas odrodzenia bossa',bossDailyLimit:'Dzienny limit walk z bossami',battlePointsBonus:'Dodatkowy punkt walki',dungeonEntries:'Dodatkowe wejście do dungeonu',
 gloryBonus:'Punkty chwały z Pola Bitwy',killGold:'Złoto za zabicie',upgradeMaterialDiscount:'Materiał do ulepszenia'
};
for(const [r,[against,from]] of Object.entries({earthling:['Ziemianinowi','Ziemianina'],namekian:['Nameczaninowi','Nameczanina'],frostDemon:['Demonowi Mrozu','Demona Mrozu'],majin:['Majinowi','Majina'],saiyan:['Saiyanowi','Saiyana']})){
 pct['raceDamage_'+r]='Obrażenia przeciwko '+against;pct['fixed_raceDamage_'+r]='Obrażenia przeciwko '+against+' (stałe)';pct['raceReduction_'+r]='Redukcja obrażeń od '+from;
}
// Inne nazwy tego samego bonusu: z jednego przedmiotu liczy się tylko pierwsza obecna.
const aliasGroups=[
 ['hp','maxHp','health'],['kiPoints','maxKi','maxMp','mana','ki'],['hpPct','maxHpPct'],['kiPct','maxKiPct'],
 ['critChance','criticalChance'],['critDamage','criticalDamage'],['techniqueCritChance','techCritChance'],['techniqueCritDamage','techCritDamage'],
 ['stunResistance','faintResistance'],['armorPenetration','enemyArmorReduction'],['attackSpeedPct','attackSpeed'],['moveSpeedPct','moveSpeed'],
 ['expBonusPct','experienceBonusPct'],['battleGoldBonusPct','goldBonusPct'],['bossDamageBonusPct','bossDamagePct'],['techniqueAttack','techniquePower'],
 ['attackValuePct','attackBonusPct','attackPct','attackPowerPct','physicalAttackPct','bonusAttackPct'],['attack','physicalAttack','physicalAttackPower','attackPower']
];
const known=key=>Object.hasOwn(pct,key)||Object.hasOwn(flat,key);
const canonical=key=>known(key)?key:aliasGroups.find(g=>g.includes(key))?.find(known)??key;
const minus=new Set(['merchantDiscountPct','bossRespawnMinutes','upgradeMaterialDiscount','enemyStatsReductionPct','enemyStrengthReductionPct','enemySpeedReductionPct','enemyEnduranceReductionPct','enemyIntelligenceReductionPct','enemyKiReductionPct']);

function definition(key){
 const k=canonical(key);
 if(Object.hasOwn(pct,k))return [pct[k],'%'];
 if(Object.hasOwn(flat,k))return [flat[k],k==='bossRespawnMinutes'?' min':''];
 return null;
}
// Nazwa na liście i przy polu w kreatorze; procentowe mają „%”. Nieznany klucz: null.
export function bonusName(key){
 if(Object.hasOwn(pending,key))return pending[key]+' (%) — jeszcze nie działa';
 const d=definition(key);
 return d?d[0]+(d[1]==='%'?' (%)':''):null;
}
export const creatorBonuses=()=>Object.fromEntries([...Object.keys(flat),...Object.keys(pct),...Object.keys(pending)].map(k=>[k,bonusName(k)]));

// Linie dymka z bonusami przedmiotu (bez bonusów z dodań). skip: klucze pokazane już inaczej (znaki).
export function baseBonusLines(stats,format,{skip=[]}={}){
 const lines=[],n=k=>Number(stats[k])||0,used=new Set(skip);
 for(const [min,max,label] of [['attackMin','attackMax','Wartość ataku'],['techniqueAttackMin','techniqueAttackMax','Wartość ataku technik']]){
  if(used.has(min)||used.has(max)||!n(min)&&!n(max))continue;
  used.add(min);used.add(max);lines.push(label+' '+format(n(min))+'–'+format(n(max))+' (PvM–PvP)');
 }
 for(const group of aliasGroups)for(const key of group.filter(k=>Object.hasOwn(stats,k)).slice(1))used.add(key);
 for(const [key,raw] of Object.entries(stats)){
  const value=Number(raw),d=definition(key);
  if(!d||!value||used.has(key))continue;
  // Para ataku: druga liczba to wartość w PvP, jak w bonusie z planów.
  if(key==='attackPair'||key==='essenceAttackPair'){lines.push('Wartość ataku (PvM–PvP) +'+format(value)+'–'+format(key==='attackPair'?Math.ceil(value/2):value));continue;}
  lines.push(d[0]+' '+((value<0)!==minus.has(canonical(key))?'−':'+')+(d[1]==='%'&&!Number.isInteger(value)?Math.abs(value).toLocaleString('pl-PL'):format(Math.abs(value)))+d[1]);
 }
 return lines;
}

// [46b] Malejące redukcje: sumują się z całego sprzętu, a działa suma/(suma+K). Silnik liczy to samo w dist/domain/combat.js.
const curved=/^(enemy\w+ReductionPct|armorPenetration|enemyArmorReduction|enemyDefensePct|enemyCurrentHpPct|stunChance|damageReductionPct|weaponReduction|raceReduction_\w+|(extraTechnique|technique|techniqueCritical|monsterDamage|bossDamage)ReductionPct|criticalDamageReduction)$/;
export const isCurved=key=>curved.test(key);
export function workingText(sum,k,format){
 const works=sum>0?100*sum/(sum+(k??100)):0;
 return format(sum)+'% (działa '+format(Math.round(works*10)/10)+'%)';
}
// Wiersze ekranu Statystyki z sum przed krzywą (snapshot.reductions).
export function reductionRows(reductions,format){
 return Object.entries(reductions?.raw??{}).map(([key,sum])=>[String(bonusName(key)??key).replace(' (%)','')+(/^(raceReduction_|weaponReduction|techniqueCriticalReductionPct)/.test(key)?' (razem z ogólną)':''),workingText(sum,reductions.k,format)]);
}
