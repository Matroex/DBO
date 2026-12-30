// Okno Smoczego Życzenia: po najechaniu życzeniem na przedmiot PvP pokazuje, co da ulepszenie.
// Używane w Ekwipunku oraz w ramce kowala (Ulepszanie i Kowalstwo), dlatego styl wstrzykuje samo.
export const WISH_ID='smocze-zyczenie';
export const statDefs = [
  ...Object.entries({armorBoostPct:'Wzmocnienie pancerza',strengthPct:'Siła',speedPct:'Szybkość',intelligencePct:'Inteligencja',mythKiPct:'KI',
    averageDamagePct:'Średnie obrażenia',averageTechniqueDamagePct:'Średnie obrażenia technik',enemyStatsReductionPct:'Redukcja statystyk przeciwnika',
    techniqueReductionPct:'Redukcja obrażeń technik',techniqueCriticalReductionPct:'Redukcja krytycznych obrażeń technik',bleedResistance:'Odporność na krwawienie',
    doubleWinPct:'Podwójna wygrana PvP',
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
    doubleAttackPct:'Szansa na podwójny atak',doubleStrongestPct:'Podwojenie najsilniejszej statystyki',doubleAllPct:'Podwojenie wszystkich statystyk',
    kiPiercePct:'Przebicie KI',angelDodgePct:'Anielski unik',destructionPct:'Wywołanie zniszczenia'
  }).map(([key,label])=>[label,[key],'%']),
  ...Object.entries({earthling:'Ziemianin',saiyan:'Saiyan',namekian:'Nameczanin',majin:'Majin',frostDemon:'Demon Mrozu'}).flatMap(([key,race])=>[
    ['Odporność · '+race,['raceReduction_'+key],'%'],['Silny przeciwko · '+race,['raceDamage_'+key],'%']
  ]),
  ['Wytrzymałość',['endurancePct'],'%'],
  ['Wartość ataku technik',['techniqueValuePct'],'%'],
  ['Dodatkowa redukcja obrażeń technik',['extraTechniqueReductionPct'],'%'],
  ['Szansa na ulepszenie przedmiotu',['upgradeChancePct'],'%'],
  ['Bazowa wartość treningu',['trainingBaseBonusPercent'],'%'],
  ['Rezultat treningu',['trainingResultPct'],'%'],
  ['Wartość ataku',['attackMin','attackMax'],'range'],
  ['Atak',['attack','physicalAttack','physicalAttackPower','attackPower'],''],
  ['Wartość ataku technik',['techniqueAttackMin','techniqueAttackMax'],'range'],
  ['Atak technik',['techniqueAttack','techniquePower'],''],
  ['Obrona',['defense'],''],
  ['Maksymalne HP',['hp','maxHp','health'],''],
  ['KI',['ki','kiPoints','maxKi','mana','maxMp'],''],
  ['Szybkość ataku',['attackSpeedPct'],'%'],
  ['Szybkość ruchu',['moveSpeedPct'],'%'],
  ['Szansa na krytyk',['critChance','criticalChance'],'%'],
  ['Obrażenia krytyczne',['critDamage','criticalDamage'],'%'],
  ['Krytyk technik',['techniqueCritChance','techCritChance'],'%'],
  ['Obrażenia krytyczne technik',['techniqueCritDamage','techCritDamage'],'%'],
  ['Przebicie pancerza',['armorPenetration','enemyArmorReduction'],'%'],
  ['Szansa na krwawienie',['bleedChance'],'%'],
  ['Szansa na ogłuszenie',['stunChance'],'%'],
  ['Szansa na unik',['dodgeChance'],'%'],
  ['Redukcja obrażeń krytycznych',['criticalDamageReduction'],'%'],
  ['Odporność na omdlenia',['stunResistance','faintResistance'],'%'],
  ['EXP',['expBonusPct','experienceBonusPct'],'%'],
  ['Podwójny drop',['doubleMobDropChance'],'%'],
  ['Podwójne nagrody bossów',['doubleBossRewardsChance'],'%'],
  ['Złoto z walk',['goldBonusPct','battleGoldBonusPct'],'%'],
  ['Redukcja obrażeń od potworów',['monsterDamageReductionPct'],'%'],
  ['Wszystkie statystyki',['allStatsPct'],'%'],
  ['Wartość ataku',['attackValuePct'],'%'],
  ['Obrona',['defensePct'],'%'],
  ['Maksymalne HP',['maxHpPct','hpPct'],'%'],
  ['Maksymalne KI',['maxKiPct'],'%'],
  ['KI',['kiPct'],'%'],
  ['Silny przeciwko wszystkim rasom',['allRaceDamagePct'],'%'],
  ['Redukcja obrażeń',['damageReductionPct'],'%'],
  ['Obrażenia technik',['techniqueDamageBonusPct'],'%'],
  ['Wszystkie statystyki',['allStats'],'']
];
const labels=statDefs;
const number=(object,key)=>Number.isFinite(Number(object?.[key]))?Number(object[key]):0;
const show=n=>Number(n).toLocaleString('pl-PL');
// Tylko wartości, które naprawdę się zmienią (średnie obrażenia i bonusy z planów nie są skalowane).
export function statChanges(current,next){
 const rows=[];
 for(const [label,keys,unit] of labels){
  const key=keys.find(k=>number(current,k)!==0||number(next,k)!==0)??keys[0];
  const read=object=>unit==='range'?show(number(object,keys[0]))+'–'+show(number(object,keys[1])):show(number(object,key))+(unit==='%'?'%':'');
  const changed=unit==='range'?keys.some(k=>number(current,k)!==number(next,k)):number(current,key)!==number(next,key);
  if(changed)rows.push({label,from:read(current),to:read(next)});
 }
 return rows;
}
function injectStyle(){
 if(document.getElementById('wishStyle'))return;
 const style=document.createElement('style');style.id='wishStyle';
 style.textContent=`#wishWindow{position:fixed;z-index:2147483000;width:min(320px,calc(100vw - 16px));padding:12px 14px;border:1px solid #c3995a;border-radius:8px;background:linear-gradient(180deg,#18314b,#0c1c30);box-shadow:0 8px 22px #000b,inset 0 0 0 1px #0a1627;color:#dbe7ef;font:13px/1.4 system-ui,sans-serif;pointer-events:none}
#wishWindow h4{margin:0 0 8px;padding-bottom:6px;color:#ffe1a4;font:700 15px Georgia,serif;background:linear-gradient(90deg,#f29a37,#95663c 50%,transparent) left bottom/100% 2px no-repeat}
#wishWindow p{margin:3px 0}#wishWindow .wish-chance{color:#8ff0a4;font-weight:700}#wishWindow .wish-level{color:#ffcb72;font:700 15px Georgia,serif}
#wishWindow ul{margin:6px 0;padding:0;list-style:none}#wishWindow li{display:flex;justify-content:space-between;gap:10px;padding:2px 0;border-bottom:1px solid #95663c55}
#wishWindow li b{color:#ffcb72;white-space:nowrap}#wishWindow .ok b{color:#8ff0a4}#wishWindow .missing b{color:#ff8f8f}
#wishWindow .wish-note{color:#ffb44f}`;
 document.head.append(style);
}
const line=(tag,text,cls)=>{const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;};
function row(name,value,state){const li=document.createElement('li'),b=document.createElement('b');if(state)li.className=state;li.append(name+' ');b.textContent=value;li.append(b);return li;}
export function createWishWindow(){
 injectStyle();
 const hide=()=>document.getElementById('wishWindow')?.remove();
 function open(entry,{gold,wishes,anchor}){
  hide();
  const box=document.createElement('div');box.id='wishWindow';box.setAttribute('role','tooltip');
  box.append(line('h4',entry.name));
  if(!entry.pvp){
   box.append(line('p','Ten przedmiot nie może się spalić, więc Smocze Życzenie nie jest potrzebne.','wish-note'));
  }else{
   box.append(line('p',show(entry.quote.chance)+'% Szansa na ulepszenie przedmiotu.','wish-chance'));
   box.append(line('p','+'+entry.level+' → +'+(entry.level+1),'wish-level'));
   const changes=statChanges(entry.preview?.current,entry.preview?.next);
   if(changes.length){const list=document.createElement('ul');for(const c of changes)list.append(row(c.label+' '+c.from+' →',c.label+' '+c.to));box.append(list);}
   // Tylko materiały potrzebne w tej próbie; przy każdym widać, ile mamy.
   const mats=document.createElement('ul');
   for(const m of entry.materials){const have=BigInt(m.available),need=BigInt(m.count);mats.append(row(m.name,show(have)+' / '+show(need),have>=need?'ok':'missing'));}
   box.append(mats);
   const cost=BigInt(entry.quote.gold),have=BigInt(gold);
   if(cost>0n){const list=document.createElement('ul');list.append(row('Koszt złota',show(have)+' / '+show(cost),have>=cost?'ok':'missing'));box.append(list);}
   box.append(line('p','Zużyjesz 1 Smocze Życzenie (masz: '+show(wishes)+'). Przedmiot się nie spali.','wish-note'));
  }
  document.body.append(box);
  const r=anchor.getBoundingClientRect(),w=box.offsetWidth,h=box.offsetHeight;
  box.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right+8<innerWidth-w?r.right+8:r.left-w-8))+'px';
  box.style.top=Math.max(8,Math.min(innerHeight-h-8,r.top))+'px';
 }
 return {open,hide};
}
