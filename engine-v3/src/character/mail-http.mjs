import {getGmInventory,editGmInventory} from './gm-inventory.mjs';
import {setGmStat,getGmStats,getGmHistory} from './gm-stats.mjs';
import {grantGmItem} from './gm-items.mjs';
import {sendGmMail,gmMailCatalog,broadcastGmMail} from './gm-mail.mjs';
import {sendPlayerMail,characterInbox,markMailRead,claimMailAttachment,claimAllMailAttachments,deleteMail,mailThread,mailBattle,mailCounts} from './mail.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/mail(?:\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/(read|claim|thread|battle))?$/i;
export function mailHandler(auth,pool){
 return async(req,path)=>{
  if(path==='/api/v1/gm/mail'||path==='/api/v1/gm/mail/broadcast'||path==='/api/v1/gm/mail/search'||path==='/api/v1/gm/items/grant'||path==='/api/v1/gm/stats/set'||path==='/api/v1/gm/stats/read'||path==='/api/v1/gm/history'||path==='/api/v1/gm/inventory/read'||path==='/api/v1/gm/inventory/edit'){
   if(req.method!=='POST')return {status:405,headers:{Allow:'POST'},body:{error:'method_not_allowed'}};
   const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
   const account=token?await auth.authenticate(token):null;
   if(!account)return {status:401,body:{error:'unauthorized'}};
   if(!account.roles?.some(role=>role==='gm'||role==='admin'))return {status:403,body:{error:'forbidden'}};
   let input;
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>65536)throw Error();chunks.push(chunk);}
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!(path.endsWith('/search')?['kind','query']:path.endsWith('/grant')?['recipientId','definitionId','qualityId','quantity','upgradeLevel','operationId']:path.endsWith('/edit')?['characterId','itemId','qualityId','upgradeLevel','expectedQualityId','expectedUpgradeLevel','operationId']:path.endsWith('/set')?['characterId','stat','value','operationId']:(path.endsWith('/read')||path.endsWith('/history'))?['characterId']:path.endsWith('/broadcast')?['subject','body','attachment','operationId']:['recipientId','subject','body','attachment','operationId']).includes(k)))throw Error();
    if((path==='/api/v1/gm/mail'||path==='/api/v1/gm/mail/broadcast'||path==='/api/v1/gm/items/grant'||path.endsWith('/edit')||path.endsWith('/set'))&&(typeof input.operationId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.operationId)))throw Error();
   }catch{return {status:400,body:{error:'invalid_request'}};}
   try{if(path==='/api/v1/gm/inventory/edit')return {status:200,body:await editGmInventory(pool,account.id,input)};if(path==='/api/v1/gm/inventory/read')return {status:200,body:await getGmInventory(pool,account.id,input.characterId)};if(path.endsWith('/history'))return {status:200,body:await getGmHistory(pool,account.id,input.characterId)};if(path.endsWith('/read'))return {status:200,body:await getGmStats(pool,account.id,input.characterId)};if(path.endsWith('/set')){if(typeof input.characterId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.characterId))return {status:400,body:{error:'invalid_request'}};return {status:200,body:await setGmStat(pool,{actorId:account.id,...input})};}return path.endsWith('/grant')?{status:201,body:await grantGmItem(pool,account.id,input)}:path.endsWith('/broadcast')?{status:201,body:await broadcastGmMail(pool,account.id,input)}:path.endsWith('/search')?{status:200,body:await gmMailCatalog(pool,account.id,input)}:{status:201,body:await sendGmMail(pool,account.id,input)};}
   catch(e){if(e.message==='Invalid stat')return {status:400,body:{error:'invalid_stat'}};if(e.message==='Forbidden')return {status:403,body:{error:'forbidden'}};if(e.message==='Character missing')return {status:404,body:{error:'not_found'}};if(e.message==='Inventory full')return {status:409,body:{error:'inventory_full'}};if(['Unknown item','Invalid item definition or quality','invalid_item'].includes(e.message))return {status:409,body:{error:'invalid_item'}};const status={invalid_request:400,forbidden:403,not_found:404,mail_invalid_attachment:409,item_changed:409,operation_conflict:409}[e.message];if(status)return {status,body:{error:e.message}};throw e;}
  }
  const sendMatch=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/mail\/send$/i.exec(path);
  if(sendMatch){
   if(req.method!=='POST')return {status:405,headers:{Allow:'POST'},body:{error:'method_not_allowed'}};
   const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
   const account=token?await auth.authenticate(token):null;
   if(!account)return {status:401,body:{error:'unauthorized'}};
   let input;
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>16000)throw Error();chunks.push(chunk);}
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['recipientId','recipientName','support','subject','body'].includes(k)))throw Error();
   }catch{return {status:400,body:{error:'invalid_request'}};}
   try{return {status:200,body:await sendPlayerMail(pool,account.id,sendMatch[1],input)};}
   catch(e){const status={invalid_request:400,not_found:404,chat_muted:403,rate_limited:429,mail_blocked:403}[e.message];if(status)return {status,body:{error:e.message}};throw e;}
  }
  const countsMatch=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/mail\/counts$/i.exec(path);
  if(countsMatch){
   if(req.method!=='GET')return {status:405,headers:{Allow:'GET'},body:{error:'method_not_allowed'}};
   const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
   const account=token?await auth.authenticate(token):null;
   if(!account)return {status:401,body:{error:'unauthorized'}};
   try{return {status:200,body:await mailCounts(pool,account.id,countsMatch[1])};}
   catch(e){if(e.message==='not_found')return {status:404,body:{error:'not_found'}};throw e;}
  }
  const pageMatch=/^(.+\/mail)(?:\/(message|report|system|support))?\/page\/(\d{1,7})$/.exec(path);
  const deleteMatch=/^(.+\/mail)\/delete$/.exec(path);
  const claimAllMatch=/^(.+\/mail)\/claim-all$/.exec(path);
  const match=pattern.exec(pageMatch?pageMatch[1]:deleteMatch?deleteMatch[1]:claimAllMatch?claimAllMatch[1]:path);if(!match)return null;
  const [,id,messageId,rawAction]=match,action=rawAction?.toLowerCase();
  const method=action==='thread'||action==='battle'?'GET':action||deleteMatch||claimAllMatch?'POST':'GET';
  if(req.method!==method)return {status:405,headers:{Allow:method},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  let ids;
  if(deleteMatch){
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>2000)throw Error();chunks.push(chunk);}
    const input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!input||Array.isArray(input)||Object.keys(input).some(k=>k!=='ids'))throw Error();
    ids=input.ids;
   }catch{return {status:400,body:{error:'invalid_request'}};}
  }
  try{
   const body=claimAllMatch?await claimAllMailAttachments(pool,account.id,id):deleteMatch?await deleteMail(pool,account.id,id,ids):action==='thread'?await mailThread(pool,account.id,id,messageId):action==='battle'?await mailBattle(pool,account.id,id,messageId):action==='read'?await markMailRead(pool,account.id,id,messageId):action==='claim'?await claimMailAttachment(pool,account.id,id,messageId):await characterInbox(pool,account.id,id,pageMatch?Number(pageMatch[3]):1,pageMatch?.[2]);
   return {status:200,body};
  }catch(e){
   if(e.message==='not_found')return {status:404,body:{error:'not_found'}};
   if(e.message==='invalid_request')return {status:400,body:{error:'invalid_request'}};
   if(e.message==='forbidden')return {status:403,body:{error:'forbidden'}};
   if(e.message==='Inventory full')return {status:409,body:{error:'inventory_full'}};
   if(['mail_no_attachment','mail_invalid_attachment','Unknown item','Invalid item definition or quality'].includes(e.message))return {status:409,body:{error:e.message==='mail_no_attachment'?'mail_no_attachment':'mail_invalid_attachment'}};
   throw e;
  }
 };
}
