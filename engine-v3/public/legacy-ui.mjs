import {allowedItemRaces} from './item-categories.mjs';
import {baseBonusLines,isCurved} from './bonus-labels.mjs';
import {displayNumber} from './display-number.mjs';
import {kiImage,itemCategoryLabels} from './item-categories.mjs';
// Wspólne elementy interfejsu przedmiotów z gałęzi main (js/app.js): dymek przedmiotu,
// menu kontekstowe, grafika z ramką jakości i efektami od +6 i opisy bonusów planów, czipów oraz znaków.
// Dane liczy serwer Engine v3 (inventory item.view); ten moduł jedynie je wyświetla.
export const QUALITY=['Pospolity','Zwyczajny','Rzadki','Epicki','Legendarny','Mityczny','Uśpiony'];
const QUALITY_IDS=['common','uncommon','rare','epic','legendary','mythic','dormant'];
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
 smithDropChancePct:['Szansa na drop materiałów kowalskich',1,10,'%'],
 weaponReduction:['Redukcja obrażeń od broni: bicz, miecz, kij',1,10,'%'],damageReductionPct:['Redukcja obrażeń',1,10,'%'],
 critChanceReduction:['Redukcja szansy na trafienie krytyczne wroga',1,20,'%'],techCritChanceReduction:['Redukcja szansy na trafienie krytyczne technik wroga',1,20,'%'],
 enemyAttackReductionPct:['Redukcja wartości ataku wroga',1,20,'%'],enemyTechniqueAttackReductionPct:['Redukcja wartości ataku technik wroga',1,20,'%'],
 enemyStrengthReductionPct:['Redukcja siły wroga',1,10,'%'],enemySpeedReductionPct:['Redukcja szybkości wroga',1,10,'%'],enemyEnduranceReductionPct:['Redukcja wytrzymałości wroga',1,10,'%'],
 enemyIntelligenceReductionPct:['Redukcja inteligencji wroga',1,10,'%'],enemyKiReductionPct:['Redukcja KI wroga',1,10,'%'],
 flatAttack:['Wartość ataku',1,100000,''],techniqueAttack:['Wartość ataku technik',1,100000,''],zenkaiBoostPct:['Zenkai Boost',1,100,'%'],bossDailyLimit:['Dzienny limit walk z bossami',1,100,'']
};
for(const [k,label] of Object.entries({strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI'}))PLAN_DEFS[k+'Pct']=[label,1,10,'%'];
for(const [r,[against,from]] of Object.entries({earthling:['Ziemianinowi','Ziemianina'],namekian:['Nameczaninowi','Nameczanina'],frostDemon:['Demonowi Mrozu','Demona Mrozu'],majin:['Majinowi','Majina'],saiyan:['Saiyanowi','Saiyana']})){
 PLAN_DEFS['raceDamage_'+r]=['obrażeń przeciwko '+against,1,10,'%'];
 PLAN_DEFS['raceReduction_'+r]=['redukcji obrażeń od '+from,1,10,'%'];
 PLAN_DEFS['fixed_raceDamage_'+r]=['obrażeń przeciwko '+against,1,1,'%'];
}
const AVERAGE_KEYS=['averageDamagePct','averageTechniqueDamagePct'];
// Bonusy 5-7 (Zagubiony Zwój wzmocnienia): maksimum jest stałą wartością, poza średnimi obrażeniami 10–20%.
const LOST_RANGES={averageDamagePct:20,averageTechniqueDamagePct:20};
const LOST_COLORS={max:'#ff7a00',other:'#ffc27a'};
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
// Wyjątki spoza slotów sprzętu obecne w katalogu kowala.
const smithExtras=new Set(['george','george-plus','high-tower-chest']);
const gearSlots=new Set(['bron','zbroja','opaska','pas','rekawice','kolczyki','pierscien','naszyjnik','buty']);
// Przedmioty z opcją „Otwórz”/„Użyj”/„Odblokuj”: fasolki się używa, skrzynie, sakwy i torebki otwiera, tytuły odblokowuje.
export const isOpenable=row=>!!row.definition?.usable||(!['smocze-zyczenie','ki-siphon'].includes(row.definition_id)&&row.definition?.slot==='uzytkowy');
export const useVerb=row=>['podreczny-smoczy-radar','wzmocniony-radar','esencja-zenkai','sakiewka-mr-satana','kadzidlo-mistrza-roshi'].includes(row.definition_id)||row.definition_id==='miniaturowe-smocze-kule'||row.definition_id==='skrzynia-postaci'&&!row.box||String(row.definition_id).startsWith('zen-bean-')?'Użyj':row.definition?.slot==='tytul'?'Odblokuj':row.definition?.food?'Zjedz':row.definition?.read?'Przeczytaj':row.definition?.use?'Użyj':'Otwórz';
export function itemArtMarkup(row){
 const d=row?.definition??row??{},src=artSource(d.slot==='energia-ki'&&row?.quality_id?kiImage(d.image,row.quality_id):d.image);
 const extra=row?.definition_id==='starter-black-boots'?' dbi-white-boots-art':row?.definition_id==='starter-blue-kimono'?' dbi-white-kimono-art':'';
 const art=src?`<img class="dbi-item-image${extra}" src="${esc(src)}" alt="" draggable="false">`:esc((d.name??'').slice(0,2));
 const plus=d.slot==='materiał'&&d.name?.endsWith(' +')?'<i class="material-plus" aria-hidden="true">+</i>':'';
 const lvl=Number(row?.upgrade_level||0);
 // Kula ma ramkę tylko jako mityczna, bo tego stanu nie ma jeszcze we własnej grafice.
 if(d.slot!=='energia-ki'&&!(d.slot==='energia'&&row?.quality_id==='mythic')&&!gearSlots.has(d.slot)&&!smithExtras.has(row?.definition_id)&&!(row?.quality_id&&!d.slot)&&!lvl)return art+plus;
 const rim=`<i class="dbi-rim rim-${qualityIndex(row?.quality_id)}" aria-hidden="true"></i>`;
 if(!src||!Number.isInteger(lvl)||lvl<6)return art+rim+plus;
 const tier=Math.min(9,lvl);
 let seed=0;
 for(const ch of String(row?.id??row?.definition_id??src))seed=(seed*31+ch.charCodeAt(0))%4000;

 return `<span class="dbi-enhance-glow dbi-enhance-${tier}" style="--art-mask:url(${esc(src)});--phase:-${seed}ms">${art}<dbi-sparks aria-hidden="true" data-tier="${tier}" data-seed="${seed}"></dbi-sparks></span>${rim}${plus}`;
}
// Kafelek łupu (okno walki i Wieża Mocy): grafika, liczba sztuk i dymek; zaznaczony ma ramkę i ✓.
export function lootTile(item,{known,selected=false}={}){
 const name=(item.name??known?.name??item.definitionId)+(item.upgradeLevel!=null?' +'+item.upgradeLevel+' · '+QUALITY[qualityIndex(item.qualityId)]:'');
 const tile=document.createElement('button');tile.type='button';tile.className='world-loot-tile';
 tile.classList.toggle('sell-selected',selected);tile.setAttribute('aria-pressed',String(selected));
 tile.title=name+' ×'+item.quantity+(item.sellable?' · sprzedaż: '+displayNumber(item.saleGold)+' złota':'')+(item.particle?' · trafi do licznika cząsteczek':'');
 tile.setAttribute('aria-label',tile.title);
 tile.innerHTML=itemArtMarkup({definition:{...known,name,image:item.image??known?.image},definition_id:item.definitionId,quality_id:item.qualityId,upgrade_level:item.upgradeLevel});
 if(Number(item.quantity)>1){const count=document.createElement('b');count.className='world-stack-count';count.textContent='×'+item.quantity;tile.append(count);}
 return tile;
}
function baseLines(view){
 const signs=view.signBonuses??[];
 return [...signs.map(b=>(SIGN_LABELS[b.key]??('+{v} '+b.key)).replaceAll('{v}',displayNumber(b.value))),
  ...baseBonusLines(view.stats??{},displayNumber,{skip:signs.map(b=>b.key)})].map(t=>`<div class="tip-base">${esc(t)}</div>`);
}
// Trzy sloty znaków pod wszystkimi bonusami, wypełniane od lewej; bonusy pod nimi w tej samej kolejności.
function markBlock(marks){
 if(!marks)return '';
 const slots=[0,1,2].map(i=>{const m=marks[i],src=m&&artSource('assets/items/znak-'+(m.broken?'zniszczony':m.type)+'.png');return `<span class="tip-mark${m?.broken?' broken':''}">${src?`<img src="${esc(src)}" alt="">`+(m.broken?'':`<b>+${m.level}</b>`):''}</span>`;}).join('');
 return `<div class="tip-marks"><div class="tip-mark-slots">${slots}</div>${marks.map(m=>m.broken?'<div class="broken">Zniszczony znak</div>':`<div>${esc(m.name)}: ${esc(m.effect)} +${esc(displayNumber(m.percent))}%</div>`).join('')}</div>`;
}
// Blok setu pod jakością: szary; od dwóch założonych elementów aktywne pozycje na zielono.
function setLines(set){
 if(!set)return '';
 const line=(text,on)=>`<div${on?' class="on"':''}>${esc(text)}</div>`;
 return '<div class="tip-set">'+line(set.name,set.active)+set.parts.map(p=>line(p.name+(p.key?' · '+baseBonusLines({[p.key]:p.value},displayNumber)[0]+({pvp:' (PvP)',pvm:' (PvM)'}[p.where]??''):''),p.on)).join('')+'</div>';
}
const isMaterialSlot=slot=>slot==='materiał'||slot==='quest'||slot==='uzytkowy';
// Opis postaci zamkniętej w Skrzyni Postaci (liczy serwer).
const boxStats=[['strength','Siła'],['speed','Szybkość'],['endurance','Wytrzymałość'],['intelligence','Inteligencja'],['ki','KI']];
export function boxLines(box){
 const num=v=>Number(v??0).toLocaleString('pl-PL');
 return [box.name+' · '+box.race+' · poziom '+box.level,
  ...boxStats.map(([key,label])=>label+': '+num(box.stats[key])),...(box.stats.divineKi?['Boska KI: '+num(box.stats.divineKi)]:[]),
  'Założone przedmioty: '+box.worn.length,'Plecak: '+num(box.bagCells)+' / '+num(box.bagCapacity),
  'Złoto: '+num(box.wallets.gold),'Zeni: '+num(box.wallets.zeni),'Smocze Monety: '+num(box.wallets.dragon_coin),
  'Poziom Kuli: '+(box.orbLevel??'brak'),'Tytuły: '+box.titles,
  ...(box.cards?['Karty: '+box.cards.owned+'/'+box.cards.total]:[])].map(t=>'<div>'+esc(t)+'</div>').join('');
}
export function tooltipMarkup(row,{level=1}={}){
 const d=row.definition??{},qi=qualityIndex(row.quality_id),q=QUALITY[qi],view=row.view;
 if(d.slot==='energia-ki'){
  const ki=d.ki,minutes=Math.ceil((ki?.timeMs??0)/60000);
  // Licznik: pod kreską za bonusami, nad nazwą rodzaju.
  const time=ki?.timeMs==null?'':'<span>Pozostało: '+(minutes>=60?Math.floor(minutes/60)+' godz. '+minutes%60+' min':minutes+' min')+'</span>';
  return `<div class="tip-name quality-text-${qi}">${esc(d.name)}${ki?.level?' +'+ki.level:''}</div><div class="tip-icon">${itemArtMarkup(row)}</div><div class="tip-stats">${(ki?.lines??[]).map(l=>'<div>'+esc(l)+'</div>').join('')}</div><div class="tip-bottom">${time}<span>${esc(d.name)}</span><strong class="quality-text-${qi}">${q.toUpperCase()}</strong></div>`;
 }
 if(row.box)return `<div class="tip-name quality-text-${qi}">${esc(d.name)} (zapakowana)</div><div class="tip-icon">${itemArtMarkup(row)}</div><div class="tip-stats">${boxLines(row.box)}</div>`;
 const categories=(d.categories??[]).map(id=>itemCategoryLabels[id]).filter(Boolean);
 const categoryLine=categories.length?'<div class="tip-level">'+esc(categories.join(' / '))+'</div>':'';
 const usable=!!d.usable||d.slot==='uzytkowy'||d.slot==='tytul';
 const material=d.slot==='materiał'||d.slot==='quest';
 const orb=d.slot==='energia';
 const name=(d.name??row.definition_id)+(usable||material||orb||d.stackable!==false?'':' +'+Number(row.upgrade_level||0));
 if(usable||material||!view){
  return `<div class="tip-name quality-text-${qi}">${esc(name)}</div>
  <div class="tip-icon">${itemArtMarkup(row)}</div>
  ${categoryLine}
  <div class="tip-description">${esc(d.description||'Przedmiot użytkowy.')}</div>
  ${d.slot==='tytul'&&view?'<div class="tip-stats">'+baseLines(view).join('')+'</div>':''}
  <div class="tip-bottom"><span>${esc(row.definition_id==='pierscien-ojca'?'Przedmiot misji':row.definition_id?.startsWith('zen-bean-')?'użytkowy':d.slot==='tytul'?'tytuł':orb?'Kula Energii KI':d.slot)}</span><strong class="quality-text-${qi}">${esc(orb?q.replace(/y$/,'a'):q).toUpperCase()}</strong></div>`;
 }
 const displayed=(view.planBonuses??[]).flatMap(entry=>entry[0]==='averageDamagePair'?[[AVERAGE_KEYS[0],entry[1],0],[AVERAGE_KEYS[1],entry[2],0]]:[entry]);
 const planLines=displayed.map(entry=>{const [key,value,pvp]=entry;const def=PLAN_DEFS[key];
  const maximum=!!def&&value===(view.planMax?.[key]??def[2])&&(key!=='attackPair'&&key!=='essenceAttackPair'||pvp===planPvp(key,value));
  return {text:planLabel(entry),maximum,negative:AVERAGE_KEYS.includes(key)&&value<0};});
 if(view.reinforced)planLines.splice(displayed[0]?.[0]==='averageDamagePct'?2:0,0,{text:'+5 do wszystkich statystyk · Plany wzmocnień',maximum:false});
 // Bonusy samego przedmiotu są białe; bonusy z dodań niżej mają swoje kolory.
 const lines=baseLines(view);
 for(const {text,maximum,negative} of planLines)lines.push(`<div style="color:${negative?'#ff626c':maximum?'#598cff':'#a7ddff'} !important">${esc(text)}</div>`);
 // Bonusy 5-7 zawsze pod bonusami 1-4.
 for(const entry of view.lostBonuses??[]){const top=LOST_RANGES[entry[0]];lines.push(`<div class="tip-lost" style="color:${top===undefined||entry[1]>=top?LOST_COLORS.max:LOST_COLORS.other} !important">${esc(planLabel(entry))}</div>`);}
 if([...Object.keys(view.stats??{}),...[...displayed,...view.lostBonuses??[]].map(e=>e[0])].some(isCurved))lines.push('<div class="tip-base">Redukcje, przebicie i ogłuszenie sumują się z całego sprzętu i działają malejąco (ekran Statystyki).</div>');
 const required=Number(d.requiredLevel)||1,locked=level<required;
 return `<div class="tip-name quality-text-${qi}">${esc(name)}</div>
 <div class="tip-icon">${itemArtMarkup(row)}</div>
 <div class="tip-level">${locked?'Od Poziomu: ':'Poziom: '}${required}</div>
 ${categoryLine}
 ${allowedItemRaces(d).length?'<div class="tip-level">Rasa: '+esc(allowedItemRaces(d).map(raceLabel).join(', '))+'</div>':''}
 ${d.description?'<div class="tip-description">'+esc(d.description)+'</div>':''}
 <div class="tip-stats">${lines.join('')||'Brak statystyk podstawowych'}</div>${markBlock(view.marks)}
 <div class="tip-bottom"><span>${esc(d.slot)}</span><strong class="quality-text-${qi}">${esc(q).toUpperCase()}</strong></div>${setLines(view.set)}`;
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
 tip.innerHTML=tooltipMarkup(row,ctx);tip.hidden=false;
 if(tip.showPopover){tip.popover='manual';if(tip.matches(':popover-open'))tip.hidePopover();tip.showPopover();Object.assign(tip.style,{margin:'0',right:'auto',bottom:'auto'});}
 positionPopup(tip,event.clientX,event.clientY);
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
// Menu przedmiotu (prawy przycisk, na telefonie dotknięcie). count to liczba sztuk w stosie.
export function itemActions(event,row,{equip,unequip,upgrade,preview,open,sell,destroy,count=1}){
 event.preventDefault();hideItemPopups();
 const d=row.definition??{};
 const menu=document.createElement('div');menu.id='itemActions';menu.className='item-actions';
 const title=document.createElement('div');title.textContent=d.name??row.definition_id;menu.append(title);
 const add=(action,label,run)=>{const b=document.createElement('button');b.type='button';b.dataset.action=action;b.textContent=label;b.onclick=()=>{hideItemPopups();run();};menu.append(b);};
 if(equip)add('equip','Załóż',()=>equip(row));
 if(unequip)add('unequip','Zdejmij',()=>unequip(row));
 if(upgrade)add('upgrade','Ulepsz',()=>upgrade(row));
 if(preview)add('preview','Podgląd',()=>preview(row));
 if(isOpenable(row)&&open){
  // Po 5 i 10 tylko to, co daje inne przedmioty, i tylko przy wystarczającym stosie.
  if(d.multi&&useVerb(row)==='Otwórz')for(const n of [1,5,10].filter(n=>n<=count))add(n>1?'open'+n:'open','Otwórz '+n,()=>open(row,n));
  else add('open',useVerb(row),()=>open(row,1));
 }
 if(sell)add('sell','Sprzedaj',()=>sell(row));
 if(destroy)add('destroy','Zniszcz',()=>destroy(row));
 document.body.append(menu);positionPopup(menu,event.clientX,event.clientY);
}
document.addEventListener('pointerdown',event=>{const menu=document.getElementById('itemActions');if(menu&&!menu.contains(event.target))menu.remove();});

// Wspólny zegar dla widocznych ikon. Krzywa CSS ease-in-out (0.42,0,0.58,1).
const sparkEase=Float32Array.from({length:1001},(_,ms)=>{
 let lo=0,hi=1;
 for(let i=0;i<16;i++){
  const t=(lo+hi)/2;
  if(t*(1.26+t*(-.78+.52*t))<ms/1000)lo=t;else hi=t;
 }
 return lo*lo*(3-2*lo);
});
const sparkPositions=Array.from({length:6},(_,i)=>{
 const a=i*2.39-.89;
 return [Math.round(5000+3200*Math.cos(a))/10000,Math.round(5000+3200*Math.sin(a))/10000];
});
function sparkTexture(gold,diameter){
 const image=document.createElement('canvas');
 image.width=image.height=diameter;
 const ctx=image.getContext('2d');
 ctx.scale(diameter/64,diameter/64);
 const glow=ctx.createRadialGradient(32,32,0,32,32,32);
 glow.addColorStop(0,gold?'#fff5b5':'#ecf9ff');
 glow.addColorStop(.34,gold?'#ffb626a6':'#bce3ffa6');
 glow.addColorStop(1,gold?'#ffb62600':'#bce3ff00');
 ctx.fillStyle=glow;ctx.fillRect(0,0,64,64);
 ctx.translate(3.84,3.84);ctx.scale(.5632,.5632);
 ctx.fillStyle='white';ctx.fill(new Path2D('M50 0L60 39 96 50 60 60 50 100 40 60 4 50 40 39Z'));
 return image;
}
// W głównym ekwipunku przechowujemy fazy poświaty tylko dla widocznych, statycznych ikon.
const maxLayerBytes=32*1024*1024;
let usedLayerBytes=0;
function equipmentLayers(node,image){
 const {width:w,height:h}=node.ctx.canvas;
 if(!w||!h||w*h>65536||!image.naturalWidth||!image.naturalHeight)return null;
 const steps=[2,4,4,6][node.tier],bytes=w*h*(4*(steps+2)+1);
 if(usedLayerBytes+bytes>maxLayerBytes)return null;
 const layer=()=>{
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas.getContext('2d',{willReadFrequently:true});
 };
 const base=layer();
 if(!base||!('filter' in base))return null;
 const scale=Math.min(w/image.naturalWidth,h/image.naturalHeight);
 const iw=image.naturalWidth*scale,ih=image.naturalHeight*scale;
 base.imageSmoothingQuality='medium';
 base.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih);
 const frames=[];
 const ctx=layer();
 if(!ctx)return null;
 const color=node.color?'255,182,38':'188,227,255';
 for(let i=0;i<=steps;i++){
  ctx.clearRect(0,0,w,h);
  const radius=(2+i/2)*devicePixelRatio,opacity=node.power*(.58+.42*i/steps);
  ctx.filter=`drop-shadow(0 0 ${radius}px rgba(${color},${opacity}))`;
  ctx.drawImage(base.canvas,0,0);
  frames.push(new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer));
 }
 // Taki sam gradient 116° i szerokość 320% jak w dbi-polish.
 const angle=26*Math.PI/180,dx=Math.cos(angle),dy=Math.sin(angle);
 const half=(3.2*w*dx+h*dy)*.05;
 const pixels=base.getImageData(0,0,w,h),alpha=new Uint8Array(w*h);
 for(let i=0;i<alpha.length;i++)alpha[i]=pixels.data[4*i+3];
 usedLayerBytes+=bytes;
 return {bytes,frames,out:new Uint32Array(pixels.data.buffer),pixels,alpha,half:half/dx,slope:dy/dx};
}
function drawEquipment(node,phase){
 const {ctx,layers:{frames,pixels,alpha,half,slope,out}}=node;
 const index=sparkEase[Math.round(Math.abs(phase-2000)/2)]*(frames.length-1);
 const lower=Math.floor(index),mix=index-lower,prev=frames[lower],next=frames[lower+1]||prev;
 const weight=Math.round(mix*256);
 // Dwa kanały naraz. Wagi sumują się do 256, zaokrąglamy przed przesunięciem.
 const mask=0xff00ff;
 for(let i=0;i<out.length;i++){
  const p=prev[i],q=next[i];
  const rb0=p&mask,ga0=p>>>8&mask;
  const rb=((rb0<<8)+Math.imul((q&mask)-rb0,weight)+0x800080)>>>8;
  const ga=(ga0<<8)+Math.imul((q>>>8&mask)-ga0,weight)+0x800080;
  out[i]=(rb&mask)|(ga&0xff00ff00);
 }
 // Rysuj tylko piksele w obrębie przesuwającego się refleksu.
 const {width:w,height:h}=pixels;
 const center=w*(2.2*phase/3120-.6)-.5;
 const r=node.color?255:236,g=node.color?245:249,b=node.color?181:255;
 if(phase<3120)for(let y=0;y<h;y++){
  const x0=center-(y+.5-h/2)*slope;
  const end=Math.min(w,x0+half);
  for(let x=Math.max(0,Math.ceil(x0-half));x<end;x++){
   const i=y*w+x;
   if(!alpha[i])continue;
   const light=alpha[i]*node.power*.8*(1-Math.abs(x-x0)/half);
   const pixel=out[i],a=pixel>>>24,sum=a+(255-a)*light/255,f=light/sum;
   const red=pixel&255,green=(pixel>>>8)&255,blue=(pixel>>>16)&255;
   out[i]=(red+(r-red)*f+.5)|((green+(g-green)*f+.5)<<8)|((blue+(b-blue)*f+.5)<<16)|((sum+.5)<<24);
  }
 }
 ctx.putImageData(pixels,0,0);
}
if(globalThis.customElements&&!customElements.get('dbi-sparks')){
 const visible=new Set(),textures=[[],[]],reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let raf=0;
 function tick(time){
  raf=0;
  if(reduce.matches||!visible.size)return;
  // Po zmianie strony plecaka przygotowuj warstwy partiami. Reszta nadal animuje się w CSS.
  const prepareUntil=performance.now()+3;
  for(const node of visible){
   if(!node.cacheable||node.attempted||!node.size||!node.image.complete)continue;
   node.prepare();
   if(performance.now()>=prepareUntil)break;
  }
  for(const node of visible)node.draw(time);
  raf=requestAnimationFrame(tick);
 }
 function schedule(){
  if(!raf&&visible.size&&!reduce.matches)raf=requestAnimationFrame(tick);
 }
 reduce.addEventListener('change',schedule);
 const visibility=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
   if(target.isConnected&&isIntersecting){
    if(target.layers&&target.pausedAt!=null){
     target.start+=performance.now()-target.pausedAt;
     target.pausedAt=null;
    }else if(!target.layers)target.start=null;
    visible.add(target);
   }else{
    if(visible.delete(target))target.pausedAt=performance.now();
   }
   target.parentElement?.classList.toggle('dbi-offscreen',!isIntersecting);
  }
  schedule();
 });
 // Tekstura jest wspólna dla iskier tego samego koloru i rozmiaru.
 const box=globalThis.ResizeObserverEntry&&'devicePixelContentBoxSize' in ResizeObserverEntry.prototype
  ?'device-pixel-content-box':'content-box';
 const resize=new ResizeObserver(entries=>{
  for(const {target,contentRect:{width,height}} of entries){
   if(!width||!height||!target.isConnected)continue;
   const scale=devicePixelRatio;
   target.releaseLayers();
   target.ctx.canvas.width=Math.round(width*scale);
   target.ctx.canvas.height=Math.round(height*scale);
   target.size=Math.min(width*.18,15)*scale;
   const pixels=Math.max(1,Math.round(target.size));
   target.sprite=textures[target.color][pixels]??=sparkTexture(target.color,pixels);
  }
 });
 customElements.define('dbi-sparks',class extends HTMLElement{
  connectedCallback(){
   const tier=Number(this.dataset.tier)-6;
   if(!Number.isInteger(tier)||tier<0||tier>3)return;
   this.tier=tier;
   this.count=[2,4,3,6][tier];
   this.power=[.44,.77,.62,1][tier];
   this.color=tier>=2?1:0;
   const canvas=document.createElement('canvas');
   this.image=this.parentElement.querySelector('img');
   this.cacheable=Boolean(this.closest('#items,#equippedItems')&&
    this.image?.matches('img[src$=".png"]:not(.dbi-white-boots-art,.dbi-white-kimono-art)'));
   this.ctx=canvas.getContext('2d',{willReadFrequently:this.cacheable});
   if(!this.ctx)return;
   this.replaceChildren(canvas);
   this.pausedAt=null;
   resize.observe(this,{box});visibility.observe(this);
  }
  releaseLayers(){
   if(this.layers)usedLayerBytes-=this.layers.bytes;
   this.layers=null;
   this.attempted=false;
   this.parentElement?.classList.remove('dbi-cached');
  }
  disconnectedCallback(){
   this.releaseLayers();
   resize.unobserve(this);visibility.unobserve(this);visible.delete(this);
  }
  prepare(){
   this.attempted=true;
   // Przy braku obsługi filtra lub odczytu pikseli pozostaje dotychczasowy efekt CSS.
   try{this.layers=equipmentLayers(this,this.image);}catch{this.layers=null;}
   this.parentElement.classList.toggle('dbi-cached',!!this.layers);
  }
  draw(time){
   const {ctx,size,power}=this,{width,height}=ctx.canvas;
   if(!size)return;
   // Po przewinięciu wróć do fazy zatrzymanej aury. Odczyt tylko przy wejściu w widok.
   if(this.start===null&&this.layers)this.start=time-Number(this.dataset.seed);
   if(this.start===null){
    const aura=this.parentElement.querySelector('img')?.getAnimations().find(a=>a.animationName==='dbi-aura');
    this.start=time-(aura?.currentTime??0)-Number(this.dataset.seed);
   }
   if(this.layers)drawEquipment(this,(time-this.start+4000)%4000);
   else ctx.clearRect(0,0,width,height);
   for(let i=0;i<this.count;i++){
    // Cykl 2 s, kolejne iskry co 762 ms. Pod koniec (99–100%) iskra jest niewidoczna.
    const ms=(Math.round(time-this.start)+762*i+2000)%2000;
    if(ms>=1980)continue;
    const rise=ms<1000,e=sparkEase[rise?ms:Math.round((1980-ms)/.98)];
    const [x,y]=sparkPositions[i],d=size*(.1+(.45+.45*power)*e);
    ctx.globalAlpha=(.56+.44*power)*e;
    ctx.drawImage(this.sprite,x*width-d/2,y*height+(rise?1:-1)*size*.5*(1-e)-d/2,d,d);
   }
  }
 });
}
