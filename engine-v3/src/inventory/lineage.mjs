import {scaleItem,reforgeInheritance} from '../../dist/domain/item-scaling.js';
import {percentOnlyTarget} from '../../dist/domain/reforge.js';
// Odziedziczone bonusy przekutego przedmiotu liczymy z jego historii przekuć (attributes.lineage = [{id,q}], od najstarszego źródła)
// i z AKTUALNEJ zawartości, więc zmiana bonusów w kreatorze odświeża też przedmioty, które już zostały przekute.
// Bez lineage (stare lub spoza łańcucha) zostaje zapisane attributes.inheritance.
// defs: Map id → dane definicji przedmiotu (base, growth).
export function effectiveInheritance(scaling,defs,item){
 const stored=item.attributes?.inheritance??{};
 const lineage=item.attributes?.lineage;
 if(!Array.isArray(lineage)||!lineage.length||!defs)return stored;
 try{
  let inheritance=lineage[0]?.inh??{};
  for(const [i,step] of lineage.entries()){
   const source=defs.get(step.id);
   if(!source)return stored;
   const target=lineage[i+1]?.id??item.definition_id;
   const resolved=scaleItem(scaling,source.base??{},step.q,9,true,true,inheritance,false,source.growth);
   inheritance=reforgeInheritance(resolved,0.5,percentOnlyTarget(target));
  }
  return inheritance;
 }catch{return stored;}
}
// Lineage nowego przedmiotu po przekuciu: stara historia + źródło tego przekucia (dla starych przedmiotów bez historii zapamiętujemy ich zapisane dziedziczenie jako punkt startu).
export function nextLineage(attributes,sourceId,quality,storedInheritance){
 const previous=Array.isArray(attributes?.lineage)&&attributes.lineage.length?attributes.lineage:null;
 return previous?[...previous,{id:sourceId,q:quality}]:[{id:sourceId,q:quality,...(Object.keys(storedInheritance??{}).length?{inh:storedInheritance}:{})}];
}
