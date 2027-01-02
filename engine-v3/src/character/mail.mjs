import {grantItem,restoreStack,restackBag,defaultBagCapacity} from '../inventory/repository.mjs';
import {chatText} from './chat.mjs';
import {publishedRevisionId,revisionItems} from '../content/content-cache.mjs';
import {allowedUpgrade} from '../content/upgrade-limit.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const unclaimedSql='recipient_id=$1 AND attachment IS NOT NULL AND claimed_at IS NULL AND expires_at>now()';
export const mailPageSize=10,mailKinds=['message','report','system'];
// kind: undefined = wszystkie; 'support' = wspólna skrzynka GM (tylko dla GM/admina).
export async function characterInbox(pool,accountId,id,page=1,kind=undefined){
 if(typeof id!=='string'||!uuid.test(id)||!Number.isSafeInteger(page)||page<1||page>1000000||(kind!==undefined&&kind!=='support'&&!mailKinds.includes(kind)))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 const {rows:[own]}=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[id,accountId]);
 if(!own)throw Error('not_found');
 const {rows:[{n:claimable}]}=await c.query('SELECT count(*)::int AS n FROM character_mail WHERE '+unclaimedSql,[id]);
 const {rows:kindRows}=await c.query('SELECT m.kind,count(*) FILTER (WHERE m.read_at IS NULL)::int AS unread FROM character_mail m WHERE m.recipient_id=$1 AND m.expires_at>now() GROUP BY m.kind',[id]);
 const unreadKinds=Object.fromEntries(mailKinds.map(k=>[k,kindRows.find(r=>r.kind===k)?.unread??0]));
 const isGm=(await c.query("SELECT 1 FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin')",[accountId])).rowCount>0;
 if(kind==='support'){
  if(!isGm)throw Error('forbidden');
  const {rows:[s]}=await c.query('SELECT count(*)::text AS total,count(*) FILTER (WHERE read_at IS NULL)::text AS unread FROM support_mail WHERE expires_at>now()');
  const {rows:support}=await c.query('SELECT id,sender_label,subject,body,created_at,read_at,NULL::timestamptz AS claimed_at,NULL::jsonb AS attachment FROM support_mail WHERE expires_at>now() ORDER BY created_at DESC,id DESC LIMIT $1 OFFSET $2',[mailPageSize,(page-1)*mailPageSize]);
  await c.query('COMMIT');return {messages:support,page,pageSize:mailPageSize,total:s.total,unread:s.unread,unreadKinds,isGm,claimable};
 }
 const {rows:[counts]}=await c.query('SELECT count(*)::text AS total,count(*) FILTER (WHERE m.read_at IS NULL)::text AS unread FROM character_mail m JOIN characters c ON c.id=m.recipient_id WHERE c.id=$1 AND c.account_id=$2 AND m.expires_at>now() AND ($3::text IS NULL OR m.kind=$3)',[id,accountId,kind??null]);
 const {rows:messages}=await c.query('SELECT m.id,m.kind,m.sender_id,m.sender_label,m.subject,m.body,m.created_at,m.read_at,m.claimed_at,m.attachment,m.action FROM character_mail m JOIN characters c ON c.id=m.recipient_id WHERE c.id=$1 AND c.account_id=$2 AND m.expires_at>now() AND ($4::text IS NULL OR m.kind=$4) ORDER BY m.created_at DESC,m.id DESC LIMIT '+mailPageSize+' OFFSET $3',[id,accountId,(page-1)*mailPageSize,kind??null]);
 // Nazwa dochodzi przy odczycie, więc mają ją też wiadomości wysłane wcześniej.
 if(messages.some(m=>m.attachment)){
  const items=await revisionItems(c,await publishedRevisionId(c));
  for(const {attachment:a} of messages)if(a)a.name=items.get(a.definitionId)?.name;
 }
 await c.query('COMMIT');return {messages,page,pageSize:mailPageSize,total:counts.total,unread:counts.unread,unreadKinds,isGm,claimable};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
