import {recordGuildActivity} from './guild-activity.mjs';
export async function updateGuildText(pool,accountId,characterId,input){
 if(!input||!['notes','message'].includes(input.field)||typeof input.text!=='string'||input.text.length>2000)throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
  if(!own.rowCount)throw Error('not_found');
  const {rows:[member]}=await c.query('SELECT m.guild_id,m.permissions,g.leader_id FROM guild_members m JOIN guilds g ON g.id=m.guild_id WHERE m.character_id=$1 FOR UPDATE OF g,m',[characterId]);
  if(!member||member.leader_id!==characterId&&!member.permissions.includes('notes'))throw Error('guild_forbidden');
  const field=input.field==='notes'?'notes':'message';
  // Legacy notes and internal announcement are two views of the same text.
  await c.query('UPDATE guilds SET notes=$2,message=$2 WHERE id=$1',[member.guild_id,input.text]);
  await recordGuildActivity(c,member.guild_id,characterId,'update_'+field);
  await c.query('COMMIT');return {field,text:input.text};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
