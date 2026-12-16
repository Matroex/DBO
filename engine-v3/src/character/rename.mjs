import {randomUUID} from 'node:crypto';
import {changeWallet} from '../economy/wallet.mjs';
import {chatText} from './chat.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const renameStep=100;
export async function renameInfo(pool,accountId,id){
 if(typeof id!=='string'||!uuid.test(id))throw Error('invalid_request');
 const {rows:[row]}=await pool.query("SELECT c.paid_renames,(SELECT balance::text FROM wallets w WHERE w.character_id=c.id AND w.currency_id='zeni') AS zeni FROM characters c WHERE c.id=$1 AND c.account_id=$2 AND c.deleted_at IS NULL",[id,accountId]);
 if(!row)throw Error('not_found');
 return {cost:renameStep*(row.paid_renames+1),zeni:row.zeni??'0'};
}
export async function renameCharacter(pool,accountId,id,input){
 const name=chatText(input?.name);
 if(typeof id!=='string'||!uuid.test(id)||!Number.isSafeInteger(input?.expectedCost))throw Error('invalid_request');
 if(!name||name.length<3||name.length>20)throw Error('invalid_name');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const {rows:[row]}=await c.query('SELECT name,paid_renames FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL FOR UPDATE',[id,accountId]);
  if(!row)throw Error('not_found');
  if(row.name===name)throw Error('invalid_name');
  const cost=renameStep*(row.paid_renames+1);
  // Gracz płaci tylko cenę, którą widział; drugie kliknięcie trafia już na nową i nic nie pobiera.
  if(input.expectedCost!==cost)throw Error('price_changed');
  await c.query('UPDATE characters SET name=$2,paid_renames=paid_renames+1 WHERE id=$1',[id,name]);
  await changeWallet(c,{characterId:id,currencyId:'zeni',delta:-BigInt(cost),operationId:randomUUID(),reason:'rename'});
  // Stara nazwa zostaje w dzienniku, żeby po obraźliwym wpisie dało się ustalić autora.
  await c.query('INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,$2,$3,$4::jsonb)',[accountId,'player_rename',id,JSON.stringify({from:row.name,to:name})]);
  await c.query('UPDATE chat_messages SET sender_name=$2 WHERE character_id=$1',[id,name]);
  await c.query('COMMIT');return {name,cost};
 }catch(e){
  await c.query('ROLLBACK');
  if(e.code==='23505')throw Error('name_taken');
  throw e;
 }finally{c.release();}
}
export function renameHandler(auth,pool){
 return async(req,path)=>{
  const match=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/rename$/i.exec(path);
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
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['name','expectedCost'].includes(k)))throw Error();
  }catch{return {status:400,body:{error:'invalid_request'}};}
  try{return {status:200,body:input?await renameCharacter(pool,account.id,match[1],input):await renameInfo(pool,account.id,match[1])};}
  catch(e){
   const status={invalid_request:400,invalid_name:400,not_found:404,price_changed:409,name_taken:409,'Insufficient funds':409}[e.message];
   if(status)return {status,body:{error:e.message==='Insufficient funds'?'insufficient_funds':e.message}};throw e;
  }
 };
}
