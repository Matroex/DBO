// Stan prac nad przedmiotami: co jest gotowe, a co czeka na statystyki albo źródło zdobycia.
import {isEquipmentSlot} from '/item-categories.mjs';

const hasValue=base=>Object.values(base??{}).some(v=>Number(v)!==0&&Number.isFinite(Number(v)));
const ids=value=>typeof value==='string'&&value?[value]:[];
// Zbiera ID przedmiotów wymienione pod kluczami nagród we wszystkich zasadach gry (poza skupem i bonusami).
function walk(value,found,keys){
 if(Array.isArray(value)){for(const entry of value)walk(entry,found,keys);return;}
 if(!value||typeof value!=='object')return;
 for(const [key,inner] of Object.entries(value)){
  if(keys.has(key))for(const id of Array.isArray(inner)?inner.flatMap(ids):ids(inner))found.add(id);
  walk(inner,found,keys);
 }
}
const rewardKeys=new Set(['itemId','item','rewardItem','chest','outputs','output']);
const skippedRules=new Set(['sign_bonuses','upgrade_rules','item_scaling','attributes','vitals','passive_skills','world_clock','mob_xp']);

export function itemSources(definitions){
 const found=new Set();
 for(const {kind,id,data} of definitions){
  if(kind==='item'||kind==='technique'||kind==='race')continue;
  if(kind==='combat_rules'){
   if(skippedRules.has(id))continue;
   if(id==='shops'){walk(data?.traders,found,rewardKeys);continue;}
  }
  if(kind==='recipe'){
   if(id==='smith-crafting')for(const recipe of Object.values(data??{}))walk(recipe,found,new Set(['outputs','output','itemId']));
   continue;
  }
  if(kind==='plan_rules')continue;
  walk(data,found,rewardKeys);
 }
 return found;
}
// Przedmioty, które powstają z przekucia (dziedziczą statystyki) i nie mają własnego dropu.
export function reforgeTargetIds(definitions,defaultTargets=[]){
 const found=new Set(defaultTargets);
 const book=definitions.find(d=>d.kind==='recipe'&&d.id==='equipment-upgrades')?.data;
 for(const group of [book?.evolutions,book?.upgradeRecipes])for(const entry of Object.values(group??{}))for(const id of ids(entry?.target))found.add(id);
 return found;
}

// Zwraca Map: id przedmiotu → {state:'ok'|'todo'|'retired', stats:bool, source:bool, reforged:bool}
export function itemStatuses(definitions,defaultTargets=[]){
 const sources=itemSources(definitions),reforged=reforgeTargetIds(definitions,defaultTargets);
 const signs=definitions.find(d=>d.kind==='combat_rules'&&d.id==='sign_bonuses')?.data??{};
 const result=new Map();
 for(const {kind,id,data} of definitions){
  if(kind!=='item')continue;
  const fromReforge=reforged.has(id);
  const needsStats=isEquipmentSlot(data.slot)&&!hasValue(data.base)&&!Object.hasOwn(signs,id)&&!fromReforge;
  const needsSource=!sources.has(id)&&!fromReforge;
  const state=data.retired===true?'retired':needsStats||needsSource?'todo':'ok';
  result.set(id,{state,stats:needsStats,source:needsSource,reforged:fromReforge});
 }
 return result;
}
export const stateText=status=>{
 if(!status)return '';
 if(status.state==='retired')return 'Wycofany z gry.';
 if(status.state==='ok')return status.reforged?'Gotowy: powstaje z przekucia i dziedziczy statystyki.':'Gotowy: ma statystyki i źródło zdobycia.';
 return 'Do zrobienia: '+[status.stats?'brak statystyk':'',status.source?'brak źródła zdobycia (drop, quest, sklep, receptura lub znajdźka)':''].filter(Boolean).join(' oraz ')+'.';
};
