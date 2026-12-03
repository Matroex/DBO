import {grantItem,defaultBagCapacity} from '../inventory/repository.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function characterInbox(pool,accountId,id,page=1){
 if(typeof id!=='string'||!uuid.test(id)||!Number.isSafeInteger(page)||page<1||page>1000000)throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 const {rows:[own]}=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[id,accountId]);
 if(!own)throw Error('not_found');
 const {rows:[counts]}=await c.query('SELECT count(*)::text AS total,count(*) FILTER (WHERE m.read_at IS NULL)::text AS unread FROM character_mail m JOIN characters c ON c.id=m.recipient_id WHERE c.id=$1 AND c.account_id=$2',[id,accountId]);
 const {rows:messages}=await c.query('SELECT m.id,m.sender_label,m.subject,m.body,m.created_at,m.read_at,m.claimed_at,m.attachment FROM character_mail m JOIN characters c ON c.id=m.recipient_id WHERE c.id=$1 AND c.account_id=$2 ORDER BY m.created_at DESC,m.id DESC LIMIT 100 OFFSET $3',[id,accountId,(page-1)*100]);
 await c.query('COMMIT');return {messages,page,pageSize:100,total:counts.total,unread:counts.unread};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
export async function markMailRead(pool,accountId,id,messageId){
 if(typeof id!=='string'||!uuid.test(id)||typeof messageId!=='string'||!uuid.test(messageId))throw Error('invalid_request');
 const result=await pool.query('UPDATE character_mail m SET read_at=COALESCE(m.read_at,now()) FROM characters c WHERE m.recipient_id=c.id AND c.id=$1 AND c.account_id=$2 AND m.id=$3 RETURNING m.id,m.read_at',[id,accountId,messageId]);
 if(!result.rowCount)throw Error('not_found');
 return {message:result.rows[0]};
}
// Internal server operation. The caller is responsible for authorizing the sender and validating attachment definitions.
export async function deliverMail(client,{recipientId,senderId=null,senderLabel,subject,body,attachment=null}){
 if(typeof recipientId!=='string'||!uuid.test(recipientId)||typeof senderLabel!=='string'||senderLabel.length<1||senderLabel.length>64||typeof subject!=='string'||!subject.trim()||subject.length>200||typeof body!=='string'||body.length>10000)throw Error('invalid_request');
 if(senderId!==null&&(typeof senderId!=='string'||!uuid.test(senderId)))throw Error('invalid_request');
 const {rows:[message]}=await client.query('INSERT INTO character_mail(recipient_id,sender_id,sender_label,subject,body,attachment) VALUES($1,$2,$3,$4,$5,$6::jsonb) RETURNING id,created_at',[recipientId,senderId,senderLabel,subject,body,attachment===null?null:JSON.stringify(attachment)]);
 return message;
}

export async function claimMailAttachment(pool,accountId,id,messageId){
 if(typeof id!=='string'||!uuid.test(id)||typeof messageId!=='string'||!uuid.test(messageId))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,accountId]);
  if(!own.rowCount)throw Error('not_found');
  const {rows:[m]}=await c.query('SELECT attachment,claimed_at FROM character_mail WHERE id=$1 AND recipient_id=$2 FOR UPDATE',[messageId,id]);
  if(!m)throw Error('not_found');
  if(!m.attachment)throw Error('mail_no_attachment');
  if(m.claimed_at){await c.query('COMMIT');return {ok:true,replayed:true};}
  const a=m.attachment;
  if(typeof a.definitionId!=='string'||typeof a.qualityId!=='string'||!Number.isSafeInteger(a.quantity)||a.quantity<1||a.quantity>4000)throw Error('mail_invalid_attachment');
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('mail_invalid_attachment');
  const items=await grantItem(c,{characterId:id,revisionId:revision.id,definitionId:a.definitionId,qualityId:a.qualityId,quantity:a.quantity,capacity:defaultBagCapacity,upgradeLevel:a.upgradeLevel??0});
  await c.query('UPDATE character_mail SET claimed_at=now(),read_at=COALESCE(read_at,now()) WHERE id=$1',[messageId]);
  await c.query('COMMIT');return {ok:true,items};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