// Plakietka poczty w HUD. Warunki jak w skrzynce, liście znajomych i zaproszeniach do gildii.
export async function mailCounts(pool,accountId,id){
 if(typeof id!=='string'||!uuid.test(id))throw Error('invalid_request');
 const {rows:[counts]}=await pool.query('SELECT (SELECT count(*)::int FROM character_mail m WHERE m.recipient_id=c.id AND m.expires_at>now() AND m.read_at IS NULL) AS mail,(SELECT count(*)::int FROM character_friends f JOIN characters o ON o.id=f.requester_id WHERE f.addressee_id=c.id AND f.accepted_at IS NULL AND o.deleted_at IS NULL) AS friends,(SELECT count(*)::int FROM guild_invites i WHERE i.character_id=c.id) AS guild FROM characters c WHERE c.id=$1 AND c.account_id=$2',[id,accountId]);
 if(!counts)throw Error('not_found');
 return counts;
}
export async function markMailRead(pool,accountId,id,messageId){
 if(typeof id!=='string'||!uuid.test(id)||typeof messageId!=='string'||!uuid.test(messageId))throw Error('invalid_request');
 const result=await pool.query('UPDATE character_mail m SET read_at=COALESCE(m.read_at,now()) FROM characters c WHERE m.recipient_id=c.id AND c.id=$1 AND c.account_id=$2 AND m.id=$3 RETURNING m.id,m.read_at',[id,accountId,messageId]);
 if(result.rowCount)return {message:result.rows[0]};
 // Wspólna skrzynka Support: widoczna tylko dla GM i twórcy.
 const support=await pool.query("UPDATE support_mail SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND EXISTS(SELECT 1 FROM characters c JOIN account_roles r ON r.account_id=c.account_id WHERE c.id=$2 AND c.account_id=$3 AND r.role IN ('gm','admin')) RETURNING id,read_at",[messageId,id,accountId]);
 if(!support.rowCount)throw Error('not_found');
 return {message:support.rows[0]};
}
// Rozmowa z nadawcą otwartej wiadomości (ta sama osoba i ten sam temat, z „Re:” traktowanym jak ten sam wątek): odebrane i wysłane przez Ciebie, najnowsze na górze.
export async function mailThread(pool,accountId,id,messageId){
 if(typeof id!=='string'||!uuid.test(id)||typeof messageId!=='string'||!uuid.test(messageId))throw Error('invalid_request');
 const {rows:[m]}=await pool.query('SELECT m.sender_id,m.subject FROM character_mail m JOIN characters c ON c.id=m.recipient_id WHERE m.id=$1 AND c.id=$2 AND c.account_id=$3',[messageId,id,accountId]);
 if(!m)throw Error('not_found');
 if(!m.sender_id)return {messages:[]};
 const {rows}=await pool.query("SELECT m.id,m.sender_id,m.sender_label,m.subject,m.body,m.created_at,(m.sender_id=$1) AS own FROM character_mail m WHERE ((m.recipient_id=$1 AND m.sender_id=$2) OR (m.sender_id=$1 AND m.recipient_id=$2)) AND regexp_replace(m.subject,'^(Re: )+','')=regexp_replace($3,'^(Re: )+','') AND m.expires_at>now() ORDER BY m.created_at DESC,m.id DESC LIMIT 50",[id,m.sender_id,m.subject]);
 return {messages:rows};
}
// Zapis walki z raportu: tylko adresat raportu może go odtworzyć. Wynik jest z perspektywy atakującego, nicki i avatary obu stron są w raporcie.
export async function mailBattle(pool,accountId,id,messageId){
 if(typeof id!=='string'||!uuid.test(id)||typeof messageId!=='string'||!uuid.test(messageId))throw Error('invalid_request');
 const {rows:[m]}=await pool.query("SELECT m.action FROM character_mail m JOIN characters c ON c.id=m.recipient_id WHERE m.id=$1 AND c.id=$2 AND c.account_id=$3 AND m.action->>'type'='battle'",[messageId,id,accountId]);
 if(!m)throw Error('not_found');
 const {rows:[record]}=await pool.query('SELECT result FROM battle_records WHERE id=$1',[m.action.battleId]);
 if(!record)throw Error('not_found');
 return {battle:{battleId:m.action.battleId,...record.result},attacker:m.action.attacker,defender:m.action.defender,enemyIsPlayer:Boolean(m.action.enemyIsPlayer)};
}
// Kasuje do 10 wiadomości naraz (z zakładek lub ze skrzynki Support dla GM).
export async function deleteMail(pool,accountId,id,ids){
 if(typeof id!=='string'||!uuid.test(id)||!Array.isArray(ids)||!ids.length||ids.length>mailPageSize||ids.some(x=>typeof x!=='string'||!uuid.test(x)))throw Error('invalid_request');
 const own=await pool.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2',[id,accountId]);
 if(!own.rowCount)throw Error('not_found');
 // Przesyłki bez terminu (nagrody i rzeczy przy pełnym plecaku) znikają dopiero po odebraniu.
 const mine=await pool.query("DELETE FROM character_mail WHERE recipient_id=$1 AND id=ANY($2::uuid[]) AND NOT (attachment IS NOT NULL AND claimed_at IS NULL AND expires_at='infinity') RETURNING id",[id,ids]);
 const support=await pool.query("DELETE FROM support_mail WHERE id=ANY($2::uuid[]) AND EXISTS(SELECT 1 FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin')) RETURNING id",[accountId,ids]);
 return {deleted:mine.rowCount+support.rowCount};
}
// Internal server operation. The caller is responsible for authorizing the sender and validating attachment definitions.
export async function deliverMail(client,{recipientId,senderId=null,senderLabel,subject,body,attachment=null,action=null,kind=senderId===null?'system':'message',keep=false}){
 if(typeof recipientId!=='string'||!uuid.test(recipientId)||typeof senderLabel!=='string'||senderLabel.length<1||senderLabel.length>64||typeof subject!=='string'||!subject.trim()||subject.length>200||typeof body!=='string'||body.length>10000)throw Error('invalid_request');
 if(senderId!==null&&(typeof senderId!=='string'||!uuid.test(senderId))||!mailKinds.includes(kind))throw Error('invalid_request');
 // Czas zapisu, nie startu transakcji: limit wysyłki liczy różne created_at, a dwie wysyłki czekające na tę samą blokadę startują razem.
 const {rows:[message]}=await client.query('INSERT INTO character_mail(recipient_id,sender_id,sender_label,subject,body,attachment,kind,action,created_at,expires_at) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8::jsonb,clock_timestamp(),CASE WHEN $9 THEN \'infinity\'::timestamptz ELSE clock_timestamp()+interval \'14 days\' END) RETURNING id,created_at',[recipientId,senderId,senderLabel,subject,body,attachment===null?null:JSON.stringify(attachment),kind,action===null?null:JSON.stringify(action),keep]);
 return message;
}

