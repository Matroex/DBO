import {beginGmReceipt,saveGmReceipt} from './gm-receipt.mjs';
import {canSetInventoryUpgrade} from '../inventory/repository.mjs';
import {deliverMail} from './mail.mjs';
import {allowedUpgrade} from '../content/upgrade-limit.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function sendGmMail(pool,actorId,input){
 if(!input||typeof input.recipientId!=='string'||!uuid.test(input.recipientId)||typeof input.subject!=='string'||!input.subject.trim()||input.subject.length>200||typeof input.body!=='string'||input.body.length>10000)throw Error('invalid_request');
 input={...input,recipientId:input.recipientId.toLowerCase()};
 const a=input.attachment??null;
 if(a!==null&&(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!['definitionId','qualityId','quantity','upgradeLevel'].includes(k))||typeof a.definitionId!=='string'||typeof a.qualityId!=='string'||!Number.isSafeInteger(a.quantity)||a.quantity<1||a.quantity>4000))throw Error('invalid_request');
 const upgradeLevel=a?.upgradeLevel??0;
 if(!Number.isInteger(upgradeLevel)||upgradeLevel<0||upgradeLevel>10)throw Error('invalid_request');
 const attachment=a&&{definitionId:a.definitionId,qualityId:a.qualityId,quantity:a.quantity,...(upgradeLevel?{upgradeLevel}:{})};
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const roles=await c.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('forbidden');
  const receipt=await beginGmReceipt(c,actorId,input.operationId,'mail',[input.recipientId,input.subject.trim(),input.body,a&&[a.definitionId,a.qualityId,a.quantity,...(upgradeLevel?[upgradeLevel]:[])]]);
  if(receipt?.previous){await c.query('COMMIT');return {...receipt.previous,replayed:true};}
  const target=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[input.recipientId]);
  if(!target.rowCount)throw Error('not_found');
  if(a){
   const {rows:[def]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=$1",[a.definitionId]);
   if(!def||!Array.isArray(def.data.qualityIds)||!def.data.qualityIds.includes(a.qualityId)||typeof def.data.stackable!=='boolean'||(upgradeLevel>0&&!canSetInventoryUpgrade(def.data)))throw Error('mail_invalid_attachment');
   if(await allowedUpgrade(c,a.definitionId,upgradeLevel)<upgradeLevel)throw Error('mail_invalid_attachment');
  }
  const message=await deliverMail(c,{recipientId:input.recipientId,senderLabel:'GM',subject:input.subject.trim(),body:input.body,attachment});
  await c.query("INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,'character.mail.send',$2,$3::jsonb)",[actorId,input.recipientId,JSON.stringify({messageId:message.id,subject:input.subject.trim(),attachment})]);
  await saveGmReceipt(c,actorId,receipt,{message});
  await c.query('COMMIT');return {message};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

// Ogłoszenie GM do wszystkich postaci (zakładka „Wiadomości Systemowe”), opcjonalnie z jednym przedmiotem do odebrania.
export async function broadcastGmMail(pool,actorId,input){
 if(!input||typeof input.subject!=='string'||!input.subject.trim()||input.subject.length>200||typeof input.body!=='string'||input.body.length>10000)throw Error('invalid_request');
 const a=input.attachment??null;
 if(a!==null&&(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!['definitionId','qualityId','quantity','upgradeLevel'].includes(k))||typeof a.definitionId!=='string'||typeof a.qualityId!=='string'||!Number.isSafeInteger(a.quantity)||a.quantity<1||a.quantity>4000))throw Error('invalid_request');
 const upgradeLevel=a?.upgradeLevel??0;
 if(!Number.isInteger(upgradeLevel)||upgradeLevel<0||upgradeLevel>10)throw Error('invalid_request');
 const attachment=a&&{definitionId:a.definitionId,qualityId:a.qualityId,quantity:a.quantity,...(upgradeLevel?{upgradeLevel}:{})};
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const roles=await c.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('forbidden');
  const receipt=await beginGmReceipt(c,actorId,input.operationId,'broadcast',[input.subject.trim(),input.body,attachment]);
  if(receipt?.previous){await c.query('COMMIT');return {...receipt.previous,replayed:true};}
  if(a){
   const {rows:[def]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=$1",[a.definitionId]);
   if(!def||!Array.isArray(def.data.qualityIds)||!def.data.qualityIds.includes(a.qualityId)||typeof def.data.stackable!=='boolean'||(upgradeLevel>0&&!canSetInventoryUpgrade(def.data)))throw Error('mail_invalid_attachment');
   if(await allowedUpgrade(c,a.definitionId,upgradeLevel)<upgradeLevel)throw Error('mail_invalid_attachment');
  }
  const {rowCount}=await c.query("INSERT INTO character_mail(recipient_id,sender_label,subject,body,attachment,kind) SELECT id,'GM',$1,$2,$3::jsonb,'system' FROM characters WHERE deleted_at IS NULL",[input.subject.trim(),input.body,attachment===null?null:JSON.stringify(attachment)]);
  await c.query("INSERT INTO admin_audit(actor_id,action,details) VALUES($1,'character.mail.broadcast',$2::jsonb)",[actorId,JSON.stringify({subject:input.subject.trim(),attachment,recipients:rowCount})]);
  const result={recipientCount:rowCount};
  await saveGmReceipt(c,actorId,receipt,result);
  await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

export async function gmMailCatalog(pool,actorId,input){
 const query=typeof input?.query==='string'?input.query.trim():'';
 if(query.length<2||query.length>64||!['characters','items'].includes(input?.kind))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const roles=await c.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('forbidden');
  const {rows:results}=input.kind==='characters'
   ?await c.query("SELECT id,name,level,race_id FROM characters WHERE deleted_at IS NULL AND strpos(lower(name),lower($1))>0 ORDER BY lower(name),id LIMIT 30",[query])
   :await c.query("SELECT d.definition_id AS id,COALESCE(d.data->>'name',d.definition_id) AS name,d.data->'qualityIds' AS qualities,d.data->>'slot' AS slot, (d.data->>'stackable'='true') AS stackable FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND jsonb_typeof(d.data->'qualityIds')='array' AND (strpos(lower(d.definition_id),lower($1))>0 OR strpos(lower(d.data->>'name'),lower($1))>0) ORDER BY name,d.definition_id LIMIT 30",[query]);
  await c.query('COMMIT');return {results:input.kind==='characters'?results:results.map(({slot,stackable,...item})=>({...item,canSetUpgrade:canSetInventoryUpgrade({slot,stackable})}))};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
