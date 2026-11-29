import {characterInbox,markMailRead,claimMailAttachment} from './mail.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/mail(?:\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/(read|claim))?$/i;
export function mailHandler(auth,pool){
 return async(req,path)=>{
  const match=pattern.exec(path);if(!match)return null;
  const [,id,messageId,rawAction]=match,action=rawAction?.toLowerCase();
  const method=action?'POST':'GET';
  if(req.method!==method)return {status:405,headers:{Allow:method},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  try{
   const body=action==='read'?await markMailRead(pool,account.id,id,messageId):action==='claim'?await claimMailAttachment(pool,account.id,id,messageId):await characterInbox(pool,account.id,id);
   return {status:200,body};
  }catch(e){
   if(e.message==='not_found')return {status:404,body:{error:'not_found'}};
   if(e.message==='invalid_request')return {status:400,body:{error:'invalid_request'}};
   if(e.message==='Inventory full')return {status:409,body:{error:'inventory_full'}};
   if(['mail_no_attachment','mail_invalid_attachment','Unknown item','Invalid item definition or quality'].includes(e.message))return {status:409,body:{error:e.message==='mail_no_attachment'?'mail_no_attachment':'mail_invalid_attachment'}};
   throw e;
  }
 };
}
