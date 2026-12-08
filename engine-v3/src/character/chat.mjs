import {windowCounter} from '../auth/http.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/chat\/(general|trade|help|guild)$/i;
// Znaki sterujące, końce linii i odwracające kierunek tekstu pozwalałyby podszywać się pod cudze wiersze.
const forbidden=/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u;
export function chatText(value){
 if(typeof value!=='string'||forbidden.test(value))return null;
 const text=value.trim();
 return text&&text.length<=200?text:null;
}
export function chatHandler(auth,pool){
 // 5 wiadomości na 10 sekund z jednego konta, niezależnie od postaci i kanału.
 const sent=windowCounter(10000);
 return async(req,path)=>{
  const match=pattern.exec(path);if(!match)return null;
  const id=match[1].toLowerCase(),channel=match[2].toLowerCase();
  if(req.method!=='GET'&&req.method!=='POST')return {status:405,headers:{Allow:'GET, POST'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  const {rows:[own]}=await pool.query('SELECT c.name,g.guild_id,CASE WHEN a.muted_until>now() THEN a.muted_until END AS muted_until FROM characters c JOIN accounts a ON a.id=c.account_id LEFT JOIN guild_members g ON g.character_id=c.id WHERE c.id=$1 AND c.account_id=$2',[id,account.id]);
  if(!own)return {status:404,body:{error:'not_found'}};
  if(channel==='guild'&&!own.guild_id)return {status:403,body:{error:'chat_no_guild'}};
  const guildId=channel==='guild'?own.guild_id:null;
  if(req.method==='GET'){
   // shortcut: zawsze 50 ostatnich wiadomości co kilka sekund; kursor albo WebSocket, gdy graczy będzie dużo.
   const {rows}=await pool.query('SELECT id::text,sender_name AS name,body,created_at AS "createdAt",character_id=$1 AS mine,character_id AS "characterId" FROM chat_messages WHERE '+(guildId?'guild_id=$2':'guild_id IS NULL AND channel=$2')+' ORDER BY chat_messages.id DESC LIMIT 50',[id,guildId??channel]);
   const canModerate=account.roles?.some(role=>role==='gm'||role==='admin')===true;
   // Identyfikator autora dostaje tylko moderator.
   if(!canModerate)for(const row of rows)delete row.characterId;
   return {status:200,body:{messages:rows.reverse(),inGuild:!!own.guild_id,canModerate}};
  }
  let text=null;
  try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error();chunks.push(chunk);}
   text=chatText(JSON.parse(Buffer.concat(chunks).toString('utf8'))?.body);
  }catch{}
  if(text===null)return {status:400,body:{error:'invalid_request'}};
  if(own.muted_until)return {status:403,body:{error:'chat_muted'}};
  if(sent.add(account.id)>5)return {status:429,body:{error:'rate_limited'}};
  const {rows:[message]}=await pool.query('INSERT INTO chat_messages(channel,guild_id,character_id,sender_name,body) VALUES($1,$2,$3,$4,$5) RETURNING id::text',[channel,guildId,id,own.name,text]);
  // Co setna wiadomość sprząta rozmowy starsze niż 30 dni.
  if(Number(message.id)%100===0)await pool.query("DELETE FROM chat_messages WHERE created_at<now()-interval '30 days'");
  return {status:201,body:{id:message.id}};
 };
}
