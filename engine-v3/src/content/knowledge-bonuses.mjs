// Baza wiedzy → Bonusy i efekty: domyślne nazwy i opisy. Bez liczb z treści (te liczy knowledge-bonus-index.mjs).
// Plik czyta też kreator w przeglądarce, dlatego nie ma importów.
import {ownValue} from '../../dist/domain/own.js';
export const bonusDepartments=Object.freeze({atak:'Atak',obrona:'Obrona',atrybuty:'Atrybuty',nagrody:'Nagrody i rozwój',pvp:'Tylko PvP',efekty:'Mikstury i ryby'});

const stacks=' Kolejne źródła mnożą się: każde tnie to, co zostało po poprzednich.';
const races=['earthling','saiyan','namekian','frostDemon','majin'];
const list=text=>text.trim().split('\n').map(line=>line.split('|'));
const enemy=(key,what)=>['enemy'+key+'ReductionPct','Redukcja '+what+' wroga','Obniża '+what+' przeciwnika na czas walki.'+stacks];
const rows={
 atak:list(`
attack|Atak|Liczbowy dodatek do wartości ataku.
attackRange|Zakres ataku|Liczbowy dodatek do ataku z osobną wartością w PvM i w PvP.
attackPair|Para ataku|Jedna wylosowana liczba: w PvM działa cała, w PvP jej połowa (zaokrąglona w górę), a na esencji tyle samo. Zakres poniżej to zakres losowania.
pvpAttack|Atak PvP|Liczbowy dodatek do ataku w walkach z graczami.
attackValuePct|Wartość ataku|Procentowo zwiększa wartość ataku.
pvmAttackPct|Wartość ataku PvM|Procentowo zwiększa atak przeciwko potworom, bossom i w fabule.
techniqueAttack|Atak technik|Liczbowy dodatek do obrażeń technik.
techniqueBasePct|Bazowy atak techniki|Zwiększa bazową siłę techniki, zanim dojdą pozostałe premie.
techniqueValuePct|Wartość ataku technik|Procentowo zwiększa wartość ataku technik.
techniqueDamageBonusPct|Obrażenia technik|Procentowo zwiększa obrażenia zadawane technikami.
averageDamagePct|Średnie obrażenia|Zmienia obrażenia zwykłych ataków. Może być ujemne.
averageTechniqueDamagePct|Średnie obrażenia technik|Zmienia obrażenia technik. Może być ujemne.
critChance|Szansa na trafienie krytyczne|Szansa, że zwykły atak trafi krytycznie.
critDamage|Obrażenia krytyczne|Zwiększa mnożnik obrażeń krytycznych zwykłych ataków.
techniqueCritChance|Szansa na krytyk technik|Szansa, że technika trafi krytycznie.
techniqueCritDamage|Obrażenia krytyczne technik|Zwiększa mnożnik obrażeń krytycznych technik.
armorPenetration|Przebicie pancerza|Pomija część obrony przeciwnika. Kolejne źródła mnożą się.
attackSpeedPct|Szybkość ataku|Skraca przerwę między atakami w walce na mapie.
bleedChance|Szansa na krwawienie|Szansa, że trafienie wywoła krwawienie zadające obrażenia w kolejnych turach.
stunChance|Szansa na ogłuszenie|Szansa, że trafienie ogłuszy przeciwnika. Zmniejsza ją jego odporność na omdlenia.
bossDamageBonusPct|Obrażenia przeciwko bossom|Procentowo zwiększa obrażenia zadawane bossom.
raceDamage|Obrażenia przeciwko rasie|Zwiększa obrażenia przeciwko postaciom i przeciwnikom wskazanej rasy.
allRaceDamagePct|Silny przeciwko wszystkim rasom|Zwiększa obrażenia w walkach z każdą rasą graczy.`),
 obrona:[
  ...list(`
defense|Obrona|Liczbowy dodatek do obrony.
defensePct|Obrona procentowa|Procentowo zwiększa obronę.
armorBoostPct|Wzmocnienie pancerza|Zmniejsza przebicie pancerza przeciwnika.
stunResistance|Odporność na omdlenia|Zmniejsza szansę, że przeciwnik Cię ogłuszy.
bleedResistance|Odporność na krwawienie|W PvP zmniejsza szansę, że przeciwnik wywoła u Ciebie krwawienie.
criticalDamageReduction|Redukcja obrażeń krytycznych|Zmniejsza obrażenia z krytycznych trafień przeciwnika.${stacks}
techniqueCriticalReductionPct|Redukcja krytyków technik|Zmniejsza obrażenia z krytycznych technik przeciwnika w PvP.
techniqueReductionPct|Redukcja obrażeń technik|Zmniejsza obrażenia otrzymywane od technik.${stacks}
extraTechniqueReductionPct|Dodatkowa redukcja technik|Osobna redukcja technik, liczona obok redukcji z inteligencji.${stacks}
damageReductionPct|Redukcja obrażeń|Zmniejsza obrażenia od ataków przeciwnika.${stacks}
weaponReduction|Redukcja obrażeń od broni|Zmniejsza obrażenia od przeciwnika z biczem, mieczem lub kijem.${stacks}
raceReduction|Redukcja obrażeń od rasy|Zmniejsza obrażenia od przeciwników wskazanej rasy.${stacks}
critChanceReduction|Mniejsza szansa na krytyk wroga|Odejmuje od szansy przeciwnika na krytyczne trafienie zwykłym atakiem.
techCritChanceReduction|Mniejsza szansa na krytyk technik wroga|Odejmuje od szansy przeciwnika na krytyczne trafienie techniką.
enemyAttackReductionPct|Redukcja ataku wroga|Obniża wartość ataku przeciwnika.${stacks}
enemyTechniqueAttackReductionPct|Redukcja ataku technik wroga|Zmniejsza obrażenia technik przeciwnika.${stacks}
monsterDamageReductionPct|Redukcja obrażeń od potworów|Zmniejsza obrażenia od potworów, także bossów. Przeciw bossom razem z redukcją od bossów zabiera najwyżej 50% obrażeń.${stacks}
bossDamageReductionPct|Redukcja obrażeń od bossów|Zmniejsza obrażenia od bossów. Razem z redukcją od potworów zabiera najwyżej 50% ich obrażeń.${stacks}
enemyStatsReductionPct|Redukcja statystyk wroga|Obniża wszystkie statystyki przeciwnika na czas walki.${stacks}`),
  enemy('Strength','siły'),enemy('Speed','szybkości'),enemy('Endurance','wytrzymałości'),enemy('Intelligence','inteligencji'),enemy('Ki','KI')
 ],
 atrybuty:list(`
strength|Siła|Liczbowy dodatek do siły, od której zależy atak.
speed|Szybkość|Liczbowy dodatek do szybkości: kolejność w walce, uniki i tempo ataków.
endurance|Wytrzymałość|Liczbowy dodatek do wytrzymałości, od której zależą HP i obrona.
intelligence|Inteligencja|Liczbowy dodatek do inteligencji, która zmniejsza obrażenia od technik.
ki|KI|Liczbowy dodatek do atrybutu KI, który wzmacnia techniki.
allStats|Wszystkie statystyki (liczba)|Liczbowy dodatek do wszystkich pięciu statystyk.
allStatsPct|Wszystkie statystyki|Procentowo zwiększa wszystkie pięć statystyk.
strengthPct|Siła procentowa|Procentowo zwiększa siłę.
speedPct|Szybkość procentowa|Procentowo zwiększa szybkość.
endurancePct|Wytrzymałość procentowa|Procentowo zwiększa wytrzymałość.
intelligencePct|Inteligencja procentowa|Procentowo zwiększa inteligencję.
kiPct|KI procentowe|Procentowo zwiększa atrybut KI.
mythKiPct|KI mityczne|Dodatkowy procent do atrybutu KI, sumuje się z pozostałymi.
hp|Maksymalne HP|Liczbowy dodatek do maksymalnego HP.
maxHpPct|Maksymalne HP procentowo|Procentowo zwiększa maksymalne HP.
maxKi|Maksymalne KI|Liczbowy dodatek do maksymalnego KI.
maxKiPct|Maksymalne KI procentowo|Procentowo zwiększa maksymalne KI.
hpRegenPct|Regeneracja HP|Przyspiesza odnawianie HP.
kiRegenPct|Regeneracja KI|Przyspiesza odnawianie KI.
moveSpeedPct|Szybkość ruchu|Przyspiesza chodzenie po mapie i skraca czas podróży.`),
 nagrody:list(`
expBonusPct|Premia do doświadczenia|Zwiększa doświadczenie zdobywane z potworów.
mobExpPct|EXP z mobów|Zwiększa doświadczenie ze zwykłych potworów.
doublePvmExpPct|Szansa na podwójne EXP|Szansa na podwojenie doświadczenia z walki z potworem.
chipDoublePvmExpPct|Szansa na podwójne EXP (czip)|Czipowa szansa na podwojenie doświadczenia, sumuje się z pozostałymi.
mobGoldPct|Złoto z mobów|Zwiększa złoto ze zwykłych potworów.
battleGoldBonusPct|Złoto z walk i mobów|Zwiększa złoto zdobywane z walk i potworów.
killGold|Złoto za zabicie|Stała liczba złota dokładana za każde pokonanie.
dropChancePct|Szansa na drop|Zwiększa szansę, że z potwora wypadnie przedmiot.
chipDropChancePct|Szansa na drop (czip)|Czipowa premia do szansy na przedmiot z potwora.
doubleMobDropChance|Podwójny łup z mobów|Szansa na podwojenie łupu ze zwykłego potwora.
doubleBossRewardsChance|Podwójny łup z bossów|Szansa na podwojenie łupu z bossa.
particleDoubleChancePct|Podwójne cząsteczki|Szansa na podwojenie zdobytych cząsteczek.
particleTripleChancePct|Potrójne cząsteczki|Szansa na potrojenie zdobytych cząsteczek.
kiParticlePct|Szansa na Uśpioną cząstkę|Zwiększa szansę na Uśpioną cząstkę KI.
smithDropChancePct|Drop materiałów kowalskich|Zwiększa szansę na materiały kowalskie.
trainingBaseBonusPercent|Bazowa wartość treningu|Zwiększa bazę, od której liczy się trening.
chipTrainingBasePct|Bazowa wartość treningu (czip)|Czipowa premia do bazy treningu.
trainingResultPct|Wynik treningu|Zwiększa końcowy wynik treningu.
spiritualPointChancePct|Dodatkowy punkt duchowy|Szansa na dodatkowy punkt Rozwoju Duchowego.
spiritualEarnChancePct|Punkt Rozwoju Duchowego|Zwiększa szansę na zdobycie punktu Rozwoju Duchowego.
upgradeChancePct|Szansa na ulepszenie|Zwiększa szansę udanego ulepszenia u kowala.
qualityChancePct|Szansa na podniesienie jakości|Zwiększa szansę udanego podniesienia jakości u kowala.
upgradeMaterialDiscount|Mniej materiału do ulepszenia|Zmniejsza liczbę materiałów potrzebnych do ulepszenia.
merchantDiscountPct|Tańsze zakupy|Obniża ceny u handlarzy.
bossRespawnMinutes|Krótsze odnowienie bossa|Skraca czas, po którym można znów walczyć z bossem.
bossDailyLimit|Więcej walk z bossami|Zwiększa dzienny limit walk z bossami.
battlePointsBonus|Dodatkowy punkt walki|Daje dodatkowy punkt walki za pokonanie przeciwnika.
dungeonEntries|Dodatkowe wejście do dungeonu|Zwiększa dzienny limit wejść do dungeonu.
gloryBonus|Punkty chwały|Daje dodatkowe punkty chwały za wygraną na Polu Bitwy.
zenkaiBoostPct|Zenkai Boost|Zwiększa przyrost statystyki z Zenkai Boost.
orbExpPct|EXP Kuli|Kula Energii KI zdobywa doświadczenie szybciej.
combineChancePct|Szansa na połączenie przedmiotu|Ten bonus jeszcze nie działa w grze.
runeChancePct|Szansa na osadzenie runy|Ten bonus jeszcze nie działa w grze.
adventureChancePct|Szansa na ukończenie przygody|Ten bonus jeszcze nie działa w grze.`),
 pvp:list(`
doubleAttackPct|Dodatkowy atak|Szansa na drugi zwykły atak w tej samej turze.
doubleAllPct|Podwojenie statystyk|Szansa na początku walki na podwojenie wszystkich statystyk.
doubleStrongestPct|Podwojenie najsilniejszej statystyki|Szansa na początku walki na podwojenie najwyższej statystyki.
doubleWinPct|Podwójna wygrana|Szansa, że wygrany pojedynek liczy się podwójnie.
kiPiercePct|Przebicie KI|Zmniejsza redukcję, jaką inteligencja przeciwnika daje przeciw Twoim technikom.
destructionPct|Zniszczenie|Szansa po trafieniu, że przeciwnik do końca walki zadaje o 10% mniej obrażeń.
angelDodgePct|Anielski unik|Szansa przy otrzymanym ataku, że przez 2 tury unikniesz wszystkiego.
agilityPct|Zwinność|Szansa na początku walki, że unikniesz co piątego ataku.
healthBlessingPct|Błogosławieństwo zdrowia|Szansa na początku walki na podwojenie HP.
criticalDefensePct|Krytyczna obrona|Szansa, że pierwsze otrzymane trafienie będzie słabsze o 25%.
criticalAttackPct|Krytyczny atak|Szansa, że atak pominie redukcje obrażeń przeciwnika.
freezePct|Zmrożenie|Szansa na początku walki, że przeciwnik nie obniży Twoich statystyk.
shadowPct|Walka z cieniem|Szansa, że przy przegranej nie stracisz punktów chwały.
enemyCurrentHpPct|Redukcja bieżącego HP wroga|Przeciwnik zaczyna walkę z mniejszą ilością HP. Kolejne źródła mnożą się.
enemyDefensePct|Redukcja obrony wroga|Obniża obronę przeciwnika. Kolejne źródła mnożą się.
drainBonusHpPct|Wyniszczenie dodatkowego HP|Szansa, że przeciwnik straci połowę HP ponad swoją podstawę.
drainBonusKiPct|Wyniszczenie dodatkowego KI|Szansa, że przeciwnik straci połowę KI ponad swoją podstawę.`)
};
// Inne nazwy tego samego wpisu (rodziny ras, zakresy PvM–PvP, starsze klucze przedmiotów).
export const bonusAliases=Object.freeze({
 attackMin:'attackRange',attackMax:'attackRange',essenceAttackPair:'attackPair',flatAttack:'attack',
 physicalAttack:'attack',physicalAttackPower:'attack',attackPower:'attack',
 attackBonusPct:'attackValuePct',attackPct:'attackValuePct',attackPowerPct:'attackValuePct',physicalAttackPct:'attackValuePct',bonusAttackPct:'attackValuePct',
 techniquePower:'techniqueAttack',techniqueAttackMin:'techniqueAttack',techniqueAttackMax:'techniqueAttack',techniqueDamagePct:'techniqueDamageBonusPct',
 maxHp:'hp',health:'hp',hpPct:'maxHpPct',kiPoints:'maxKi',maxMp:'maxKi',mana:'maxKi',
 criticalChance:'critChance',criticalDamage:'critDamage',techCritChance:'techniqueCritChance',techCritDamage:'techniqueCritDamage',
 faintResistance:'stunResistance',enemyArmorReduction:'armorPenetration',attackSpeed:'attackSpeedPct',moveSpeed:'moveSpeedPct',
 experienceBonusPct:'expBonusPct',goldBonusPct:'battleGoldBonusPct',bossDamagePct:'bossDamageBonusPct',
 ...Object.fromEntries(races.flatMap(r=>[['raceDamage_'+r,'raceDamage'],['fixed_raceDamage_'+r,'raceDamage'],['raceReduction_'+r,'raceReduction']]))
});

