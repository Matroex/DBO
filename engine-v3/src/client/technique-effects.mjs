// [40b] Zamknięta lista efektów technik w walkach turowych: wspólna dla serwera, kreatora i karty techniki.
// „obrażenia” i „seria ciosów” technik bojowych to kolumny tabeli poziomów (baseDamage, shots).
// Efekty działają w walkach turowych i na mapie.
// Pole: [etykieta, min, max, całkowite, domyślne]. timed: efekt trwa „Czas (tury)” postaci, której dotyczy.
/** @typedef {[string,number,number,boolean,number]} EffectField */
/** @typedef {{label:string,hint?:string,activeOnly?:boolean,passiveOnly?:boolean,pvpOnly?:boolean,timed?:boolean,offensive?:boolean,fields:Record<string,EffectField>}} EffectDef */
/** @type {EffectField} */
const turns=['Czas (tury)',1,21,true,3];
/** @param {string} label @returns {EffectField} */
const bonus=label=>[label,0,1000,false,0];
/** @param {string} label @param {number} max @param {number} value @returns {Record<string,EffectField>} */
const pct=(label,max,value)=>({pct:[label,1,max,false,value]});
/** @type {Readonly<Record<string,EffectDef>>} */
export const effectDefs=Object.freeze({
 charge:{label:'Ładowanie',hint:'Ładuje się samo przez N tur, potem strzela zamiast ruchu z tej tury.',activeOnly:true,fields:{turns:['Tury ładowania',1,20,true,3]}},
 gather:{label:'Zbieranie energii',hint:'Osobny ruch w układzie; każde zebranie zwiększa obrażenia następnego użycia.',activeOnly:true,fields:{bonusPct:['Bonus za zebranie %',1,1000,false,50],cooldownRounds:['Odnowienie zbierania (tury)',0,100,true,4]}},
 series:{label:'Seria ciosów',hint:'Obrażenia zwykłego ataku dzielą się po równo na ciosy; każdy trafia, chybia i krytykuje osobno.',passiveOnly:true,fields:{shots:['Liczba ciosów',2,20,true,2]}},
 seriesBonus:{label:'Premia za cios serii',hint:'Każdy cios serii dostaje dodatkowo % całych obrażeń (10% i 4 ciosy = 140%). Działa KI to nie dotyczy.',fields:{pct:['% sumy na cios',0.1,100,false,10]}},
 crit:{label:'Krytyk',hint:'Tylko ten atak. Mnożnik 1 zostawia zwykłe obrażenia krytyka; większy działa, gdy przewyższa zwykły.',activeOnly:true,fields:{chancePct:['Szansa na krytyk +pkt proc.',1,100,false,10],multiplier:['Mnożnik obrażeń',1,10,false,1]}},
 unavoidable:{label:'Nie do uniknięcia',hint:'Omija każdy unik; tarcza i redukcja obrażeń działają.',activeOnly:true,fields:{}},
 hpCost:{label:'Koszt HP',hint:'Procent aktualnego HP; nie zabija.',activeOnly:true,fields:{pct:['% aktualnego HP',1,95,false,10]}},
 absorb:{label:'Wchłonięcie',hint:'Zabiera siłę, szybkość, wytrzymałość, inteligencję i KI i dodaje sobie. Nie nakłada się; nie działa na World Bossy.',activeOnly:true,fields:{pct:['% statystyk',1,100,false,10],rounds:['Czas (tury)',1,21,true,5]}},
 lifesteal:{label:'Kradzież życia',fields:{pct:['% zadanych obrażeń',1,100,false,20]}},
 regenHp:{label:'Regeneracja HP',timed:true,fields:{pct:['% maks. HP na turę',0.1,100,false,5]}},
 regenKi:{label:'Regeneracja KI',timed:true,fields:{pct:['% maks. KI na turę',0.1,100,false,5]}},
 drainKi:{label:'Wyssanie KI',fields:{pct:['% maks. KI przeciwnika',0.1,100,false,10]}},
 stun:{label:'Ogłuszenie',timed:true,offensive:true,fields:{chancePct:['Szansa %',1,100,false,25]}},
 bleed:{label:'Krwawienie',timed:true,offensive:true,fields:{damagePct:['% zadanych obrażeń na turę',1,100,false,10]}},
 shield:{label:'Tarcza',timed:true,fields:{pct:['Pochłania % maks. HP',1,100,false,20]}},
 guard:{label:'Redukcja obrażeń',timed:true,fields:{pct:['Redukcja %',1,90,false,20]}},
 dodge:{label:'Unik',timed:true,fields:{chancePct:['Szansa na unik %',1,90,false,20]}},
 pierce:{label:'Przebicie obrony',fields:{pct:['Pomija % obrony',1,100,false,30]}},
 boost:{label:'Premia do obrażeń',hint:'Więcej obrażeń tym atakiem, liczonych od całego ataku (baza, KI i atak).',activeOnly:true,fields:{pct:['Premia %',0,1000,false,10]}},
 execute:{label:'Dobicie',hint:'Bonus, gdy przeciwnik ma mało HP.',fields:{belowHpPct:['Poniżej % HP',1,99,false,30],bonusPct:['Bonus do obrażeń %',1,1000,false,50]}},
 counter:{label:'Kumulacja i oddanie obrażeń',hint:'Zbiera przyjęte obrażenia i po czasie je oddaje.',timed:true,offensive:true,fields:{returnPct:['Oddaje %',1,500,false,100]}},
 candy:{label:'Zamiana w cukierka',hint:'Przeciwnik traci turę, potem zadaje mniej.',timed:true,offensive:true,fields:{weakenPct:['Zadaje mniej o %',1,100,false,30]}},
 // [42a] Tylko przemiany. pvpOnly: ruch w układzie walki, w PvM nie ma czego liczyć.
 statsAll:{label:'Premia do wszystkich statystyk',passiveOnly:true,fields:pct('% statystyk',1000,20)},
 statStrongest:{label:'Premia do najsilniejszej statystyki',passiveOnly:true,fields:pct('% statystyki',1000,20)},
 statTop3:{label:'Premia do 3 najwyższych statystyk',passiveOnly:true,fields:pct('% statystyk',1000,20)},
 statsSelected:{label:'Premia do wybranych statystyk',hint:'0 = bez premii. Siła to atak, wytrzymałość to obrona.',passiveOnly:true,fields:{strengthPct:bonus('Siła %'),speedPct:bonus('Szybkość %'),endurancePct:bonus('Wytrzymałość %'),intelligencePct:bonus('Inteligencja %'),kiPct:bonus('KI %')}},
 maxHp:{label:'Większe maks. HP',passiveOnly:true,fields:pct('% maks. HP',1000,20)},
 damageBoost:{label:'Wzmocnienie obrażeń',passiveOnly:true,fields:{attackPct:['Zwykłe ataki +%',0,1000,false,20],techniquePct:['Techniki +%',0,1000,false,20]}},
 vulnerable:{label:'Większe obrażenia otrzymywane',passiveOnly:true,fields:pct('% więcej',500,25)},
 kiUpkeep:{label:'Koszt KI na turę',hint:'Gdy KI nie wystarcza, forma się kończy.',passiveOnly:true,pvpOnly:true,fields:pct('% maks. KI na turę',100,10)},
 basicSeries:{label:'Szansa na serię zwykłych ataków',hint:'Każdy cios zadaje pełne obrażenia. Ciosów: liczba bazowa + współczynnik × (siła − wytrzymałość wroga) / 10 000, najwyżej limit.',passiveOnly:true,fields:{chancePct:['Szansa %',1,100,false,20],shots:['Liczba ciosów',2,100,true,2],perTenThousand:['Ciosy za 10 000 różnicy',0,100,false,1],limit:['Limit ciosów',2,100,true,10]}},
 extraAttack:{label:'Dodatkowy zwykły atak',passiveOnly:true,fields:{chancePct:['Szansa %',1,100,false,20]}},
 revive:{label:'Powrót do życia',hint:'Raz na walkę, tylko przy aktywnej formie.',passiveOnly:true,fields:pct('Wraca z % maks. HP',100,20)},
 lockForms:{label:'Blokada innych przemian',hint:'Po włączeniu żadna inna przemiana do końca walki.',passiveOnly:true,pvpOnly:true,fields:{}},
 // [43b] Formy finalne. Boskie są ataki formy: SSJ God, SSJ Blue, SSB Kaioken, Perfect SSB i Ultra Instynkt.
 blockNonDivine:{label:'Blokada nieboskich ataków',hint:'W czasie formy ataki przeciwnika bez boskiej formy nie trafiają.',passiveOnly:true,pvpOnly:true,fields:{}},
 ramp:{label:'Premia rosnąca z każdą turą',hint:'Więcej obrażeń za każdą turę formy (3% w 10. turze = +30%).',passiveOnly:true,pvpOnly:true,fields:pct('% obrażeń za turę',100,3)},
 endRelease:{label:'Oddanie obrażeń na koniec formy',hint:'Zbiera przyjęte obrażenia i oddaje je jednym atakiem, gdy forma się kończy.',passiveOnly:true,pvpOnly:true,fields:pct('Oddaje %',500,100)},
});
// passive: efekty włączonej przemiany. Nie ma czasu technik, więc efekty nakładane na przeciwnika mają własny,
// a cukierek także szansę (inaczej każdy cios zamieniałby przeciwnika bez końca).
/** @param {boolean} passive @param {boolean} [pvm] zakładka PvM przemiany
 * @returns {(EffectDef&{id:string})[]} */
