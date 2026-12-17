// Tytuł to przedmiot w slocie „tytul”: nazwa przedmiotu jest tytułem, a jego premie działają, gdy tytuł jest aktywny.
export const titleSlot='tytul';
import {settleSpiritJob} from './spirit-session.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const published="JOIN content_revisions r ON r.status='published' JOIN content_definitions d ON d.revision_id=r.id AND d.kind='item' AND d.definition_id=t.title_id";
export async function characterTitles(pool,accountId,id){
 if(typeof id!=='string'||!uuid.test(id))throw Error('invalid_request');
 if(!(await pool.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2',[id,accountId])).rowCount)throw Error('not_found');
 const {rows}=await pool.query(`SELECT t.title_id AS id,d.data->>'name' AS name,d.data->>'titleColor' AS color,COALESCE(d.data->'base','{}'::jsonb) AS bonuses,t.active FROM character_titles t ${published} WHERE t.character_id=$1 ORDER BY lower(d.data->>'name'),t.title_id`,[id]);
 return {titles:rows};
}
export async function chooseTitle(pool,accountId,id,titleId){
 if(typeof id!=='string'||!uuid.test(id)||!(titleId===null||typeof titleId==='string'&&titleId.length<=128))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  if(!(await c.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL FOR UPDATE',[id,accountId])).rowCount)throw Error('not_found');
  // Zmiana premii w trakcie walki zmieniałaby jej wynik.
  if((await c.query("SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running'",[id])).rowCount)throw Error('battle_running');
  // Trening duchowy rozlicza się z opóźnieniem, więc zaległe minuty zamykamy jeszcze ze starym tytułem.
  await settleSpiritJob(c,id);
  await c.query('UPDATE character_titles SET active=false WHERE character_id=$1 AND active',[id]);
  if(titleId!==null&&!(await c.query('UPDATE character_titles SET active=true WHERE character_id=$1 AND title_id=$2',[id,titleId])).rowCount)throw Error('title_missing');
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 return characterTitles(pool,accountId,id);
}
export async function activeTitle(db,id){
 const {rows:[row]}=await db.query(`SELECT d.data->>'name' AS name,d.data->>'titleColor' AS color FROM character_titles t ${published} WHERE t.character_id=$1 AND t.active`,[id]);
 return row??null;
}
export function titlesHandler(auth,pool){
 return async(req,path)=>{
  const match=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/titles$/i.exec(path);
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
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).join()!=='titleId')throw Error();
  }catch{return {status:400,body:{error:'invalid_request'}};}
  try{return {status:200,body:input?await chooseTitle(pool,account.id,match[1],input.titleId):await characterTitles(pool,account.id,match[1])};}
  catch(e){const status={invalid_request:400,not_found:404,title_missing:409,battle_running:409}[e.message];if(status)return {status,body:{error:e.message}};throw e;}
 };
}
