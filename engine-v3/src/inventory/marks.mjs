// Znaki w przedmiotach. Wywołujący sprawdził właściciela i trzyma transakcję; losuje zawsze serwer.
import {randomInt} from 'node:crypto';
import {revisionContent} from '../content/content-cache.mjs';
import {markTypes,markSuccessPct,markRemnantYield,markRemnantsId,markCleanerId,markSiphonId,markItemId,parseMarkItem,storedMarks,canUseOnItem} from '../client/marks.mjs';
import {validateMarkRules} from '../content/mark-rules.mjs';
import {once,add} from './usable-items.mjs';

export function loadMarkRules(c,revisionId){
 return revisionContent(c,revisionId,'mark-rules',()=>readMarkRules(c,revisionId));
}
async function readMarkRules(c,revisionId){
 const {rows:[row]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='mark_rules'",[revisionId]);
 return row?validateMarkRules(row.data):null;
}
// Bonusy włożonych znaków jako osobne mapy statystyk (nie nadpisują aliasów z samego przedmiotu).
export function markStats(rules,attributes){
 return storedMarks(attributes).filter(m=>!m.broken).map(m=>Object.fromEntries(markTypes[m.type].stats.map(key=>[key,rules.percents[m.level]])));
}
// Znaki do dymka, w kolejności slotów.
export function markView(rules,attributes){
 return storedMarks(attributes).map(m=>m.broken?{broken:true}:{type:m.type,level:m.level,name:markTypes[m.type].name,effect:markTypes[m.type].effect,percent:rules?.percents[m.level]??0});
}
async function takeOne(c,characterId,itemId){
 const {rows:[item]}=await c.query('SELECT definition_id,quantity,attributes FROM inventory_items WHERE id=$1 AND character_id=$2 AND bag_slot IS NOT NULL FOR UPDATE',[itemId,characterId]);
 if(!item)throw Error('Item not in bag');
 if(BigInt(item.quantity)===1n)await c.query('DELETE FROM inventory_items WHERE id=$1',[itemId]);
 else await c.query('UPDATE inventory_items SET quantity=quantity-1 WHERE id=$1',[itemId]);
 return item;
}
// Rzecz z plecaka (znak, Oczyszczacz, Zaciągnięcie) upuszczona na przedmiot w plecaku lub założony.
export async function useOnItem(c,{characterId,itemId,targetId,operationId,index=null},roll=randomInt){
 return once(c,{characterId,operationId,action:'mark',target:itemId+':'+targetId+':'+(index??'')},async()=>{
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision||!await loadMarkRules(c,revision.id))throw Error('marks_unavailable');
  const {rows:[target]}=await c.query('SELECT i.quantity,i.attributes,d.data FROM inventory_items i JOIN content_definitions d ON d.revision_id=$3 AND d.kind=\'item\' AND d.definition_id=i.definition_id WHERE i.id=$1 AND i.character_id=$2 FOR UPDATE OF i',[targetId,characterId,revision.id]);
  if(!target||BigInt(target.quantity)!==1n)throw Error('Item not available');
  const marks=storedMarks(target.attributes);
  const source=await takeOne(c,characterId,itemId);
  if(!canUseOnItem(source.definition_id,target.data,marks))throw Error('mark_not_allowed');
  const bound=!!source.attributes?.dragonBound;
  let next,result;
  if(source.definition_id===markCleanerId){
   next=marks.filter(m=>!m.broken);result={cleaned:marks.length-next.length};
  }else if(source.definition_id===markSiphonId){
   const mark=Number.isInteger(index)?marks[index]:null;
   if(!mark||mark.broken)throw Error('mark_not_allowed');
   next=marks.filter((_,i)=>i!==index);result={extracted:{type:mark.type,level:mark.level}};
  }else{
   const {type,level}=parseMarkItem(source.definition_id);
   const success=roll(100)<markSuccessPct;
   next=[...marks,success?{type,level,...bound&&{dragonBound:true}}:{broken:true}];result={success,type,level};
  }
  await c.query("UPDATE inventory_items SET attributes=(attributes-'marks')||$2::jsonb WHERE id=$1",[targetId,JSON.stringify(next.length?{marks:next}:{})]);
  // Po zapisie przedmiotu, gdy zużyta rzecz zwolniła już pole.
  if(result.extracted){
   const {type,level}=result.extracted;
   await add(c,characterId,revision.id,markItemId(type,level),1,null,!!marks[index].dragonBound);
  }
  return result;
 });
}
// Zniszczenie znaku z plecaka daje Szczątki znaków zależnie od poziomu.
export async function grantMarkRemnants(c,characterId,definitionId,bound,count=1){
 const mark=parseMarkItem(definitionId);
 if(!mark)return null;
 const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
 const quantity=markRemnantYield[mark.level]*count;
 await add(c,characterId,revision.id,markRemnantsId,quantity,null,bound);
 return {remnants:quantity};
}
