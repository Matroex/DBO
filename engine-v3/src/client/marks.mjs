// Znaki: wzmocnienia w trzech slotach przedmiotu (nie mylić z sign_bonuses, czyli przedmiotami-znakami).
// Jedno źródło dla serwera i przeglądarki: rodzaje, dozwolone sloty i to, co można zrobić z przedmiotem.
export const markSlotCount=3;
export const markLevels=6; // +0…+5
export const markSuccessPct=50;
export const markRemnantYield=[5,9,13,17,21,25];
export const markBagId='sakwa-znakow',markRemnantsId='szczatki-znakow',markCleanerId='oczyszczacz-ekwipunku',markSiphonId='zaciagniecie-energii';

const weapon=['bron'],armour=['zbroja','buty','pas'];
const races=prefix=>['earthling','saiyan','namekian','frostDemon','majin'].map(r=>prefix+r);
export const markTypes={
 zolw:{name:'Znak Szkoły Żółwia',effect:'Atak',slots:weapon,stats:['attackValuePct']},
 kruk:{name:'Znak Szkoły Kruka',effect:'Atak technik',slots:weapon,stats:['techniqueValuePct']},
 kaio:{name:'Znak Szkoły Kaio',effect:'Obrażenia krytyczne technik',slots:weapon,stats:['techniqueCritDamage']},
 zaswiaty:{name:'Znak Szkoły Mistrza Zaświatów',effect:'Obrażenia krytyczne',slots:weapon,stats:['critDamage']},
 zniszczenie:{name:'Znak Szkoły Zniszczenia',effect:'Silny przeciwko wszystkim rasom graczy',slots:weapon,stats:['allRaceDamagePct']},
 egzekucyjny:{name:'Znak Egzekucyjny',effect:'Szansa na cios krytyczny',slots:weapon,stats:['critChance']},
 strategia:{name:'Znak Ostatecznej strategii',effect:'Przebicie pancerza',slots:weapon,stats:['armorPenetration']},
 aniol:{name:'Znak Szkoły Anioła',effect:'Odporność przeciwko wszystkim rasom graczy',slots:armour,stats:races('raceReduction_')},
 ochrona:{name:'Znak Ochrony',effect:'Obrona',slots:armour,stats:['defensePct']},
 wszechstronnosc:{name:'Znak Wszechstronności',effect:'Wszystkie statystyki',slots:armour,stats:['allStatsPct']},
 sila:{name:'Znak Wzmocnienia Siły',effect:'Siła',slots:armour,stats:['strengthPct']},
 szybkosc:{name:'Znak Wzmocnienia Szybkości',effect:'Szybkość',slots:armour,stats:['speedPct']},
 wytrzymalosc:{name:'Znak Wzmocnienia Wytrzymałości',effect:'Wytrzymałość',slots:armour,stats:['endurancePct']},
 inteligencja:{name:'Znak Wzmocnienia Inteligencji',effect:'Inteligencja',slots:armour,stats:['intelligencePct']},
 ki:{name:'Znak Wzmocnienia KI',effect:'KI',slots:armour,stats:['kiPct']},
 'ostateczna-ochrona':{name:'Znak Ostatecznej ochrony',effect:'Ochrona przed przebiciem (Wzmocnienie pancerza)',slots:armour,stats:['armorBoostPct']}
};
const markSlots=new Set([...weapon,...armour]);
export const markItemId=(type,level)=>'mark-'+type+'-'+level;
export function parseMarkItem(id){
 const m=/^mark-(.+)-([0-5])$/.exec(String(id??''));
 return m&&Object.hasOwn(markTypes,m[1])?{type:m[1],level:Number(m[2])}:null;
}
export const takesMarks=definition=>definition?.stackable===false&&markSlots.has(definition.slot);
// Zapisane znaki przedmiotu: {type,level} albo zniszczony {broken:true}.
export const storedMarks=attributes=>(Array.isArray(attributes?.marks)?attributes.marks:[])
 .filter(m=>m?.broken===true||Object.hasOwn(markTypes,m?.type??'')&&Number.isInteger(m.level)&&m.level>=0&&m.level<markLevels).slice(0,markSlotCount);
// Czy przeciągnięta rzecz zadziała na przedmiot ze slotem `definition.slot` i znakami `marks`.
export function canUseOnItem(sourceId,definition,marks){
 if(!takesMarks(definition))return false;
 if(sourceId===markCleanerId)return marks.some(m=>m.broken);
 if(sourceId===markSiphonId)return marks.some(m=>!m.broken);
 const mark=parseMarkItem(sourceId);
 return !!mark&&markTypes[mark.type].slots.includes(definition.slot)&&marks.length<markSlotCount&&!marks.some(m=>m.type===mark.type);
}
export const isMarkTool=id=>id===markCleanerId||id===markSiphonId||!!parseMarkItem(id);
