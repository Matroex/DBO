import {defaultFishingRules,fishingItemIds,validateFishingRules} from './fishing-rules.mjs';
// Gdzie użyto definicji: przeszukuje wartości i klucze (np. „rasa:przedmiot:poziom”) wszystkich definicji i map.
export function findReferences(definitions,maps,{kind,id}){
 const out=[];
 const walk=(value,path,hit)=>{
  if(typeof value==='string'){if(value===id)hit(path);return;}
  if(!value||typeof value!=='object')return;
  for(const [key,child] of Object.entries(value)){
   const next=path?path+'.'+key:key;
   if(!Array.isArray(value)&&(key===id||key.split(':').includes(id)))hit(next);
   walk(child,next,hit);
  }
 };
 for(const d of definitions){
  if(d.kind===kind&&d.id===id)continue;
  const data={...d.data};
  // Własne id definicji (np. misji) nie jest odwołaniem.
  if(data.id===d.id)delete data.id;
  walk(data,'',path=>out.push({kind:d.kind,id:d.id,name:d.data?.name??d.id,path}));
 }
 for(const m of maps){const {id:mapId,...data}=m;walk(data,'',path=>out.push({kind:'map',id:mapId,name:m.name??mapId,path}));}
 return out.slice(0,500);
}
// Łowienie bez definicji działa na zasadach domyślnych; wadliwą definicję zgłasza audyt treści.
function fishingSources(definitions){
 try{return new Set(fishingItemIds(validateFishingRules(definitions.find(d=>d.kind==='combat_rules'&&d.id==='fishing')?.data??defaultFishingRules())));}
 catch{return [];}
}
// Wycofany przedmiot zostaje u graczy, ale nie może mieć nowych źródeł.
export function retiredItemIssues(definitions){
 const retired=new Set(definitions.filter(d=>d.kind==='item'&&d.data?.retired===true).map(d=>d.id));
 const issues=[];
 if(!retired.size)return issues;
 const check=(id,step,target)=>{if(retired.has(target))issues.push({id,step,code:'retired_item_source',target});};
 for(const target of fishingSources(definitions))check('fishing',null,target);
 for(const d of definitions){
  const x=d.data??{};
  if(d.kind==='enemy')for(const r of x.drops??[])check(d.id,null,r.itemId);
  if(d.kind==='loot_table')for(const r of x.rows??x.entries??[])check(d.id,null,r.itemId);
  if(d.kind==='pickup')check(d.id,null,x.itemId);
  if(d.kind==='combat_rules'&&d.id==='shops')for(const t of x.traders??[])for(const r of t.stock??[])check(d.id,null,r.itemId);
  if(d.kind==='combat_rules'&&d.id==='world_bosses')for(const b of x.bosses??[])for(const target of [b.essence,...(b.loot??[]).map(r=>r.itemId)])check(d.id,null,target);
  if(d.kind==='combat_rules'&&d.id==='group_bosses')for(const b of x.bosses??[])for(const r of b.loot??[])check(d.id,null,r.itemId);
  if(d.kind==='combat_rules'&&d.id==='high_tower')for(const row of x.contents??[])check(d.id,null,row.itemId);
  if(d.kind==='combat_rules'&&d.id==='chest_rules')for(const chest of x.chests??[])for(const target of [chest.chestId,chest.keyId,...(chest.pool??[]).map(r=>r.itemId)])check(d.id,null,target);
  if(d.kind==='combat_rules'&&d.id==='chest_rules')for(const chest of x.bossChests??[])for(const target of [chest.chestId,...(chest.pool??[]).map(r=>r.itemId)])check(d.id,null,target);
  if(d.kind==='quest')for(const [i,s] of (x.steps??[]).entries())for(const r of s.rewards??[{type:s.rewardType,item:s.rewardItem}])if(r?.type==='item')check(d.id,i,r.item);
  if(d.kind==='recipe'&&d.id==='smith-crafting')for(const [key,r] of Object.entries(x))for(const output of r?.outputs??[])check(key,null,output);
 }
 return issues;
}
// JSON bez znaczenia kolejności kluczy.
const canonical=value=>Array.isArray(value)?value.map(canonical):value!==null&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function changedFields(before,after,path='',out=[]){
 if(out.length>=40||same(before,after))return out;
 if(before&&after&&typeof before==='object'&&typeof after==='object'){
  for(const key of new Set([...Object.keys(before),...Object.keys(after)]))changedFields(before[key],after[key],path?path+'.'+key:key,out);
 }else out.push({path,before:before===undefined?null:before,after:after===undefined?null:after});
 return out;
}
export function diffDefinitions(before,after,key=d=>d.kind+'/'+d.id){
 const old=new Map(before.map(d=>[key(d),d])),out=[];
 for(const d of after){
  const prior=old.get(key(d));old.delete(key(d));
  if(!prior)out.push({change:'added',kind:d.kind,id:d.id,name:d.data?.name??d.id,fields:[]});
  else if(!same(prior.data,d.data))out.push({change:'changed',kind:d.kind,id:d.id,name:d.data?.name??d.id,fields:changedFields(prior.data,d.data)});
 }
 for(const d of old.values())out.push({change:'removed',kind:d.kind,id:d.id,name:d.data?.name??d.id,fields:[]});
 return out.slice(0,2000);
}
