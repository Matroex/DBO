import {createHash} from 'node:crypto';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
import {recordGuildActivity} from './guild-activity.mjs';
export async function sendGuildGroupMail(pool,accountId,id,input){
 if(typeof id!=='string'||!uuid.test(id)||!input||typeof input.subject!=='string'||!input.subject.trim()||input.subject.length>200||typeof input.body!=='string'||!input.body.trim()||input.body.length>10000)throw Error('invalid_request');
 if(input.operationId!==undefined&&(typeof input.operationId!=='string'||!uuid.test(input.operationId)))throw Error('invalid_request');
 id=id.toLowerCase();
 const hash=createHash('sha256').update(JSON.stringify([input.subject.trim(),input.body])).digest('hex');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  // Precheck ownership before locking any other character.
  if(!(await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[id,accountId])).rowCount)throw Error('not_found');
  const {rows:initial}=await c.query('SELECT m.character_id FROM guild_members own JOIN guild_members m ON m.guild_id=own.guild_id WHERE own.character_id=$1',[id]);
  const ids=[...new Set([id,...initial.map(r=>r.character_id)])];
  // Membership commands lock characters before guilds. Follow the same order
  // so mail recipient foreign-key checks cannot invert that lock order.
  await c.query('SELECT id FROM characters WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[ids]);
  const {rows:[own]}=await c.query('SELECT id,name FROM characters WHERE id=$1 AND account_id=$2',[id,accountId]);
  if(!own)throw Error('not_found');
  if(input.operationId){
   const {rows:[receipt]}=await c.query('SELECT request_hash,recipient_count FROM guild_group_receipts WHERE character_id=$1 AND operation_id=$2',[id,input.operationId]);
   if(receipt){if(receipt.request_hash!==hash)throw Error('operation_conflict');await c.query('COMMIT');return {recipientCount:receipt.recipient_count,replayed:true};}
  }
  const {rows:[member]}=await c.query('SELECT guild_id FROM guild_members WHERE character_id=$1',[id]);
  if(!member)throw Error('guild_forbidden');
  const {rows:[guild]}=await c.query('SELECT id,leader_id FROM guilds WHERE id=$1 FOR UPDATE',[member.guild_id]);
  const {rows:[actor]}=await c.query('SELECT permissions FROM guild_members WHERE guild_id=$1 AND character_id=$2',[member.guild_id,id]);
  if(!guild||!actor||(guild.leader_id!==id&&!actor.permissions.includes('group')))throw Error('guild_forbidden');
  const {rows:recipients}=await c.query('SELECT character_id FROM guild_members WHERE guild_id=$1 AND character_id<>$2',[guild.id,id]);
  if(recipients.some(r=>!ids.includes(r.character_id)))throw Error('guild_members_changed');
  const result=await c.query("INSERT INTO character_mail(recipient_id,sender_id,sender_label,subject,body) SELECT character_id,$2,$3,$4,$5 FROM guild_members WHERE guild_id=$1 AND character_id<>$2",[guild.id,id,own.name,input.subject.trim(),input.body]);
  await recordGuildActivity(c,guild.id,id,'group_mail',{recipientCount:result.rowCount});
  if(input.operationId)await c.query('INSERT INTO guild_group_receipts(character_id,operation_id,request_hash,recipient_count) VALUES($1,$2,$3,$4)',[id,input.operationId,hash,result.rowCount]);
  await c.query('COMMIT');return {recipientCount:result.rowCount};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