export const beanIds=['zen-bean-red','zen-bean-blue','zen-bean-green','zen-bean-purple'];
export const boostIds=['podreczny-smoczy-radar','esencja-zenkai','sakiewka-mr-satana','kadzidlo-mistrza-roshi','wzmocniony-radar'];
export const premiumIds=['buty-odrzutowe','kula-doswiadczenia','smoczy-radar-precyzyjny','umowa-handlarza','wzmocnienie-gildii'];
// Nazwa efektu to domyślnie nazwa przedmiotu z treści; tu jest tylko opis działania.
const effect=(item,text)=>({id:'effect:'+item,dept:'efekty',item,name:'',text});
const effects=fishIds=>[
 effect('zen-bean-red','Od razu odnawia część HP, w walce i poza nią.'),
 effect('zen-bean-blue','Od razu odnawia część KI, w walce i poza nią.'),
 effect('zen-bean-green','Na pewien czas przyspiesza ataki.'),
 effect('zen-bean-purple','Na pewien czas przyspiesza ruch po mapie.'),
 ...fishIds.map(id=>effect(id,'Smażona ryba. Po zjedzeniu daje czasowy bonus, a kolejna wydłuża jego czas.')),
 ...boostIds.map(id=>effect(id,'Czasowe wzmocnienie ze sklepu Smoczych Monet. Kolejne użycie wydłuża czas.')),
 ...premiumIds.map(id=>effect(id,'Długie wzmocnienie z Premium. Kolejne użycie dokleja czas na końcu.')),
 effect('magiczna-fasolka','Pozwala znów walczyć z bossami bez czekania.'),
 effect('zapomnienie-wyniesienia','Cofa wyniesienie techniki, żeby można było wybrać od nowa.'),
 effect('miniaturowy-cofacz-czasu','Cofa dzisiejsze czytanie ksiąg technik, więc można czytać dalej.')
];
export const bonusDefaults=Object.freeze(Object.entries(rows).flatMap(([dept,entries])=>entries.map(([id,name,text])=>Object.freeze({id,dept,name,text}))));
// Nazwa efektu bez czasu z przedmiotu: ten sam efekt ma warianty 7, 14 i 30 dni.
export const effectName=name=>name.replace(/\s*\(\d+ dni\)$/,'');
export const bonusIdOf=key=>ownValue(bonusAliases,key)??key;
// Domyślne wpisy z nadpisaniami z kreatora: nazwa, opis, ukrycie i kolejność.
export function knowledgeEntries(settings={},fishIds=[]){
 const changes=settings.bonuses??{},order=new Map((settings.order??[]).map((id,i)=>[id,i]));
 const place=e=>order.get(e.id)??order.size;
 return [...bonusDefaults,...effects(fishIds)].map(e=>{const c=ownValue(changes,e.id)??{};return {...e,name:c.name?.trim()||e.name,text:c.text?.trim()||e.text,hidden:c.hidden===true};})
  .sort((a,b)=>place(a)-place(b));
}
