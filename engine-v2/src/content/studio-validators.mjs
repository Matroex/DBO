// Typed draft editing. Never execute user-supplied formulas or scripts.
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
const number=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>number(v,min,max)&&Number.isSafeInteger(v);
const label=v=>typeof v==='string'&&v.trim().length>0&&v.length<=200;
const id=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/i.test(v);
const need=(ok)=>{if(!ok)throw Error('invalid_content_definition');};
const stats=['strength','speed','endurance','intelligence','ki'];
function drops(rows){need(Array.isArray(rows)&&rows.length<=1000);for(const r of rows)need(record(r)&&id(r.itemId)&&integer(r.quantity,1)&&number(r.chancePct,0,100));}
export function validateStudioDefinition(kind,data){
 need(record(data));
 if(kind==='starter_rules'){
  need(record(data.stats)&&Object.keys(data.stats).length===5&&stats.every(k=>integer(data.stats[k])));
  need(integer(data.level,1,2147483647)&&integer(data.maxSlots,5,10)&&integer(data.slots,5,data.maxSlots)&&integer(data.slotCost));
 }else if(kind==='enemy'){
  need(label(data.name)&&id(data.mapId)&&integer(data.level,1,2147483647));
  if(data.mode==='story'){
   need(id(data.questId)&&integer(data.stepIndex)&&label(data.race));
   need([...stats,'attack','defense','maxKi'].every(k=>number(data[k]))&&number(data.hp,1));
  }else if(data.mode==='mob'){need(integer(data.variant,1,3));}
  else if(data.mode==='boss'){
   need(record(data.stats)&&[...stats,'attack','defense'].every(k=>number(data.stats[k]))&&number(data.stats.hp,1)&&integer(data.gold)&&integer(data.exp));
   drops(data.drops);
  }else need(false);
 }else if(kind==='loot_table'){drops(data.entries);}
 else throw Error('unsupported_content_kind');
 return structuredClone(data);
}
export const editableStudioKinds=Object.freeze(['starter_rules','enemy','loot_table']);
