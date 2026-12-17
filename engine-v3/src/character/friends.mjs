import {windowCounter} from '../auth/http.mjs';
import {deliverMail} from './mail.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
// shortcut: stały limit; gdy powstanie sklep, dokupione miejsca (za Zeni) doliczyć tutaj per postać.
export const friendLimit=5;
const person="c.id,c.name,c.level,(SELECT sha256 FROM character_avatars v WHERE v.character_id=c.id) AS avatar";
// Przyjęci znajomi postaci; także do cudzego profilu.
export async function friendsOf(db,id){
 const {rows}=await db.query(`SELECT ${person} FROM character_friends f JOIN characters c ON c.id=CASE WHEN f.requester_id=$1 THEN f.addressee_id ELSE f.requester_id END WHERE (f.requester_id=$1 OR f.addressee_id=$1) AND f.accepted_at IS NOT NULL AND c.deleted_at IS NULL ORDER BY lower(c.name),c.id`,[id]);
 return rows;
}
export async function characterFriends(pool,accountId,id){
 if(typeof id!=='string'||!uuid.test(id))throw Error('invalid_request');
 if(!(await pool.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2',[id,accountId])).rowCount)throw Error('not_found');
 const pending=(mine,other)=>pool.query(`SELECT ${person} FROM character_friends f JOIN characters c ON c.id=f.${other} WHERE f.${mine}=$1 AND f.accepted_at IS NULL AND c.deleted_at IS NULL ORDER BY f.created_at,c.id`,[id]);
 const [friends,incoming,outgoing]=await Promise.all([friendsOf(pool,id),pending('addressee_id','requester_id'),pending('requester_id','addressee_id')]);
 return {friends,incoming:incoming.rows,outgoing:outgoing.rows};
}
export async function changeFriend(pool,accountId,id,input){
 const target=input?.targetId;
 if(typeof id!=='string'||!uuid.test(id)||typeof target!=='string'||!uuid.test(target)||target.toLowerCase()===id.toLowerCase()||!['invite','accept','cancel','remove'].includes(input.action))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  // Obie postacie w stałej kolejności: limity i równoległe zaproszenia nie miną się.
  await c.query('SELECT id FROM characters WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[id,target]]);
  if(!(await c.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL',[id,accountId])).rowCount)throw Error('not_found');
  const pair='((requester_id=$1 AND addressee_id=$2) OR (requester_id=$2 AND addressee_id=$1))';
  const {rows:[row]}=await c.query('SELECT requester_id,accepted_at FROM character_friends WHERE '+pair,[id,target]);
  let status;
  // „cancel” odrzuca albo cofa tylko oczekujące zaproszenie, więc spóźnione kliknięcie nie zerwie przyjaźni.
  if(['cancel','remove'].includes(input.action)){await c.query('DELETE FROM character_friends WHERE '+pair+' AND accepted_at IS '+(input.action==='remove'?'NOT NULL':'NULL'),[id,target]);status='removed';}
  else{
   if(row?.accepted_at)throw Error('already_friends');
   const incoming=row&&row.requester_id!==id.toLowerCase();
   if(input.action==='accept'&&!incoming)throw Error('invite_missing');
   if(row&&!incoming)throw Error('invite_exists');
   if(!(await c.query('SELECT 1 FROM characters WHERE id=$1 AND deleted_at IS NULL',[target])).rowCount)throw Error('invalid_request');
   // Usunięte postacie nie zajmują miejsc: kasowanie jest miękkie, ich wiersze zostają.
   const count=async(who,where)=>(await c.query('SELECT count(*)::int AS n FROM character_friends f JOIN characters o ON o.id=CASE WHEN f.requester_id=$1 THEN f.addressee_id ELSE f.requester_id END WHERE o.deleted_at IS NULL AND '+where,[who])).rows[0].n;
   const full=async who=>await count(who,'(requester_id=$1 OR addressee_id=$1) AND accepted_at IS NOT NULL')>=friendLimit;
   if(incoming){
    // Zaproszenie w drugą stronę też oznacza zgodę.
    if(await full(id)||await full(target))throw Error('friends_full');
    await c.query('UPDATE character_friends SET accepted_at=now() WHERE '+pair,[id,target]);status='accepted';
   }else{
    if(await full(id)||await count(id,'requester_id=$1 AND accepted_at IS NULL')>=50)throw Error('friends_full');
    await c.query('INSERT INTO character_friends(requester_id,addressee_id) VALUES($1,$2)',[id,target]);status='invited';
    const {rows:[me]}=await c.query('SELECT name FROM characters WHERE id=$1',[id]);
    await deliverMail(c,{recipientId:target,senderLabel:'Przyjaciele',kind:'report',subject:('Zaproszenie do przyjaciół: '+me.name).slice(0,200),body:me.name+' zaprasza Cię do grona przyjaciół.',action:{type:'friend_invite',fromId:id.toLowerCase()}});
   }
  }
  // Odpowiedź, cofnięcie albo zerwanie zamyka zaproszenie, więc jego wiadomość w Raportach znika.
  if(status!=='invited')await c.query("DELETE FROM character_mail WHERE action->>'type'='friend_invite' AND ((recipient_id=$1::uuid AND action->>'fromId'=lower($2::text)) OR (recipient_id=$2::uuid AND action->>'fromId'=lower($1::text)))",[id,target]);
  await c.query('COMMIT');return {status};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
export function friendsHandler(auth,pool){
 // 5 zaproszeń na minutę z konta: ponawianie po odrzuceniu nie zasypie gracza.
 const invites=windowCounter(60000);
 return async(req,path)=>{
  const match=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/friends$/i.exec(path);
  if(!match)return null;
  if(!['GET','POST'].includes(req.method))return {status:405,headers:{Allow:'GET, POST'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  let input;
  if(req.method==='POST')try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>1000)throw Error();chunks.push(chunk);}
   input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['action','targetId'].includes(k)))throw Error();
  }catch{return {status:400,body:{error:'invalid_request'}};}
  if(input?.action==='invite'&&invites.add(account.id)>5)return {status:429,body:{error:'rate_limited'}};
  try{return {status:200,body:input?await changeFriend(pool,account.id,match[1],input):await characterFriends(pool,account.id,match[1])};}
  catch(e){const status={invalid_request:400,not_found:404,invite_missing:409,invite_exists:409,already_friends:409,friends_full:409}[e.message];if(status)return {status,body:{error:e.message}};throw e;}
 };
}
