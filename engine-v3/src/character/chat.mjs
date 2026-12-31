import {windowCounter} from '../auth/http.mjs';
import {addMedalProgress} from './medals.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/chat\/(general|trade|help|guild|unread)$/i;
const channelNames=['general','trade','help','guild'];
// Znaki sterujące, końce linii i odwracające kierunek tekstu pozwalałyby podszywać się pod cudze wiersze.
const forbidden=/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u;
export function chatText(value){
 if(typeof value!=='string'||forbidden.test(value))return null;
 const text=value.trim();
 return text&&text.length<=200?text:null;
}
// Liczby nowszych cudzych wiadomości (najwyżej 100 na kanał). Kanał bez „since”: licznik 0 i punkt startu w „seen”.
async function unreadCounts(pool,characterId,guildId,since){
 // Po zmianie gildii klient przysyła stare ID, więc wiadomości sprzed dołączenia odcina data.
 const joined=' AND created_at>=(SELECT joined_at FROM guild_members WHERE character_id=$3)';
 const channels={};
 for(const channel of channelNames){
  if(channel==='guild'&&!guildId)continue;
  // Warunki pasują do częściowych indeksów, ale planer może wybrać klucz główny: przy planie ogólnym
  // cichy kanał czyta wtedy całą tabelę (ok. 40 ms na 500 tys. wierszy).
  const where=channel==='guild'?'guild_id=$1':'guild_id IS NULL AND channel=$1';
  const {rows:[row]}=await pool.query('SELECT CASE WHEN $2::bigint IS NULL THEN 0 ELSE (SELECT count(*)::int FROM (SELECT 1 FROM chat_messages WHERE '+where+' AND id>$2 AND character_id<>$3'+(channel==='guild'?joined:'')+' LIMIT 100) newer) END AS unread,COALESCE($2::bigint,(SELECT max(id) FROM chat_messages WHERE '+where+'),0)::text AS seen',[channel==='guild'?guildId:channel,since.get(channel),characterId]);
  channels[channel]=row;
 }
 return channels;
}
// Otwarty czat pyta o 50 wierszy co kilka sekund, więc widzowie kanału dzielą jeden odczyt przez chatRowsTtlMs.
// W pamięci leżą tylko dane wspólne dla kanału: dostęp, „mine” i „characterId” liczy każde żądanie osobno.
// Wysłanie i moderacja czyszczą pamięć; zmiany avatara, poziomu, tytułu, gildii i nazwy przez gracza
// widać najpóźniej po tym czasie. shortcut: pamięć jednego procesu; przy wielu procesach potrzebne wspólne unieważnianie.
export const chatRowsTtlMs=2000;
const caches=new WeakMap();
export function forgetChat(pool){caches.delete(pool);}
function channelRows(pool,channel,guildId){
 let cache=caches.get(pool);
 if(!cache)caches.set(pool,cache=new Map());
 const key=guildId?'guild:'+guildId:channel;
 let entry=cache.get(key);
 if(!entry||Date.now()-entry.at>=chatRowsTtlMs){
  const rows=pool.query('SELECT m.id::text,m.sender_name AS name,m.body,m.created_at AS "createdAt",m.character_id AS "characterId",c.level,(SELECT sha256 FROM character_avatars WHERE character_id=c.id) AS avatar,(SELECT g.tag FROM guild_members gm JOIN guilds g ON g.id=gm.guild_id WHERE gm.character_id=c.id) AS "guildTag",(SELECT gm.guild_id FROM guild_members gm WHERE gm.character_id=c.id) AS "guildId",COALESCE((SELECT true FROM account_roles r WHERE r.account_id=c.account_id AND r.role IN (\'gm\',\'admin\') LIMIT 1),false) AS gm,CASE WHEN EXISTS(SELECT 1 FROM account_roles r WHERE r.account_id=c.account_id AND r.role=\'admin\') THEN \'creator\' WHEN EXISTS(SELECT 1 FROM account_roles r WHERE r.account_id=c.account_id AND r.role=\'gm\') OR EXISTS(SELECT 1 FROM character_titles t WHERE t.character_id=c.id AND t.title_id=\'title-zeno\') THEN \'zeno\' WHEN EXISTS(SELECT 1 FROM character_titles t WHERE t.character_id=c.id AND t.title_id=\'title-bog-zniszczenia\') THEN \'destruction\' WHEN EXISTS(SELECT 1 FROM character_titles t WHERE t.character_id=c.id AND t.title_id=\'title-bog-swiatow\') THEN \'worlds\' END AS rank FROM chat_messages m LEFT JOIN characters c ON c.id=m.character_id WHERE '+(guildId?'m.guild_id=$1':'m.guild_id IS NULL AND m.channel=$1')+' ORDER BY m.id DESC LIMIT 50',[guildId??channel]).then(result=>result.rows.reverse());
  cache.set(key,entry={at:Date.now(),rows});
  // Błąd nie zostaje w pamięci; dostaje go każdy, kto czekał na ten odczyt.
  rows.catch(()=>{if(cache.get(key)===entry)cache.delete(key);});
 }
 return entry.rows;
}
export function chatHandler(auth,pool){
 // 5 wiadomości na 10 sekund z jednego konta, niezależnie od postaci i kanału.
 const sent=windowCounter(10000);
 return async(req,path)=>{
  const match=pattern.exec(path);if(!match)return null;
  const id=match[1].toLowerCase(),channel=match[2].toLowerCase();
  const allow=channel==='unread'?['GET']:['GET','POST'];
  if(!allow.includes(req.method))return {status:405,headers:{Allow:allow.join(', ')},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  const {rows:[own]}=await pool.query('SELECT c.name,g.guild_id,CASE WHEN a.muted_until>now() THEN a.muted_until END AS muted_until FROM characters c JOIN accounts a ON a.id=c.account_id LEFT JOIN guild_members g ON g.character_id=c.id WHERE c.id=$1 AND c.account_id=$2',[id,account.id]);
  if(!own)return {status:404,body:{error:'not_found'}};
  if(channel==='unread'){
   const params=new URL(req.url,'http://localhost').searchParams,since=new Map();
   for(const name of channelNames){
    const value=params.get(name);
    if(value!==null&&!/^\d{1,18}$/.test(value))return {status:400,body:{error:'invalid_request'}};
    since.set(name,value);
   }
   return {status:200,body:{inGuild:!!own.guild_id,channels:await unreadCounts(pool,id,own.guild_id,since)}};
  }
  if(channel==='guild'&&!own.guild_id)return {status:403,body:{error:'chat_no_guild'}};
  const guildId=channel==='guild'?own.guild_id:null;
  if(req.method==='GET'){
   // shortcut: zawsze 50 ostatnich wiadomości; kursor albo WebSocket, gdy graczy będzie dużo.
   const shared=await channelRows(pool,channel,guildId);
   const fullModeration=account.roles?.some(role=>role==='gm'||role==='admin')===true;
   // Moderator czatu (Bóg Światów, Bóg Zniszczenia) też widzi autorów, ale ma tylko wyciszanie i usuwanie wiadomości.
   const canModerate=fullModeration||account.roles?.includes('moderator')===true;
   // Identyfikator autora dostaje tylko moderator.
   const messages=shared.map(({characterId,...row})=>({...row,mine:characterId===id,...(canModerate?{characterId}:{})}));
   return {status:200,body:{messages,inGuild:!!own.guild_id,canModerate,fullModeration}};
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
  forgetChat(pool);
  await addMedalProgress(pool,id,'chat_messages').catch(()=>{});
  return {status:201,body:{id:message.id}};
 };
}
