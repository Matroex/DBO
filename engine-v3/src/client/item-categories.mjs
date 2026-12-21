export const itemCategoryLabels={
 'energia-ki':'Energia KI','kula-ki':'Kula Energii KI',pvm:'Wyposażenie (PvM)',pvp:'Ekwipunek (PvP)',materials:'Materiały',quest:'Misja',usable:'Użytkowe'
};
export const planSources=new Set(['reinforcement-plans','change-scroll','addition-chip','updating-chip','lost-enhancement-scroll','lost-change-stone']);
export const equipmentSlots=['bron','opaska','kolczyki','naszyjnik','zbroja','rekawice','pas','pierscien','buty','energia','chi','symbol','stroj','esencja','scouter'];
export const isEquipmentSlot=slot=>equipmentSlots.includes(slot);
// Kula Energii KI (slot „energia”) ma jedno miejsce wspólne dla PvM i PvP.
export const orbSlotKey='main:energia';
export const wornKey=(set,slot)=>slot==='energia'?orbSlotKey:set+':'+slot;

export function itemCategories(definitionId,definition){
 const slot=definition?.slot;
 if(slot==='uzytkowy'||slot==='tytul'||slot==='quest'&&definition.usable||planSources.has(definitionId))return ['usable'];
 if(slot==='energia-ki')return ['energia-ki'];
 if(slot==='energia')return ['kula-ki'];
 if(slot==='quest')return ['quest'];
 if(slot==='materiał')return ['materials'];
 return isEquipmentSlot(slot)?[definition.category??'pvm']:[];
}

export function fitsEquipmentSet(definitionId,definition,set){
 const category=set==='main'?'pvm':set==='pvp'?'pvp':null;
 if(category!==null&&definition?.slot==='energia')return true;
 return category!==null&&itemCategories(definitionId,definition).includes(category);
}

export function allowedItemRaces(item){
 return item?.requiredRaces??(item?.requiredRace?[item.requiredRace]:[]);
}
export function fitsItemRace(item,race){
 const races=allowedItemRaces(item);
 return !races.length||races.includes(race);
}

export const kiQualities=['dormant','common','uncommon','rare','epic','legendary','mythic'];
export function kiImage(image,quality){
 return image?.replace(/-(dormant|common|uncommon|rare|epic|legendary|mythic)\.webp$/, '-'+(kiQualities.includes(quality)?quality:'dormant')+'.webp');
}
