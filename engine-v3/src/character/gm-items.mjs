import {beginGmReceipt,saveGmReceipt} from './gm-receipt.mjs';
import {grantItem,defaultBagCapacity} from '../inventory/repository.mjs';
import {allowedUpgrade} from '../content/upgrade-limit.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function grantGmItem(pool,actorId,input){
 if(!input||typeof input.recipientId!=='string'||!uuid.test(input.recipientId)||typeof input.definitionId!=='string'||typeof input.qualityId!=='string'||!Number.isSafeInteger(input.quantity)||input.quantity<1||input.quantity>4000)throw Error('invalid_request');
 const upgradeLevel=input.upgradeLevel??0;
 if(!Number.isInteger(upgradeLevel)||upgradeLevel<0||upgradeLevel>10)throw Error('invalid_request');
 input={...input,recipientId:input.recipientId.toLowerCase()};
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const roles=await c.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('forbidden');
  const receipt=await beginGmReceipt(c,actorId,input.operationId,'grant',[input.recipientId,input.definitionId,input.qualityId,input.quantity,...(upgradeLevel?[upgradeLevel]:[])]);
  if(receipt?.previous){await c.query('COMMIT');return {...receipt.previous,replayed:true};}
  const target=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[input.recipientId]);
  if(!target.rowCount)throw Error('not_found');
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('invalid_item');
  if(await allowedUpgrade(c,input.definitionId,upgradeLevel)<upgradeLevel)throw Error('invalid_item');
  const items=await grantItem(c,{characterId:input.recipientId,revisionId:revision.id,definitionId:input.definitionId,qualityId:input.qualityId,quantity:input.quantity,capacity:defaultBagCapacity,upgradeLevel});
  await c.query("INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,'character.inventory.grant',$2,$3::jsonb)",[actorId,input.recipientId,JSON.stringify({definitionId:input.definitionId,qualityId:input.qualityId,quantity:input.quantity,upgradeLevel,items:items.map(i=>i.id)})]);
  await saveGmReceipt(c,actorId,receipt,{items});
  await c.query('COMMIT');return {items};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
