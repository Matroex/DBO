import {beginGmReceipt,saveGmReceipt} from './gm-receipt.mjs';
import {settleSpiritJob} from './spirit-session.mjs';
import {listInventory,canSetInventoryUpgrade} from '../inventory/repository.mjs';
import {allowedUpgrade} from '../content/upgrade-limit.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function getGmInventory(pool,actorId,characterId){
 if(typeof characterId!=='string'||!uuid.test(characterId))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const roles=await c.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('forbidden');
  const {rows:[character]}=await c.query('SELECT id,name,level FROM characters WHERE id=$1 FOR SHARE',[characterId]);
  if(!character)throw Error('not_found');
  const items=await listInventory(c,characterId);
  const ids=[...new Set(items.map(i=>i.definition_id))];
  const {rows:definitions}=await c.query("SELECT d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=ANY($1::text[])",[ids]);
  const byId=new Map(definitions.map(d=>[d.definition_id,d.data]));
  for(const item of items){
   const def=byId.get(item.definition_id);
   item.name=def?.name??item.definition_id;
   item.qualities=def?.qualityIds??[];
   item.canEditUpgrade=canSetInventoryUpgrade(def);
  }
  await c.query('COMMIT');return {character,items};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

export async function editGmInventory(pool,actorId,input){
 if(!input||typeof input.characterId!=='string'||!uuid.test(input.characterId)||typeof input.itemId!=='string'||!uuid.test(input.itemId)||typeof input.qualityId!=='string'||typeof input.expectedQualityId!=='string'||!Number.isSafeInteger(input.expectedUpgradeLevel)||!Number.isSafeInteger(input.upgradeLevel)||input.upgradeLevel<0||input.upgradeLevel>10)throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const roles=await c.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('forbidden');
  input={...input,characterId:input.characterId.toLowerCase(),itemId:input.itemId.toLowerCase()};
  const receipt=await beginGmReceipt(c,actorId,input.operationId,'inventory.edit',[input.characterId,input.itemId,input.expectedQualityId,input.expectedUpgradeLevel,input.qualityId,input.upgradeLevel]);
  if(receipt?.previous){await c.query('COMMIT');return {...receipt.previous,replayed:true};}
  const target=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[input.characterId]);
  if(!target.rowCount)throw Error('not_found');
  const {rows:[item]}=await c.query("SELECT i.*,d.data FROM inventory_items i JOIN content_revisions r ON r.status='published' JOIN content_definitions d ON d.revision_id=r.id AND d.kind='item' AND d.definition_id=i.definition_id WHERE i.id=$1 AND i.character_id=$2 FOR UPDATE OF i",[input.itemId,input.characterId]);
  if(!item)throw Error('not_found');
  if(item.quality_id!==input.expectedQualityId||item.upgrade_level!==input.expectedUpgradeLevel)throw Error('item_changed');
  if(!item.data.qualityIds?.includes(input.qualityId)||input.upgradeLevel!==item.upgrade_level&&!canSetInventoryUpgrade(item.data))throw Error('invalid_item');
  if(input.upgradeLevel!==item.upgrade_level&&await allowedUpgrade(c,item.definition_id,input.upgradeLevel)<input.upgradeLevel)throw Error('invalid_item');
  if(item.equipment_slot)await settleSpiritJob(c,input.characterId);
  await c.query('UPDATE inventory_items SET quality_id=$2,upgrade_level=$3 WHERE id=$1',[item.id,input.qualityId,input.upgradeLevel]);
  await c.query("INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,'character.inventory.edit',$2,$3::jsonb)",[actorId,input.characterId,JSON.stringify({itemId:item.id,definitionId:item.definition_id,old:{qualityId:item.quality_id,upgradeLevel:item.upgrade_level},value:{qualityId:input.qualityId,upgradeLevel:input.upgradeLevel}})]);
  const result={itemId:item.id,qualityId:input.qualityId,upgradeLevel:input.upgradeLevel};await saveGmReceipt(c,actorId,receipt,result);
  await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
