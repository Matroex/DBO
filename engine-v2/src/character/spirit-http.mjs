import {spiritDurations} from './spirit-session.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/spirit(?:\/(start|cancel))?$/i;
const reply=(status,body)=>({status,body});
async function read(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>1024)throw Error();chunks.push(chunk);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function spiritHandler(auth,service){
 return async(req,path)=>{
  const m=pattern.exec(path);if(!m)return null;
  const action=m[2]?.toLowerCase(),method=action?'POST':'GET';
  if(req.method!==method)return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  let minutes;
  if(action){
   try{
    const x=await read(req);
    if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==(action==='start'?1:0))throw Error();
    if(action==='start'){minutes=x.minutes;if(!spiritDurations.includes(minutes))throw Error();}
   }catch{return reply(400,{error:'invalid_request'});}
  }
  try{
   if(!action)return reply(200,await service.status(account.id,m[1]));
   return reply(200,{session:await service[action](account.id,m[1],minutes)});
  }catch(e){
   if(e.message==='character_missing')return reply(404,{error:e.message});
   if(e.message==='invalid_spirit_duration')return reply(400,{error:e.message});
   if(['spirit_locked','spirit_busy','spirit_max_level'].includes(e.message))return reply(409,{error:e.message});
   throw e;
  }
 };
}
