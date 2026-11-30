const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/daily(?:\/(claim))?$/i;
const reply=(status,body)=>({status,body});
export function dailyHandler(auth,service){
 return async(req,path)=>{
  const m=pattern.exec(path);if(!m)return null;
  const claim=!!m[2],method=claim?'POST':'GET';
  if(req.method!==method)return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  let x;
  if(claim){try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>1024)throw Error();chunks.push(chunk);}
   x=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!x||Array.isArray(x)||Object.keys(x).length!==2||typeof x.day!=='string'||!Number.isInteger(x.taskId))throw Error();
  }catch{return reply(400,{error:'invalid_request'});}}
  try{return reply(200,claim?await service.claim(account.id,m[1],x.day,x.taskId):await service.status(account.id,m[1]));}
  catch(e){
   if(e.message==='character_missing')return reply(404,{error:e.message});
   if(e.message==='invalid_request')return reply(400,{error:e.message});
   if(['daily_day_conflict','daily_not_ready','daily_reward_unavailable','Inventory full'].includes(e.message))return reply(409,{error:e.message==='Inventory full'?'inventory_full':e.message});
   throw e;
  }
 };
}
