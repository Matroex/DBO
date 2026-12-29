// Ulepszenia na stronie przedmiotu: ta sama wycena co u kowala, bez premii gracza.
import {quoteUpgrade} from '../../dist/domain/upgrade.js';
import {notSmithable} from '../inventory/upgrade.mjs';
import {fitsItemRace} from '../client/item-categories.mjs';

// Sety bez końca poziomów pokazujemy do tego poziomu.
const endlessShown=15;

/** @param {{id:string,items:Map<string,any>,races:{id:string,name:string}[],rules:any,overrides:any,view:(id:string)=>any}} input */
export function upgradesOf({id,items,races,rules,overrides,view}){
 const item=items.get(id);
 if(!item||item.stackable!==false||!Array.isArray(item.qualityIds)||!item.qualityIds.length||notSmithable(id))return null;
 const catalog=new Map([...items].map(([key,d])=>[key,{id:key,slot:d.slot,name:d.name,category:d.category,requiredRace:d.requiredRace,requiredRaces:d.requiredRaces}]));
 const groups=new Map();
 let endless=false;
 for(const race of races.filter(r=>fitsItemRace(item,r.id))){
  const steps=[];
  for(let level=0;level<endlessShown;level++){
   const quote=quoteUpgrade(id,level,{race:race.id,catalog,overrides,...(rules?{rules}:{})});
   // Jak u kowala: przekucie bez przedmiotu docelowego nie istnieje.
   if(!quote||quote.requiresReforge&&!quote.targetId)break;
   steps.push({level:level+1,chance:quote.chance,gold:quote.gold,currency:quote.currency??'gold',
    materials:quote.materials.map(m=>({...view(m.id),count:m.count})),...(quote.targetId?{target:view(quote.targetId)}:{})});
   if(quote.requiresReforge)break;
   if(level===endlessShown-1)endless=true;
  }
  if(!steps.length)continue;
  const key=JSON.stringify(steps);
  if(!groups.has(key))groups.set(key,{races:[],steps});
  groups.get(key).races.push(race.name);
 }
 if(!groups.size)return null;
 return {groups:[...groups.values()].map(g=>groups.size>1?g:{steps:g.steps}),endless,burns:item.category==='pvp'};
}
