import {readVerifiedWorldPosition,moveVerifiedWorldPosition} from './world-position.mjs';
import {validWorldDirection} from './world-movement.mjs';
import {useVerifiedWorldPortal} from './world-portal.mjs';
const pathPattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/world-position(?:\/(move|portal))?$/i;
const reply=(status,body)=>({status,body});
export function parsePositionCommand(action,x){
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('invalid_request');
 const keys=Object.keys(x);
 if(action==='move'&&keys.length===2&&keys.includes('x')&&keys.includes('y')&&Number.isFinite(x.x)&&Number.isFinite(x.y))return {x:x.x,y:x.y};
 if(action==='move'&&keys.length===2&&keys.includes('dx')&&keys.includes('dy')&&validWorldDirection(x))return {dx:x.dx,dy:x.dy};
 if(action==='portal'&&keys.length===1&&keys[0]==='portalId'&&typeof x.portalId==='string'&&x.portalId.length>0&&x.portalId.length<=128)return {portalId:x.portalId};
 throw Error('invalid_request');
}
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
 let size=0;const chunks=[];
 for await(const chunk of req){size+=chunk.length;if(size>2048)throw Error();chunks.push(chunk);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
// Staging only. Do not register until authoritative geometry, movement policy and quest adapters are ready.
export function createPositionService(pool,movement,portals){
 return {read:input=>readVerifiedWorldPosition(pool,input),move:input=>moveVerifiedWorldPosition(pool,input,movement),portal:input=>useVerifiedWorldPortal(pool,input,portals)};
}
export function worldPositionHandler(auth,service){
 return async(req,path)=>{
 const m=pathPattern.exec(path);if(!m)return null;
 const action=m[2]?.toLowerCase(),method=action?'POST':'GET';
 if(req.method!==method)return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}};
 const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
 const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
 const input={accountId:account.id,characterId:m[1]};
 if(action){
  let x;try{x=parsePositionCommand(action,await body(req));}catch{return reply(400,{error:'invalid_request'});}
  if(action==='move'){
   if('dx' in x)input.direction=x;
   else input.to=x;
  }else input.portalId=x.portalId;
 }
 try{return reply(200,{position:await service[action??'read'](input)});}
 catch(e){
  if(e.message==='not_found')return reply(404,{error:'not_found'});
  if(e.message==='portal_access_denied')return reply(403,{error:e.message});
  if(['invalid_world_position','invalid_portal'].includes(e.message))return reply(400,{error:e.message});
  if(['world_publication_busy','world_movement_busy','world_position_missing','world_step_too_far','world_path_blocked','world_movement_too_soon','portal_out_of_range'].includes(e.message))return reply(409,{error:e.message});
  if(e.message==='world_geometry_incomplete')return reply(503,{error:e.message});
  throw e;
 }
 };
}
