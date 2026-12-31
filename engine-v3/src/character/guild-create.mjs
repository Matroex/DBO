import {loadGuildRules} from '../content/guild-rules.mjs';
import {recordGuildActivity} from './guild-activity.mjs';
import {randomUUID} from 'node:crypto';
import {changeWallet} from '../economy/wallet.mjs';
export async function createGuild(pool,accountId,characterId,input){
 if(!input||typeof input.name!=='string'||typeof input.tag!=='string'||!['gold','zeni'].includes(input.currency))throw Error('invalid_request');
 const name=input.name.trim(),tag=input.tag.trim().toUpperCase();
 if(name.length<3||name.length>30||!/^[\p{L}0-9]{1,5}$/u.test(tag))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  const rules=await loadGuildRules(c),cost=rules.creation[input.currency];
  if(input.expectedCost!==undefined&&input.expectedCost!==cost)throw Error('guild_price_conflict');
  const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
  if(!own.rowCount)throw Error('not_found');
  const membership=await c.query('SELECT guild_id FROM guild_members WHERE character_id=$1',[characterId]);
  if(membership.rowCount)throw Error('already_member');
  // Skrót jest kluczem wypowiadania wojen, więc dwie gildie nie mogą mieć takiego samego (bez względu na wielkość liter).
  if((await c.query('SELECT 1 FROM guilds WHERE lower(tag)=lower($1)',[tag])).rowCount)throw Error('guild_tag_taken');
  if((await c.query('SELECT 1 FROM guilds WHERE lower(name)=lower($1)',[name])).rowCount)throw Error('guild_name_taken');
  const {rows:[guild]}=await c.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id,name,tag,level,leader_id',[name,tag,characterId]);
  if(cost>0)await changeWallet(c,{characterId,currencyId:input.currency,delta:-BigInt(cost),operationId:randomUUID(),reason:'guild_creation'});
  await c.query('INSERT INTO guild_members(character_id,guild_id) VALUES($1,$2)',[characterId,guild.id]);
  await c.query('DELETE FROM guild_invites WHERE character_id=$1',[characterId]);
  await c.query('DELETE FROM guild_join_requests WHERE character_id=$1',[characterId]);
  await recordGuildActivity(c,guild.id,characterId,'create');
  await c.query('COMMIT');
  return guild;
 }catch(e){await c.query('ROLLBACK');if(e.code==='23505')throw Error(e.constraint==='guilds_tag_unique'?'guild_tag_taken':'guild_name_taken');throw e;}finally{c.release();}
}
