// [40b] Zamknięta lista efektów technik w walkach turowych: wspólna dla serwera, kreatora i karty techniki.
// „obrażenia” i „seria ciosów” technik bojowych to kolumny tabeli poziomów (baseDamage, shots).
// Efekty działają w walkach turowych i na mapie.
// Pole: [etykieta, min, max, całkowite, domyślne]. timed: efekt trwa „Czas (tury)” postaci, której dotyczy.
/** @typedef {[string,number,number,boolean,number]} EffectField */
/** @typedef {{label:string,hint?:string,activeOnly?:boolean,passiveOnly?:boolean,timed?:boolean,offensive?:boolean,fields:Record<string,EffectField>}} EffectDef */
/** @type {EffectField} */
const turns=['Czas (tury)',1,21,true,3];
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
});
// passive: efekty włączonej przemiany. Nie ma czasu technik, więc efekty nakładane na przeciwnika mają własny,
// a cukierek także szansę (inaczej każdy cios zamieniałby przeciwnika bez końca).
/** @param {boolean} passive @returns {(EffectDef&{id:string})[]} */
export function effectList(passive){
 return Object.entries(effectDefs).filter(([,d])=>passive?!d.activeOnly:!d.passiveOnly).map(([id,d])=>({id,...d,
  fields:passive&&d.offensive?/** @type {Record<string,EffectField>} */({...id==='candy'?{chancePct:['Szansa %',1,100,false,10]}:{},...d.fields,rounds:turns}):d.fields}));
}
/** @param {string} id @param {boolean} passive */
export const effectDefaults=(id,passive)=>Object.fromEntries(Object.entries(effectList(passive).find(e=>e.id===id)?.fields??{}).map(([key,f])=>[key,f[4]]));
/** @param {{effects?:Record<string,unknown>}[]} levels */
export const usesDuration=levels=>levels.some(l=>Object.keys(l.effects??{}).some(id=>effectDefs[id]?.timed));
/** @type {Record<string,string>} */
const shortLabels={pct:'',chancePct:'szansa ',damagePct:'obrażenia na turę ',turns:'tury: ',bonusPct:'bonus ',cooldownRounds:'odnowienie (tury): ',belowHpPct:'poniżej ',returnPct:'oddaje ',weakenPct:'słabsze ciosy o ',shots:'ciosy: ',rounds:'tury: ',multiplier:'obrażenia krytyka ×'};
// Jedna linia na efekt, np. „Krwawienie: obrażenia na turę 10%”.
/** @param {Record<string,Record<string,number>>} [effects] */
export function describeEffects(effects){
 return Object.entries(effects??{}).filter(([id])=>effectDefs[id]).map(([id,values])=>{
  const text=Object.entries(values).filter(([key,n])=>key!=='multiplier'||n>1)
   .map(([key,n])=>shortLabels[key]+String(n).replace('.',',')+(/Pct|^pct$/.test(key)?'%':'')).join(', ');
  return effectDefs[id]?.label+(text?': '+text:'');
 });
}
