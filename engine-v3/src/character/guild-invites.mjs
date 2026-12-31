import {loadGuildRules,guildCapacity} from '../content/guild-rules.mjs';
import {settleSpiritJob} from './spirit-session.mjs';
import {recordGuildActivity} from './guild-activity.mjs';
import {deliverMail} from './mail.mjs';
// Raport o zaproszeniu znika, gdy zaproszenie przestaje obowiązywać (anulowane, odrzucone, przyjęte).
const dropInviteMails=(c,characterId,guildId=null)=>c.query("DELETE FROM character_mail WHERE recipient_id=$1 AND action->>'type'='guild_invite' AND ($2::text IS NULL OR action->>'guildId'=$2)",[characterId,guildId]);
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
// Jedna droga do gildii dla przyjętego zaproszenia i przyjętej prośby. Wywołujący trzyma blokady postaci i gildii.
async function join(c,g,characterId){
 if((await c.query('SELECT 1 FROM guild_members WHERE character_id=$1',[characterId])).rowCount)throw Error('already_member');
 const capacity=guildCapacity(g.buildings,await loadGuildRules(c));
 const {rows:[count]}=await c.query('SELECT count(*) FROM guild_members WHERE guild_id=$1',[g.id]);
 if(Number(count.count)>=capacity)throw Error('guild_full');
 await settleSpiritJob(c,characterId);
 await c.query('INSERT INTO guild_members(character_id,guild_id) VALUES($1,$2)',[characterId,g.id]);
 await c.query('DELETE FROM guild_invites WHERE character_id=$1',[characterId]);
 await c.query('DELETE FROM guild_join_requests WHERE character_id=$1',[characterId]);
 await dropInviteMails(c,characterId);
 await recordGuildActivity(c,g.id,characterId,'join');
}
export async function guildInvites(pool,accountId,id){
 const {rows:[row]}=await pool.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[id,accountId]);
 if(!row)throw Error('not_found');
 const {rows:invites}=await pool.query('SELECT g.id AS guild_id,g.name,g.tag,i.created_at FROM guild_invites i JOIN guilds g ON g.id=i.guild_id JOIN characters c ON c.id=i.character_id WHERE i.character_id=$1 AND c.account_id=$2 ORDER BY i.created_at,g.id',[id,accountId]);
 const {rows:outgoing}=await pool.query('SELECT c.name,c.id AS character_id,i.created_at FROM guild_invites i JOIN characters c ON c.id=i.character_id JOIN guild_members m ON m.guild_id=i.guild_id JOIN characters own ON own.id=m.character_id WHERE own.id=$1 AND own.account_id=$2 ORDER BY i.created_at,c.id',[id,accountId]);
 // Prośby o dołączenie widzi tylko ten, kto może je rozpatrzyć.
 const {rows:requests}=await pool.query("SELECT c.name,c.level,c.id AS character_id,r.created_at FROM guild_join_requests r JOIN characters c ON c.id=r.character_id AND c.deleted_at IS NULL JOIN guilds g ON g.id=r.guild_id JOIN guild_members m ON m.guild_id=g.id JOIN characters own ON own.id=m.character_id WHERE own.id=$1 AND own.account_id=$2 AND (g.leader_id=own.id OR 'recruit'=ANY(m.permissions)) ORDER BY r.created_at,c.id",[id,accountId]);
 const {rows:asked}=await pool.query('SELECT guild_id FROM guild_join_requests WHERE character_id=$1',[id]);
 return {invites,outgoing,requests,requested:asked.map(r=>r.guild_id)};
}
export async function changeGuildInvite(pool,accountId,id,input){
 if(typeof id!=='string'||!uuid.test(id)||!input||!['invite','accept','decline','cancel','request','approve','reject'].includes(input.action)||typeof input.targetId!=='string'||(input.action==='invite'?(input.targetId.trim().length<1||input.targetId.trim().length>64):!uuid.test(input.targetId)))throw Error('invalid_request');
 id=id.toLowerCase();
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  let targetId=input.action==='invite'?input.targetId:input.targetId.toLowerCase();
  if(input.action==='invite'){
   const {rows:[precheck]}=await c.query('SELECT c.id,m.permissions,g.leader_id FROM characters c LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id WHERE c.id=$1 AND c.account_id=$2',[id,accountId]);
   if(!precheck)throw Error('not_found');
   if(precheck.leader_id!==id&&!precheck.permissions?.includes('recruit'))throw Error('guild_forbidden');
   // Z profilu przychodzi ID postaci (nazwy powtarzają się między kontami), z panelu gildii nazwa.
   const {rows:[target]}=await c.query('SELECT id FROM characters WHERE '+(uuid.test(targetId.trim())?'id=$1::uuid':'lower(name)=lower($1)')+' AND deleted_at IS NULL',[targetId.trim()]);
   if(!target)throw Error('invalid_request');
   targetId=target.id;
  }
  const ids=['invite','approve'].includes(input.action)?[id,targetId]:[id];
  await c.query('SELECT id FROM characters WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[ids]);
  if(!(await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[id,accountId])).rowCount)throw Error('not_found');
  const {rows:[member]}=await c.query('SELECT guild_id FROM guild_members WHERE character_id=$1',[id]);
  if(input.action==='invite'){
   if(!member)throw Error('guild_forbidden');
   const {rows:[g]}=await c.query('SELECT id,name,tag,leader_id FROM guilds WHERE id=$1 FOR UPDATE',[member.guild_id]);
   const {rows:[actor]}=await c.query('SELECT permissions FROM guild_members WHERE character_id=$1 AND guild_id=$2',[id,member.guild_id]);
   if(!g||!actor||(g.leader_id!==id&&!actor.permissions.includes('recruit')))throw Error('guild_forbidden');
   if(targetId===id||!(await c.query('SELECT id FROM characters WHERE id=$1',[targetId])).rowCount)throw Error('invalid_request');
   if((await c.query('SELECT 1 FROM guild_members WHERE character_id=$1',[targetId])).rowCount)throw Error('already_member');
   const result=await c.query('INSERT INTO guild_invites(guild_id,character_id,invited_by) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[g.id,targetId,id]);
   if(!result.rowCount)throw Error('invite_exists');
   await recordGuildActivity(c,g.id,id,'invite',{targetId});
   // Zaproszona postać dostaje raport; kliknięcie go prowadzi do zakładki Gildia, gdzie przyjmie albo odrzuci zaproszenie.
   await deliverMail(c,{recipientId:targetId,senderLabel:'Gildia',kind:'report',subject:('Zaproszenie do gildii '+g.name+(g.tag?' ['+g.tag+']':'')).slice(0,200),body:'Zaproszono Cię do gildii '+g.name+'. Kliknij raport, aby przejść do zakładki Gildia i odpowiedzieć na zaproszenie.',action:{type:'guild_invite',guildId:g.id}});
  }else if(input.action==='cancel'){
   // Anulować zaproszenie może przywódca albo członek z prawem rekrutacji; zaproszony znika z listy, a jego raport też.
   if(!member)throw Error('guild_forbidden');
   const {rows:[g]}=await c.query('SELECT id,leader_id FROM guilds WHERE id=$1 FOR UPDATE',[member.guild_id]);
   const {rows:[actor]}=await c.query('SELECT permissions FROM guild_members WHERE character_id=$1 AND guild_id=$2',[id,member.guild_id]);
   if(!g||!actor||(g.leader_id!==id&&!actor.permissions.includes('recruit')))throw Error('guild_forbidden');
   const removed=await c.query('DELETE FROM guild_invites WHERE guild_id=$1 AND character_id=$2',[g.id,targetId]);
   if(!removed.rowCount)throw Error('invite_missing');
   await dropInviteMails(c,targetId,g.id);
   await recordGuildActivity(c,g.id,id,'invite_cancel',{targetId});
  }else if(input.action==='request'){
   if(member)throw Error('already_member');
   const {rows:[g]}=await c.query('SELECT id FROM guilds WHERE id=$1 FOR UPDATE',[targetId]);
   if(!g)throw Error('not_found');
   const result=await c.query('INSERT INTO guild_join_requests(guild_id,character_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[g.id,id]);
   if(!result.rowCount)throw Error('request_exists');
  }else if(input.action==='approve'||input.action==='reject'){
   if(!member)throw Error('guild_forbidden');
   const {rows:[g]}=await c.query('SELECT id,leader_id,buildings FROM guilds WHERE id=$1 FOR UPDATE',[member.guild_id]);
   const {rows:[actor]}=await c.query('SELECT permissions FROM guild_members WHERE character_id=$1 AND guild_id=$2',[id,member.guild_id]);
   if(!g||!actor||(g.leader_id!==id&&!actor.permissions.includes('recruit')))throw Error('guild_forbidden');
   if(!(await c.query('SELECT 1 FROM guild_join_requests WHERE guild_id=$1 AND character_id=$2',[g.id,targetId])).rowCount)throw Error('request_missing');
   if(input.action==='approve'){
    if(!(await c.query('SELECT 1 FROM characters WHERE id=$1 AND deleted_at IS NULL',[targetId])).rowCount)throw Error('request_missing');
    await join(c,g,targetId);
   }else await c.query('DELETE FROM guild_join_requests WHERE guild_id=$1 AND character_id=$2',[g.id,targetId]);
  }else{
   const {rows:[g]}=await c.query('SELECT id,buildings FROM guilds WHERE id=$1 FOR UPDATE',[targetId]);
   if(!g||!(await c.query('SELECT 1 FROM guild_invites WHERE guild_id=$1 AND character_id=$2',[g.id,id])).rowCount)throw Error('invite_missing');
   if(input.action==='accept'){
    await join(c,g,id);
   }else{
    // Odrzucone zaproszenie znika z listy zaproszonych w gildii i z poczty odrzucającego.
    await c.query('DELETE FROM guild_invites WHERE guild_id=$1 AND character_id=$2',[g.id,id]);
    await dropInviteMails(c,id,g.id);
   }
  }
  await c.query('COMMIT');return {ok:true};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
