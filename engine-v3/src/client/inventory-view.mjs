import {fitsItemRace} from './item-categories.mjs';
import {fitsEquipmentSet,wornKey} from './item-categories.mjs';
const bagColumns=6,bagPageSize=60;
const tallTypes=new Set(['bron','zbroja','stroj']);
export const isTallItem=slot=>tallTypes.has(slot);
const secondCell=cell=>cell%bagPageSize<bagPageSize-bagColumns?cell+bagColumns:null;

export function bagOccupancy(items,capacity,excludedId=null){
 const anchors=items.filter(item=>item.id!==excludedId&&Number.isSafeInteger(item.bag_slot)&&item.bag_slot>=0&&item.bag_slot<capacity);
 const used=new Set(anchors.map(item=>item.bag_slot)),covered=new Set();
 for(const item of anchors){
  if(!isTallItem(item.definition?.slot))continue;
  const bottom=secondCell(item.bag_slot);
  // A saved item on the lower square keeps its own position.
  if(bottom!==null&&bottom<capacity&&!used.has(bottom)){used.add(bottom);covered.add(bottom);}
 }
 return {used,covered};
}
export function fitsBag(used,cell,tall,capacity){
 if(!Number.isSafeInteger(cell)||cell<0||cell>=capacity||used.has(cell))return false;
 const bottom=secondCell(cell);
 return !tall||(bottom!==null&&bottom<capacity&&!used.has(bottom));
}
export function allocateBagCells(used,tall,count,capacity){
 const slots=[];
 for(let cell=0;cell<capacity&&slots.length<count;cell++){
  if(!fitsBag(used,cell,tall,capacity))continue;
  slots.push(cell);used.add(cell);
  if(tall)used.add(secondCell(cell));
 }
 return slots;
}
export function placeBagCell(element,index,tall=false){
 element.style.gridColumn=String(index%bagColumns+1);
 element.style.gridRow=String(Math.floor(index/bagColumns)+1)+(tall?' / span 2':'');
 if(tall)element.classList.add('inv-tall');
}
export function bagPage(items,page,capacity,pageSize=60){
 const maxPage=Math.max(1,Math.ceil(capacity/pageSize));
 const current=Math.max(1,Math.min(maxPage,Number.isSafeInteger(page)?page:1));
 const start=(current-1)*pageSize;
 // Jedno pole = jeden stos: pierwsza sztuka reprezentuje wszystkie, counts trzyma łączną ilość.
 const counts=new Map(),pageItems=[];
 for(const item of items){
  if(!Number.isSafeInteger(item.bag_slot)||item.bag_slot<start||item.bag_slot>=Math.min(capacity,start+pageSize))continue;
  if(!counts.has(item.bag_slot))pageItems.push(item);
  counts.set(item.bag_slot,(counts.get(item.bag_slot)??0n)+BigInt(item.quantity??1));
 }
 return {page:current,maxPage,start,items:pageItems,counts,covered:bagOccupancy(pageItems,capacity).covered};
}
export function canEquip(item,profile,set,slot,items){
 const d=item?.definition;
 return !!(d&&item.bag_slot!==null&&d.stackable===false&&Number(item.quantity)===1&&d.slot===slot&&profile.level>=d.requiredLevel&&fitsItemRace(d,profile.race_id)&&fitsEquipmentSet(item.definition_id,d,set)&&!items.some(i=>i.equipment_slot===wornKey(set,slot)));
}
