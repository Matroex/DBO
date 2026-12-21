import {trainingAttributes,trainingHours} from './training.mjs';
const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const pattern=new RegExp('^/api/v1/characters/('+uuid+')/training(?:/(start|claim|cancel|preview|unqueue))?$','i');
const jobPattern=new RegExp('^'+uuid+'$','i');
const reply=(status,body)=>({status,body});
async function read(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>1024)throw Error();chunks.push(chunk);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function trainingHandler(auth,service){
 return async(req,path)=>{
  const m=pattern.exec(path);if(!m)return null;
  const action=m[2]?.toLowerCase(),method=action?'POST':'GET';
  if(req.method!==method)return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  let x;
  if(action){try{
   x=await read(req);
   if(!x||typeof x!=='object'||Array.isArray(x))throw Error();
   if(action==='start'||action==='preview'){
    if(Object.keys(x).length!==2||!trainingAttributes.includes(x.attribute)||!trainingHours.includes(x.hours))throw Error();
   }else if(action==='unqueue'){if(Object.keys(x).length)throw Error();}
   else if(Object.keys(x).length!==1||typeof x.jobId!=='string'||!jobPattern.test(x.jobId))throw Error();
  }catch{return reply(400,{error:'invalid_request'});}}
  try{
   if(action==='preview')return reply(200,{preview:await service.preview(account.id,m[1],x.attribute,x.hours)});
   const job=action==='unqueue'?await service.unqueue(account.id,m[1]):!action?await service.status(account.id,m[1]):action==='start'?await service.start(account.id,m[1],x.attribute,x.hours):await service.finish(account.id,m[1],x.jobId,{cancel:action==='cancel'});
   return reply(200,{job});
  }catch(e){
   if(['character_missing','training_missing'].includes(e.message))return reply(404,{error:e.message});
   if(['training_busy','training_ready','training_not_ready'].includes(e.message))return reply(409,{error:e.message});
   if(['invalid_training','training_hours_limit'].includes(e.message))return reply(400,{error:e.message});
   throw e;
  }
 };
}
