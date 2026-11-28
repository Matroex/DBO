import {listInventoryPlans,applyInventoryPlan} from './plan-service.mjs';
const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const pattern=new RegExp('^/api/v1/characters/('+uuid+')/plans$','i'),id=new RegExp('^'+uuid+'$','i');
const reply=(status,body)=>({status,body});
async function read(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error('invalid_request');
 let size=0;const chunks=[];
 for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error('invalid_request');chunks.push(chunk);}
 const x=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==3||!['operationId','sourceItemId','targetItemId'].every(k=>typeof x[k]==='string'&&id.test(x[k]))||x.sourceItemId.toLowerCase()===x.targetItemId.toLowerCase())throw Error('invalid_request');
 return {operationId:x.operationId,sourceItemId:x.sourceItemId,targetItemId:x.targetItemId};
}
export function planHandler(auth,pool){
 return async(req,path)=>{
  const m=pattern.exec(path);if(!m)return null;
  if(!['GET','POST'].includes(req.method))return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET, POST'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  const args={accountId:account.id,characterId:m[1]};
  let input;if(req.method==='POST')try{input=await read(req);}catch{return reply(400,{error:'invalid_request'});}
  try{return reply(200,input?await applyInventoryPlan(pool,{...args,...input}):await listInventoryPlans(pool,args));}
  catch(e){
   if(e.message==='character_missing')return reply(404,{error:e.message});
   if(e.message==='invalid_request')return reply(400,{error:e.message});
   if(['plan_item_unavailable','plan_unavailable','operation_conflict'].includes(e.message))return reply(409,{error:e.message});
   throw e;
  }
 };
}
