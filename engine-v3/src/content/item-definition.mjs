import {validateBonusMap} from '../../dist/domain/equipment-bonuses.js';
import {kiQualities,equipmentSlots,isEquipmentSlot} from '../client/item-categories.mjs';
import {validateGrowth} from '../../dist/domain/item-scaling.js';
export {isEquipmentSlot};
export const qualityOrder=['common','uncommon','rare','epic','legendary'];
export const itemSlots=[...equipmentSlots,'energia-ki','materiał','uzytkowy','quest','tytul','wedka'];
// Energie KI mają stan „uśpiony”, a Kula Energii KI dochodzi do mitycznej.
const slotQualities=(slot,category)=>slot==='energia-ki'?kiQualities:slot==='energia'||category==='pvp'?[...qualityOrder,'mythic']:qualityOrder;
export function validateItemDefinition(d){
 const need=v=>{if(!v)throw Error('invalid_content_definition');};
 need(d&&typeof d==='object'&&!Array.isArray(d));
 need(typeof d.name==='string'&&d.name.trim()&&d.name.length<=200);
 need(typeof d.slot==='string'&&d.slot.length<=64&&/^[\p{L}0-9_-]+$/u.test(d.slot));
 need(typeof d.stackable==='boolean');
 need(d.category===undefined||isEquipmentSlot(d.slot)&&d.stackable===false&&['pvm','pvp'].includes(d.category));
 need(d.retired===undefined||typeof d.retired==='boolean');
 need(d.sell===undefined||Number.isSafeInteger(d.sell)&&d.sell>=0);
 need(d.sellable===undefined||typeof d.sellable==='boolean');
 need(d.tradeable===undefined||typeof d.tradeable==='boolean');
 need(d.requiredLevel===undefined||Number.isSafeInteger(d.requiredLevel)&&d.requiredLevel>=1&&d.requiredLevel<=2147483647);
 need(d.requiredRace==null||typeof d.requiredRace==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/.test(d.requiredRace));
 if(d.requiredRaces!==undefined)need(d.requiredRace==null&&Array.isArray(d.requiredRaces)&&d.requiredRaces.length>0&&new Set(d.requiredRaces).size===d.requiredRaces.length&&d.requiredRaces.every(r=>typeof r==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/.test(r)));
 const order=slotQualities(d.slot,d.category);
 need(Array.isArray(d.qualityIds)&&d.qualityIds.length>=1&&d.qualityIds.length<=order.length&&d.qualityIds.every((q,i)=>order.includes(q)&&(!i||order.indexOf(q)>order.indexOf(d.qualityIds[i-1]))));
 need(d.defaultQualityId===undefined||d.qualityIds.includes(d.defaultQualityId));
 if(d.image!==undefined)need(typeof d.image==='string'&&d.image.length<=512&&/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:png|webp|jpe?g|gif)$/i.test(d.image));
 if(d.growth!==undefined)validateGrowth(d.growth);
 if(d.titleColor!==undefined)need(typeof d.titleColor==='string'&&/^#[0-9a-fA-F]{6}$/.test(d.titleColor));
 if(d.description!==undefined)need(typeof d.description==='string'&&d.description.length<=10000);
 try{validateBonusMap(d.base??{});}catch{throw Error('invalid_content_definition');}
 return structuredClone(d);
}
// Rodzaj (slot) i zestaw (PvM/PvP) można zmienić; publikację blokuje audyt, gdy ktoś ma taki przedmiot założony w złym miejscu.
// Stackowalność i dotychczasowe jakości są stałe, bo zmieniają zawartość plecaków.
export function validateItemEdit(previous,next){
 validateItemDefinition(next);
 if(!previous||!Array.isArray(previous.qualityIds)||previous.stackable!==next.stackable||!previous.qualityIds.every(q=>next.qualityIds.includes(q)))throw Error('item_structure_conflict');
 return next;
}

// Shared default for item acquisition paths without an explicit quality.
export function defaultItemQuality(item){
 const qualityId=item?.defaultQualityId??item?.qualityIds?.[0];
 return Array.isArray(item?.qualityIds)&&slotQualities(item.slot,item.category).includes(qualityId)&&item.qualityIds.includes(qualityId)?qualityId:null;
}
