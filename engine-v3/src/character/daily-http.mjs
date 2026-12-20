const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/daily(?:\/(claim|buy))?$/i;
const reply=(status,body)=>({status,body});
export function dailyHandler(auth,service){
 return async(req,path)=>{
  const m=pattern.exec(path);if(!m)return null;
  const action=m[2]?.toLowerCase(),claim=action==='claim',buy=action==='buy',method=action?'POST':'GET';
  if(req.method!==method)return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  let x;
  if(action){try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>1024)throw Error();chunks.push(chunk);}
   x=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!x||Array.isArray(x)||typeof x!=='object')throw Error();
   if(claim&&(Object.keys(x).length!==2||typeof x.day!=='string'||!Number.isInteger(x.taskId)))throw Error();
   if(buy&&((Object.hasOwn(x,'offer')?(Object.keys(x).length!==3||typeof x.offer!=='string'):Object.keys(x).length!==2)||!Number.isSafeInteger(x.expectedPrice)||x.expectedPrice<1||typeof x.operationId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x.operationId)))throw Error();
  }catch{return reply(400,{error:'invalid_request'});}}
  try{return reply(200,claim?await service.claim(account.id,m[1],x.day,x.taskId):buy?await service.buy(account.id,m[1],x.operationId,x.expectedPrice,x.offer):await service.status(account.id,m[1]));}
  catch(e){
   if(e.message==='character_missing')return reply(404,{error:e.message});
   if(e.message==='invalid_request')return reply(400,{error:e.message});
   if(['daily_day_conflict','daily_not_ready','daily_reward_unavailable','Inventory full','Insufficient funds','item_operation_conflict','item_reward_unavailable','shop_unavailable','shop_limit','shop_price_conflict'].includes(e.message))return reply(409,{error:e.message==='Inventory full'?'inventory_full':e.message==='Insufficient funds'?'insufficient_funds':e.message});
   throw e;
  }
 };
}