// Nagroda bez okna: do plecaka, a gdy jej część jest pełna, na pocztę bez terminu ważności.
export async function grantOrMail(c,{characterId,revisionId,definitionId,qualityId,quantity,bound=false,enhancement=0,senderLabel,subject='Nagroda czeka na poczcie'}){
 try{
  enhancement=await allowedUpgrade(c,definitionId,enhancement);
  const items=await grantItem(c,{characterId,revisionId,definitionId,qualityId,quantity,capacity:defaultBagCapacity,bound});
  if(enhancement)await c.query('UPDATE inventory_items SET upgrade_level=$3 WHERE id=ANY($1::uuid[]) AND character_id=$2',[items.map(i=>i.id),characterId,enhancement]);
  return items;
 }catch(e){
  if(e.message!=='Inventory full')throw e;
  const {rows:[def]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revisionId,definitionId]);
  // Jedna przesyłka to jedno pole przy odbiorze: stos materiału albo jedna sztuka sprzętu.
  const step=def.data.stackable?4000:1;
  for(let left=quantity;left>0;left-=step)await deliverMail(c,{recipientId:characterId,senderLabel,subject,body:(def.data.name??definitionId)+' — brak wolnego miejsca w ekwipunku. Zrób miejsce i odbierz załącznik.',keep:true,
   attachment:/** @type {any} */({definitionId,qualityId,quantity:Math.min(left,step),...bound&&{bound},...enhancement&&{enhancement}})});
  return [];
 }
}
// Wiadomość od gracza do gracza (przycisk na cudzym profilu). Bez załączników.
export async function sendPlayerMail(pool,accountId,id,input){
 const subject=chatText(input?.subject),body=typeof input?.body==='string'?input.body.trim():'';
 // Treść może mieć nowe linie i tabulatory; inne znaki sterujące (np. NUL) odrzuciłaby baza.
 if(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/.test(body))throw Error('invalid_request');
 const toSupport=input?.support===true;
 if(typeof id!=='string'||!uuid.test(id)||(!toSupport&&!(typeof input?.recipientId==='string'&&uuid.test(input.recipientId))&&!(typeof input?.recipientName==='string'&&input.recipientName.trim().length>=1&&input.recipientName.length<=64))||!subject||subject.length>100||!body||body.length>2000)throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  // Blokada konta serializuje wysyłki, więc limitu nie da się obejść równoległymi żądaniami.
  const {rows:[account]}=await c.query('SELECT muted_until>now() AS muted FROM accounts WHERE id=$1 FOR UPDATE',[accountId]);
  const {rows:[own]}=await c.query('SELECT name FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL',[id,accountId]);
  if(!own)throw Error('not_found');
  if(account?.muted)throw Error('chat_muted');
  let recipientId=null;
  if(!toSupport){
   recipientId=input.recipientId?input.recipientId.toLowerCase():(await c.query('SELECT id FROM characters WHERE lower(name)=lower($1) AND deleted_at IS NULL',[input.recipientName.trim()])).rows[0]?.id;
   // Blokada wiersza: list wysyłany w chwili pakowania adresata nie trafi do skrzyni.
   if(!recipientId||!(await c.query('SELECT 1 FROM characters WHERE id=$1 AND deleted_at IS NULL FOR SHARE',[recipientId])).rowCount)throw Error('not_found');
   if(recipientId===id.toLowerCase())throw Error('invalid_request');
   // Do postaci twórcy gry nie pisze się prywatnie (od tego jest Support).
   if((await c.query("SELECT 1 FROM characters ch JOIN account_roles r ON r.account_id=ch.account_id WHERE ch.id=$1 AND r.role='admin'",[recipientId])).rowCount)throw Error('mail_blocked');
  }
  const {rows:[sent]}=await c.query("SELECT (SELECT count(DISTINCT m.created_at) FROM character_mail m JOIN characters s ON s.id=m.sender_id WHERE (s.account_id=$1 OR s.deleted_account_id=$1) AND m.created_at>now()-interval '1 minute')::int+(SELECT count(*) FROM support_mail m JOIN characters s ON s.id=m.sender_id WHERE s.account_id=$1 AND m.created_at>now()-interval '1 minute')::int AS n",[accountId]);
  if(sent.n>=5)throw Error('rate_limited');
  if(toSupport)await c.query('INSERT INTO support_mail(sender_id,sender_label,subject,body) VALUES($1,$2,$3,$4)',[id,own.name,subject,body]);
  else await deliverMail(c,{recipientId,senderId:id,senderLabel:own.name,subject,body});
  await c.query('COMMIT');return {sent:true};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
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
  // rows ma tylko przesyłka z migracji zakładek (pisze ją serwer), z ilością ponad limit nagród.
  if(typeof a.definitionId!=='string'||typeof a.qualityId!=='string'||!a.rows&&(!Number.isSafeInteger(a.quantity)||a.quantity<1||a.quantity>4000))throw Error('mail_invalid_attachment');
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('mail_invalid_attachment');
  const items=a.rows?await restoreStack(c,{characterId:id,revisionId:revision.id,attachment:a})
   :await grantItem(c,{characterId:id,revisionId:revision.id,definitionId:a.definitionId,qualityId:a.qualityId,quantity:a.quantity,capacity:defaultBagCapacity,upgradeLevel:a.upgradeLevel??0,bound:!!a.bound});
  if(a.enhancement)await c.query('UPDATE inventory_items SET upgrade_level=$3 WHERE id=ANY($1::uuid[]) AND character_id=$2',[items.map(i=>i.id),id,await allowedUpgrade(c,a.definitionId,a.enhancement)]);
  await c.query('UPDATE character_mail SET claimed_at=now(),read_at=COALESCE(read_at,now()) WHERE id=$1',[messageId]);
  await c.query('COMMIT');return {ok:true,items};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
// „Odbierz wszystkie”: ta sama ścieżka co pojedynczy odbiór, każda wiadomość w swojej transakcji, więc porażka jednej nie cofa innych.
export async function claimAllMailAttachments(pool,accountId,id){
 if(typeof id!=='string'||!uuid.test(id))throw Error('invalid_request');
 if(!(await pool.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2',[id,accountId])).rowCount)throw Error('not_found');
 // Najpierw te z terminem: przepadłyby, gdyby zabrakło na nie miejsca.
 const {rows}=await pool.query('SELECT id FROM character_mail WHERE '+unclaimedSql+' ORDER BY expires_at,created_at,id',[id]);
 let claimed=0;
 for(const {id:messageId} of rows){
  const claim=async()=>{if(!(await claimMailAttachment(pool,accountId,id,messageId)).replayed)claimed++;};
  try{
   try{await claim();}
   catch(e){
    if(e.message!=='Inventory full')throw e;
    // Ten sam materiał mógł zająć kilka pól; scalenie (jak przy odczycie plecaka) może zwolnić miejsce.
    await restack(pool,accountId,id);await claim();
   }
  }catch(e){
   if(!['Inventory full','not_found','mail_invalid_attachment','Unknown item','Invalid item definition or quality'].includes(e.message))console.error('Mail claim failed:',messageId,e.code??e.message);
  }
 }
 const {rows:[{n:left}]}=await pool.query('SELECT count(*)::int AS n FROM character_mail WHERE '+unclaimedSql,[id]);
 return {claimed,left};
}
async function restack(pool,accountId,id){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  if((await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,accountId])).rowCount)await restackBag(c,id);
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
