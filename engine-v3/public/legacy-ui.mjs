import {allowedItemRaces} from './item-categories.mjs';
import {displayNumber} from './display-number.mjs';
import {itemCategoryLabels} from './item-categories.mjs';
// Wspólne elementy interfejsu przedmiotów z gałęzi main (js/app.js): dymek przedmiotu,
// menu kontekstowe, grafika z efektem +8/+9 i opisy bonusów planów, czipów oraz znaków.
// Dane liczy serwer Engine v3 (inventory item.view); ten moduł jedynie je wyświetla.
export const QUALITY=['Pospolity','Zwyczajny','Rzadki','Epicki','Legendarny'];
const QUALITY_IDS=['common','uncommon','rare','epic','legendary'];
export const qualityIndex=id=>Math.max(0,QUALITY_IDS.indexOf(id));
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RACES={'demon-mrozu':'Demon Mrozu',nameczanin:'Nameczanin',ziemianin:'Ziemianin',saiyan:'Saiyan',human:'Ziemianin',earthling:'Ziemianin',namekian:'Nameczanin',majin:'Majin',frost:'Demon Mrozu',frostDemon:'Demon Mrozu'};
export const raceLabel=id=>RACES[id]??id;

// Definicje bonusów planów i czipów — identyczne z DBI_PLAN_STAT_DEFS w main.
const PLAN_DEFS={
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
 smithDropChancePct:['Szansa na drop materiałów kowalskich',1,10,'%']
};
for(const [k,label] of Object.entries({strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI'}))PLAN_DEFS[k+'Pct']=[label,1,10,'%'];
for(const [r,[against,from]] of Object.entries({earthling:['Ziemianinowi','Ziemianina'],namekian:['Nameczaninowi','Nameczanina'],frostDemon:['Demonowi Mrozu','Demona Mrozu'],majin:['Majinowi','Majina']})){
 PLAN_DEFS['raceDamage_'+r]=['obrażeń przeciwko '+against,1,10,'%'];
 PLAN_DEFS['raceReduction_'+r]=['redukcji obrażeń od '+from,1,10,'%'];
 PLAN_DEFS['fixed_raceDamage_'+r]=['obrażeń przeciwko '+against,1,1,'%'];
}
const AVERAGE_KEYS=['averageDamagePct','averageTechniqueDamagePct'];
const signedPercent=v=>(v<0?'−':'+')+displayNumber(Math.abs(v))+'%';
const planPvp=(key,value)=>key==='attackPair'?Math.ceil(value/2):key==='essenceAttackPair'?value:0;
export function planLabel([key,value,pvp]){
 const def=PLAN_DEFS[key];if(!def)return key+' '+displayNumber(value);
 const [label,,,unit]=def;
 if(key==='stunResistance')return label;
 if(AVERAGE_KEYS.includes(key))return signedPercent(value)+' '+label;
 if(key==='averageDamagePair')return signedPercent(value)+' średnich obrażeń / '+signedPercent(pvp)+' średnich obrażeń technik';
 if(key==='attackPair'||key==='essenceAttackPair')return `+${displayNumber(value)}–${displayNumber(pvp)} ${label}`;
 return `${['bossRespawnMinutes','upgradeMaterialDiscount','merchantDiscountPct','enemyStatsReductionPct'].includes(key)?'−':'+'}${displayNumber(value)}${unit} ${label}`;
}
// Opisy bonusów Znaków (DBI_SIGN_BONUSES w main).
const SIGN_LABELS={allStats:'+{v} do wszystkich statystyk',attackRange:'+{v}–{v} do wartości ataku',critChance:'+{v}% szansy na trafienie krytyczne',
 expBonusPct:'+{v}% zdobywanego doświadczenia',dropChancePct:'+{v}% szansy na drop przedmiotów',battleGoldBonusPct:'+{v}% złota z potworów',
 bossDamageReductionPct:'−{v}% otrzymywanych obrażeń od bossów',bossDamageBonusPct:'+{v}% zadawanych obrażeń bossom',doubleBossRewardsChance:'+{v}% szansy na podwójny łup z bossa',
 techniqueDamageBonusPct:'+{v}% obrażeń technik',pvpAttack:'+{v} do wartości ataku PvP',defense:'+{v} do obrony',
 trainingBaseBonusPercent:'+{v}% bazowej wartości treningu',upgradeChancePct:'+{v}% szansy na ulepszenie przedmiotu',spiritualPointChancePct:'+{v}% szansy na punkt rozwoju duchowego'};

export function artSource(path){
 if(typeof path!=='string'||!/^assets\/(?:items\/[A-Za-z0-9_.-]+\.(?:png|webp|jpe?g|gif)|custom\/[a-f0-9]{64}\.png)$/i.test(path))return null;
 // Poprzednia miniatura Magicznej Chmurki jest w pamięci podręcznej pod adresem bez wersji.
 const version=path==='assets/items/magiczna-chmurka.png'?'?v=2':'';
 return '/engine-art/'+path.slice(7)+version;
}
// dbiItemArt z main: obraz przedmiotu, a dla +8/+9 animowany połysk.
// Przedmioty z opcją „Otwórz”/„Użyj”/„Odblokuj”: fasolki się używa, skrzynie, sakwy i torebki otwiera, tytuły odblokowuje.
export const isOpenable=row=>!!row.definition?.usable||row.definition?.slot==='uzytkowy';
export const useVerb=row=>row.definition_id==='miniaturowe-smocze-kule'||String(row.definition_id).startsWith('zen-bean-')?'Użyj':row.definition?.slot==='tytul'?'Odblokuj':'Otwórz';
export function itemArtMarkup(row){
 const d=row?.definition??row??{},src=artSource(d.image);
 const extra=row?.definition_id==='starter-black-boots'?' dbi-white-boots-art':row?.definition_id==='starter-blue-kimono'?' dbi-white-kimono-art':'';
 const art=src?`<img class="dbi-item-image${extra}" src="${esc(src)}" alt="" draggable="false">`:esc((d.name??'').slice(0,2));
 const lvl=Number(row?.upgrade_level||0);
 if(lvl!==8&&lvl!==9)return art;
 return `<span class="dbi-enhance-glow dbi-enhance-${lvl}">${art}<i class="dbi-enhance-stars" aria-hidden="true"></i></span>`;
}
const isMaterialSlot=slot=>slot==='materiał'||slot==='quest'||slot==='uzytkowy';
export function tooltipMarkup(row,{level=1}={}){
 const d=row.definition??{},qi=qualityIndex(row.quality_id),q=QUALITY[qi],view=row.view;
 const categories=(d.categories??[]).map(id=>itemCategoryLabels[id]).filter(Boolean);
 const categoryLine=categories.length?'<div class="tip-level">'+esc(categories.join(' / '))+'</div>':'';
 const usable=!!d.usable||d.slot==='uzytkowy'||d.slot==='tytul';
 const material=d.slot==='materiał'||d.slot==='quest';
 const name=(d.name??row.definition_id)+(usable||material||d.stackable!==false?'':' +'+Number(row.upgrade_level||0));
 if(usable||material||!view){
  return `<div class="tip-name quality-text-${qi}">${esc(name)}</div>
  <div class="tip-icon">${itemArtMarkup(row)}</div>
  ${categoryLine}
  <div class="tip-description">${esc(d.description||'Przedmiot użytkowy.')}</div>
  <div class="tip-bottom"><span>${esc(row.definition_id==='pierscien-ojca'?'Przedmiot misji':row.definition_id?.startsWith('zen-bean-')?'użytkowy':d.slot==='tytul'?'tytuł':d.slot)}</span><strong class="quality-text-${qi}">${esc(q).toUpperCase()}</strong></div>`;
 }
 const s=view.stats??{},n=k=>Number(s[k])||0,stats=[];
 if(n('attackMin')||n('attackMax'))stats.push('Wartość ataku '+displayNumber(n('attackMin'))+'–'+displayNumber(n('attackMax'))+' (PvM–PvP)');
 else if(n('attack'))stats.push('Atak +'+displayNumber(n('attack')));
 if(n('techniqueAttackMin')||n('techniqueAttackMax'))stats.push('Wartość ataku technik '+displayNumber(n('techniqueAttackMin'))+'–'+displayNumber(n('techniqueAttackMax')));
 if(n('defense'))stats.push('Obrona +'+displayNumber(n('defense')));
 if(n('ki'))stats.push('KI +'+displayNumber(n('ki')));
 if(n('hp'))stats.push('Maksymalne HP +'+displayNumber(n('hp')));
 if(n('attackSpeedPct'))stats.push('Szybkość ataku +'+displayNumber(n('attackSpeedPct'))+'%');
 if(n('moveSpeedPct'))stats.push('Szybkość ruchu +'+displayNumber(n('moveSpeedPct'))+'%');
 if(n('trainingBaseBonusPercent'))stats.push('+'+displayNumber(n('trainingBaseBonusPercent'))+'% do bazowej wartości treningu');
 if(n('monsterDamageReductionPct'))stats.push('−'+displayNumber(n('monsterDamageReductionPct'))+'% otrzymywanych obrażeń w walce z potworami');
 const displayed=(view.planBonuses??[]).flatMap(entry=>entry[0]==='averageDamagePair'?[[AVERAGE_KEYS[0],entry[1],0],[AVERAGE_KEYS[1],entry[2],0]]:[entry]);
 const planLines=displayed.map(entry=>{const [key,value,pvp]=entry;const def=PLAN_DEFS[key];
  const maximum=!!def&&value===def[2]&&(key!=='attackPair'&&key!=='essenceAttackPair'||pvp===planPvp(key,value));
  return {text:planLabel(entry),maximum,negative:AVERAGE_KEYS.includes(key)&&value<0};});
 if(view.reinforced)planLines.unshift({text:'+5 do wszystkich statystyk · Plany wzmocnień',maximum:false});
 const lines=(view.signBonuses?view.signBonuses.map(b=>(SIGN_LABELS[b.key]??('+{v} '+b.key)).replaceAll('{v}',displayNumber(b.value))):stats).map(t=>`<div>${esc(t)}</div>`);
 for(const {text,maximum,negative} of planLines)lines.push(`<div style="color:${negative?'#ff626c':maximum?'#598cff':'#a7ddff'} !important">${esc(text)}</div>`);
 const required=Number(d.requiredLevel)||1,locked=level<required;
 return `<div class="tip-name quality-text-${qi}">${esc(name)}</div>
 <div class="tip-icon">${itemArtMarkup(row)}</div>
 <div class="tip-level">${locked?'Od Poziomu: ':'Poziom: '}${required}</div>
 ${categoryLine}
 ${allowedItemRaces(d).length?'<div class="tip-level">Rasa: '+esc(allowedItemRaces(d).map(raceLabel).join(', '))+'</div>':''}
 ${d.description?'<div class="tip-description">'+esc(d.description)+'</div>':''}
 <div class="tip-stats">${lines.join('')||'Brak statystyk podstawowych'}</div>
 <div class="tip-bottom"><span>${esc(d.slot)}</span><strong class="quality-text-${qi}">${esc(q).toUpperCase()}</strong></div>`;
}
export function positionPopup(el,x,y){const w=el.offsetWidth||240,h=el.offsetHeight||110;el.style.left=Math.max(8,Math.min(x+14,innerWidth-w-8))+'px';el.style.top=Math.max(8,Math.min(y+14,innerHeight-h-8))+'px';}
export function hideItemPopups(){document.getElementById('itemTooltip')?.setAttribute('hidden','');document.getElementById('itemActions')?.remove();}
let dragging=false;
export function setDragging(value){dragging=value;if(value)hideItemPopups();}
export function showTooltip(event,row,ctx={}){
 if(!row||dragging)return;
 let tip=document.getElementById('itemTooltip');
 if(!tip){tip=document.createElement('div');tip.id='itemTooltip';tip.className='item-tooltip';document.body.append(tip);}
 const d=row.definition??{};
 tip.classList.toggle('dbi-level-locked',d.stackable===false&&!d.usable&&!isMaterialSlot(d.slot)&&(ctx.level??1)<(Number(d.requiredLevel)||1));
 tip.innerHTML=tooltipMarkup(row,ctx);tip.hidden=false;positionPopup(tip,event.clientX,event.clientY);
}
// Dymek jak w main: pojawia się po najechaniu, podąża za kursorem i znika po zjechaniu.
const tooltipRows=new WeakMap();
export function bindTooltip(element,row,context=()=>({})){
 if(!row)return;
 // Element, który przetrwał przerysowanie, dostaje świeże dane bez drugiego kompletu nasłuchów.
 const bound=tooltipRows.has(element);tooltipRows.set(element,{row,context});
 if(bound)return;
 element.addEventListener('mouseenter',e=>{const t=tooltipRows.get(element);showTooltip(e,t.row,t.context());});
 element.addEventListener('mousemove',e=>{const tip=document.getElementById('itemTooltip');if(tip&&!tip.hidden)positionPopup(tip,e.clientX,e.clientY);});
 element.addEventListener('mouseleave',()=>document.getElementById('itemTooltip')?.setAttribute('hidden',''));
}
// Menu prawego przycisku (itemActions w main): Otwórz/Użyj dla przedmiotów użytkowych oraz Zniszcz.
export function itemActions(event,row,{open,destroy,equip}){
 event.preventDefault();hideItemPopups();
 const d=row.definition??{};
 const menu=document.createElement('div');menu.id='itemActions';menu.className='item-actions';
 const title=document.createElement('div');title.textContent=d.name??row.definition_id;menu.append(title);
 // Sprzęt: pierwsza opcja to „Załóż”.
 if(equip){const b=document.createElement('button');b.type='button';b.dataset.action='equip';b.textContent='Załóż';b.onclick=()=>{hideItemPopups();equip(row);};menu.append(b);}
 if(isOpenable(row)&&open){const b=document.createElement('button');b.type='button';b.dataset.action='open';b.textContent=useVerb(row);b.onclick=()=>{hideItemPopups();open(row);};menu.append(b);}
 if(destroy){const b=document.createElement('button');b.type='button';b.dataset.action='destroy';b.textContent='Zniszcz';b.onclick=()=>{hideItemPopups();destroy(row);};menu.append(b);}
 document.body.append(menu);positionPopup(menu,event.clientX,event.clientY);
}
document.addEventListener('pointerdown',event=>{const menu=document.getElementById('itemActions');if(menu&&!menu.contains(event.target))menu.remove();});
