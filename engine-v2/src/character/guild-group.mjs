import {recordGuildActivity} from './guild-activity.mjs';
export async function sendGuildGroupMail(pool,accountId,id,input){
 if(!input||typeof input.subject!=='string'||!input.subject.trim()||input.subject.length>200||typeof input.body!=='string'||!input.body.trim()||input.body.length>10000)throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const {rows:[own]}=await c.query('SELECT id,name FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,accountId]);
  if(!own)throw Error('not_found');
  const {rows:[member]}=await c.query('SELECT guild_id FROM guild_members WHERE character_id=$1',[id]);
  if(!member)throw Error('guild_forbidden');
  const {rows:[guild]}=await c.query('SELECT id,leader_id FROM guilds WHERE id=$1 FOR UPDATE',[member.guild_id]);
  const {rows:[actor]}=await c.query('SELECT permissions FROM guild_members WHERE guild_id=$1 AND character_id=$2',[member.guild_id,id]);
  if(!guild||!actor||(guild.leader_id!==id&&!actor.permissions.includes('group')))throw Error('guild_forbidden');
  const result=await c.query("INSERT INTO character_mail(recipient_id,sender_id,sender_label,subject,body) SELECT character_id,$2,$3,$4,$5 FROM guild_members WHERE guild_id=$1 AND character_id<>$2",[guild.id,id,own.name,input.subject.trim(),input.body]);
  await recordGuildActivity(c,guild.id,id,'group_mail',{recipientCount:result.rowCount});
  await c.query('COMMIT');return {recipientCount:result.rowCount};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
