import {applyManualZen} from '../character/zen-effects.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {defaultItemQuality} from '../content/item-definition.mjs';
import {grantItem,defaultBagCapacity} from './repository.mjs';
// Original fixed rewards. Unknown/custom chests are not opened until their rules are imported.
export const usableContents=Object.freeze({
 'quest-starter-gift':Object.freeze([['starter-blue-kimono',1],['starter-red-staff',1],['starter-white-belt',1],['starter-black-boots',1],['senzu-bean-bag',2]]),
 'senzu-bean-bag':Object.freeze([['zen-bean-red',600],['zen-bean-blue',100],['zen-bean-purple',50],['zen-bean-green',50]]),
 'skrzynia-lesnego-wojownika':Object.freeze([['george',1]])
});
export const canOpenItem=id=>Object.hasOwn(usableContents,id)||['zen-bean-green','zen-bean-purple'].includes(id);
export const operationPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
async function once(c,{characterId,operationId,action,target},run){
 if(typeof operationId!=='string'||!operationPattern.test(operationId))throw Error('invalid_request');
 // Callers authorize ownership; serialize operations with all other character mutations.
 const lock=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
 if(!lock.rowCount)throw Error('character_missing');
 const {rows:[prior]}=await c.query('SELECT action,target,result FROM character_item_operation_receipts WHERE character_id=$1 AND operation_id=$2',[characterId,operationId]);
 if(prior){if(prior.action!==action||prior.target!==target)throw Error('item_operation_conflict');return {...prior.result,replayed:true};}
 const result=await run();
 await c.query('INSERT INTO character_item_operation_receipts(character_id,operation_id,action,target,result) VALUES($1,$2,$3,$4,$5::jsonb)',[characterId,operationId,action,target,JSON.stringify(result)]);
 return {...result,replayed:false};
}
async function published(c){
 const {rows:[rev]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
 if(!rev)throw Error('item_reward_unavailable');return rev.id;
}
async function rewardDefinition(c,revisionId,id){
 const {rows:[row]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revisionId,id]);
 const qualityId=defaultItemQuality(row?.data);if(!qualityId)throw Error('item_reward_unavailable');
 return {qualityId,data:row.data};
}
async function add(c,characterId,revisionId,definitionId,quantity,preferred=null){
 const {qualityId,data}=await rewardDefinition(c,revisionId,definitionId);
 // Merge only plain stacks. Keep existing slots and avoid swallowing upgraded items.
 if(data.stackable&&preferred===null){
  const {rows:[stack]}=await c.query("SELECT id,quantity FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND quality_id=$3 AND bag_slot IS NOT NULL AND upgrade_level=0 AND attributes='{}'::jsonb ORDER BY bag_slot LIMIT 1 FOR UPDATE",[characterId,definitionId,qualityId]);
  if(stack){
   const next=BigInt(stack.quantity)+BigInt(quantity);if(next.toString().length>40)throw Error('item_reward_unavailable');
   await c.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1',[stack.id,next.toString()]);return;
  }
 }
 if(preferred!==null){
  await c.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,$2,$3,$4,$5)',[characterId,definitionId,qualityId,quantity,preferred]);return;
 }
 await grantItem(c,{characterId,revisionId,definitionId,qualityId,quantity,capacity:defaultBagCapacity});
}
export async function openUsableItem(c,{characterId,itemId,operationId}){
 return once(c,{characterId,operationId,action:'open',target:itemId},async()=>{
  const {rows:[item]}=await c.query('SELECT id,definition_id,quantity,bag_slot,upgrade_level,attributes FROM inventory_items WHERE id=$1 AND character_id=$2 AND bag_slot IS NOT NULL FOR UPDATE',[itemId,characterId]);
  if(!item)throw Error('Item not available');
  if(!canOpenItem(item.definition_id)||item.upgrade_level!==0||Object.keys(item.attributes??{}).length)throw Error('item_not_usable');
  const revisionId=await published(c),contents=usableContents[item.definition_id];
  const effect=contents?null:await applyManualZen(c,{characterId,color:item.definition_id.slice('zen-bean-'.length),revisionId});
  const remaining=BigInt(item.quantity)-1n;
  if(remaining===0n)await c.query('DELETE FROM inventory_items WHERE id=$1',[itemId]);
  else await c.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1',[itemId,remaining.toString()]);
  if(effect)return {rewards:[],effect};
  for(const [definitionId,quantity] of contents){
   const preferred=item.definition_id==='skrzynia-lesnego-wojownika'&&remaining===0n?item.bag_slot:null;
   await add(c,characterId,revisionId,definitionId,quantity,preferred);
  }
  return {rewards:contents.map(([definitionId,quantity])=>({definitionId,quantity}))};
 });
}
export async function buySenzuBag(c,{characterId,operationId}){
 return once(c,{characterId,operationId,action:'buy_senzu',target:'senzu-bean-bag'},async()=>{
  const revisionId=await published(c);
  await changeWallet(c,{characterId,currencyId:'dragon_coin',delta:-1n,operationId,reason:'dragon_shop:senzu-bean-bag'});
  await add(c,characterId,revisionId,'senzu-bean-bag',1);
  return {rewards:[{definitionId:'senzu-bean-bag',quantity:1}]};
 });
}
