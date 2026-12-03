import {arenaSelection} from './arena-selection.mjs';
import {fightArena} from './arena-service.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/arena(?:\/(refresh|fight))?$/i;
export function arenaHandler(auth,pool){
 return async(req,path)=>{
  const match=pattern.exec(path);if(!match)return null;
  const [,id,raw]=match,action=raw?.toLowerCase(),method=action?'POST':'GET';
  if(req.method!==method)return {status:405,headers:{Allow:method},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return {status:401,body:{error:'unauthorized'}};
  try{
   if(!action)return {status:200,body:await arenaSelection(pool,account.id,id)};
   let input;
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error();chunks.push(chunk);}
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!(action==='fight'?['opponentId','operationId']:['operationId']).includes(k)))throw Error();
    if(action==='refresh'&&typeof input.operationId!=='string')throw Error();
   }catch{return {status:400,body:{error:'invalid_request'}};}
   return {status:200,body:action==='fight'?await fightArena(pool,account.id,id,input):await arenaSelection(pool,account.id,id,{refresh:true,operationId:input.operationId})};
  }catch(e){
   const codes={invalid_request:400,not_found:404,arena_daily_limit:409,arena_opponent_cooldown:409,arena_refresh_limit:409,arena_refresh_expired:409,arena_opponent_not_selected:409,operation_conflict:409,missing_content:503};
   if(Object.hasOwn(codes,e.message))return {status:codes[e.message],body:{error:e.message}};throw e;
  }
 };
}
