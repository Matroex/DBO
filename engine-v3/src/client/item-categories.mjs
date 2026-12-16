export const itemCategoryLabels={
 pvm:'Wyposażenie (PvM)',pvp:'Ekwipunek (PvP)',materials:'Materiały',quest:'Misja',usable:'Użytkowe'
};
export const planSources=new Set(['reinforcement-plans','change-scroll','addition-chip','updating-chip']);
export const equipmentSlots=['bron','opaska','kolczyki','naszyjnik','zbroja','rekawice','pas','pierscien','buty','energia','chi','symbol','stroj','esencja','scouter'];
export const isEquipmentSlot=slot=>equipmentSlots.includes(slot);

export function itemCategories(definitionId,definition){
 const slot=definition?.slot;
 if(slot==='uzytkowy'||slot==='tytul'||slot==='quest'&&definition.usable||planSources.has(definitionId))return ['usable'];
 if(slot==='quest')return ['quest'];
 if(slot==='materiał')return ['materials'];
 if(slot==='bron')return ['pvm','pvp'];
 return isEquipmentSlot(slot)?[definition.category??'pvm']:[];
}

export function fitsEquipmentSet(definitionId,definition,set){
 const category=set==='main'?'pvm':set==='pvp'?'pvp':null;
 return category!==null&&itemCategories(definitionId,definition).includes(category);
}

export function allowedItemRaces(item){
 return item?.requiredRaces??(item?.requiredRace?[item.requiredRace]:[]);
}
export function fitsItemRace(item,race){
 const races=allowedItemRaces(item);
 return !races.length||races.includes(race);
}