export function effectList(passive,pvm=false){
 return Object.entries(effectDefs).filter(([,d])=>passive?!d.activeOnly&&!(pvm&&d.pvpOnly):!d.passiveOnly).map(([id,d])=>({id,...d,
  fields:passive&&d.offensive?/** @type {Record<string,EffectField>} */({...id==='candy'?{chancePct:['Szansa %',1,100,false,10]}:{},...d.fields,rounds:turns}):d.fields}));
}
/** @param {string} id @param {boolean} passive */
export const effectDefaults=(id,passive)=>Object.fromEntries(Object.entries(effectList(passive).find(e=>e.id===id)?.fields??{}).map(([key,f])=>[key,f[4]]));
/** @param {{effects?:Record<string,unknown>}[]} levels */
export const usesDuration=levels=>levels.some(l=>Object.keys(l.effects??{}).some(id=>effectDefs[id]?.timed));
/** @type {Record<string,string>} */
const shortLabels={pct:'',chancePct:'szansa ',damagePct:'obrażenia na turę ',turns:'tury: ',bonusPct:'bonus ',cooldownRounds:'odnowienie (tury): ',belowHpPct:'poniżej ',returnPct:'oddaje ',weakenPct:'słabsze ciosy o ',shots:'ciosy: ',rounds:'tury: ',multiplier:'obrażenia krytyka ×',
 strengthPct:'siła +',speedPct:'szybkość +',endurancePct:'wytrzymałość +',intelligencePct:'inteligencja +',kiPct:'KI +',attackPct:'ataki +',techniquePct:'techniki +',perTenThousand:'ciosy za 10 000 różnicy: ',limit:'limit ciosów: '};
// Jedna linia na efekt, np. „Krwawienie: obrażenia na turę 10%”.
// [46b] curveK: ogłuszenie i przebicie działają malejąco, więc opis pokazuje też, ile działa.
const curvedFields=new Set(['stun.chancePct','pierce.pct']);
/** @param {Record<string,Record<string,number>>} [effects] @param {number} [curveK] */
export function describeEffects(effects,curveK){
 return Object.entries(effects??{}).filter(([id])=>effectDefs[id]).map(([id,values])=>{
  const text=Object.entries(values).filter(([key,n])=>key==='multiplier'?n>1:n!==0)
   .map(([key,n])=>shortLabels[key]+String(n).replace('.',',')+(/Pct|^pct$/.test(key)?'%':'')
    +(curveK&&curvedFields.has(id+'.'+key)?' (działa '+String(Math.round(1000*n/(n+curveK))/10).replace('.',',')+'%)':'')).join(', ');
  return effectDefs[id]?.label+(text?': '+text:'');
 });
}
