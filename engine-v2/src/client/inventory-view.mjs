export function bagPage(items,page,capacity,pageSize=60){
 const maxPage=Math.max(1,Math.ceil(capacity/pageSize));
 const current=Math.max(1,Math.min(maxPage,Number.isSafeInteger(page)?page:1));
 const start=(current-1)*pageSize;
 return {page:current,maxPage,start,items:items.filter(i=>Number.isSafeInteger(i.bag_slot)&&i.bag_slot>=start&&i.bag_slot<Math.min(capacity,start+pageSize))};
}
export function canEquip(item,profile,set,slot,items){
 const d=item?.definition;
 return !!(d&&item.bag_slot!==null&&d.stackable===false&&Number(item.quantity)===1&&d.slot===slot&&profile.level>=d.requiredLevel&&(!d.requiredRace||d.requiredRace===profile.race_id)&&['main','pvp'].includes(set)&&!items.some(i=>i.equipment_slot===set+':'+slot));
}
