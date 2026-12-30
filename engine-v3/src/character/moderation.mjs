// Narzędzia GM i administratora wobec graczy. Każda zmiana trafia do admin_audit.
import {chatText,forgetChat} from './chat.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fields={status:['characterId'],ban:['characterId','reason'],unban:['characterId'],mute:['characterId','minutes'],delete_message:['messageId'],remove_avatar:['characterId'],rename_character:['characterId','name'],rename_guild:['characterId','name','tag']};
const named=(value,min,max)=>{const text=chatText(value);if(text===null||text.length<min||text.length>max)throw Error('invalid_name');return text;};
async function rolesOf(db,accountId){return (await db.query('SELECT role FROM account_roles WHERE account_id=$1',[accountId])).rows.map(r=>r.role);}
export async function moderate(pool,actorId,input){
 const {action}=input??{};
 if(!Object.hasOwn(fields,action)||Object.keys(input).some(key=>key!=='action'&&!fields[action].includes(key)))throw Error('invalid_request');
 if(action==='delete_message'?!/^\d{1,18}$/.test(input.messageId):!uuid.test(input.characterId))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const mine=await rolesOf(c,actorId);
  // Moderator (Bóg Światów, Bóg Zniszczenia) zarządza tylko czatem: podgląd stanu, wyciszenie i usuwanie wiadomości.
  const limited=!mine.includes('gm')&&!mine.includes('admin');
  if(limited&&(!mine.includes('moderator')||!['status','mute','delete_message'].includes(action)))throw Error('forbidden');
  let characterId=input.characterId,message=null;
  if(action==='delete_message'){
   ({rows:[message]}=await c.query('SELECT character_id,channel,body FROM chat_messages WHERE id=$1 FOR UPDATE',[input.messageId]));
   if(!message)throw Error('not_found');
   characterId=message.character_id;
  }
  // Usunięta postać nadal wskazuje konto, więc skasowanie jej nie chroni przed blokadą.
  const {rows:[target]}=await c.query('SELECT name,COALESCE(account_id,deleted_account_id) AS account_id FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
  if(!target)throw Error('not_found');
  const theirs=await rolesOf(c,target.account_id);
  // Administratora rusza tylko on sam, GM-a tylko administrator; siebie nie można zablokować ani wyciszyć.
  const self=target.account_id===actorId;
  if(action!=='status'&&(self?['ban','mute'].includes(action):theirs.includes('admin')||theirs.includes('gm')&&!mine.includes('admin')||limited&&theirs.includes('moderator')))throw Error('forbidden');
  const {rows:[guild]}=await c.query('SELECT g.id,g.name,g.tag FROM guild_members m JOIN guilds g ON g.id=m.guild_id WHERE m.character_id=$1',[characterId]);
  const details={};
  if(action==='ban'){
   const reason=named(input.reason,1,200);details.reason=reason;
   await c.query('UPDATE accounts SET banned_at=now(),ban_reason=$2 WHERE id=$1',[target.account_id,reason]);
   await c.query('DELETE FROM sessions WHERE account_id=$1',[target.account_id]);
  }else if(action==='unban'){
   await c.query('UPDATE accounts SET banned_at=NULL,ban_reason=NULL WHERE id=$1',[target.account_id]);
  }else if(action==='mute'){
   if(!Number.isInteger(input.minutes)||input.minutes<0||input.minutes>43200)throw Error('invalid_request');
   details.minutes=input.minutes;
   await c.query('UPDATE accounts SET muted_until=CASE WHEN $2::int=0 THEN NULL ELSE now()+make_interval(mins=>$2::int) END WHERE id=$1',[target.account_id,input.minutes]);
  }else if(action==='delete_message'){
   Object.assign(details,{channel:message.channel,body:message.body});
   await c.query('DELETE FROM chat_messages WHERE id=$1',[input.messageId]);
  }else if(action==='remove_avatar'){
   await c.query('DELETE FROM character_avatars WHERE character_id=$1',[characterId]);
  }else if(action==='rename_character'){
   const name=named(input.name,3,20);Object.assign(details,{from:target.name,to:name});
   await c.query('UPDATE characters SET name=$2 WHERE id=$1',[characterId,name]);
   await c.query('UPDATE chat_messages SET sender_name=$2 WHERE character_id=$1',[characterId,name]);
  }else if(action==='rename_guild'){
   if(!guild)throw Error('not_found');
   const name=named(input.name,3,30),tag=named(input.tag,1,5).toUpperCase();
   if(!/^[\p{L}0-9]{1,5}$/u.test(tag))throw Error('invalid_name');
   Object.assign(details,{from:guild.name+' ['+guild.tag+']',to:name+' ['+tag+']'});
   await c.query('UPDATE guilds SET name=$2,tag=$3 WHERE id=$1',[guild.id,name,tag]);
  }
  if(action!=='status')await c.query('INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,$2,$3,$4::jsonb)',[actorId,'moderation_'+action,characterId,JSON.stringify(details)]);
  const {rows:[state]}=await c.query(`SELECT c.name,a.banned_at AS "bannedAt",a.ban_reason AS "banReason",CASE WHEN a.muted_until>now() THEN a.muted_until END AS "mutedUntil",
   EXISTS(SELECT 1 FROM character_avatars v WHERE v.character_id=c.id) AS "hasAvatar",
   (SELECT json_build_object('name',g.name,'tag',g.tag) FROM guild_members m JOIN guilds g ON g.id=m.guild_id WHERE m.character_id=c.id) AS guild
   FROM characters c JOIN accounts a ON a.id=$2 WHERE c.id=$1`,[characterId,target.account_id]);
  await c.query('COMMIT');
  if(action!=='status')forgetChat(pool);
  return {characterId,...state};
 }catch(e){
  await c.query('ROLLBACK');
  if(e.code==='23505')throw Error('name_taken');
  throw e;
 }finally{c.release();}
}
export function moderationHandler(auth,pool){
 return async(req,path)=>{
  if(path!=='/api/v1/gm/moderation')return null;
  if(req.method!=='POST')return {status:405,headers:{Allow:'POST'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  if(!account.roles?.some(role=>role==='gm'||role==='admin'||role==='moderator'))return {status:403,body:{error:'forbidden'}};
  let input;
  try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error();chunks.push(chunk);}
   input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!input||typeof input!=='object'||Array.isArray(input))throw Error();
  }catch{return {status:400,body:{error:'invalid_request'}};}
  try{return {status:200,body:await moderate(pool,account.id,input)};}
  catch(e){
   const status={invalid_request:400,invalid_name:400,forbidden:403,not_found:404,name_taken:409}[e.message];
   if(!status)throw e;
   return {status,body:{error:e.message}};
  }
 };
}
