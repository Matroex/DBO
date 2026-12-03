import {validateWorldStep} from './world-movement.mjs';
const key=p=>p.portalId||('xy:'+p.x+':'+p.y);
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
function portals(map){return map.portals??(map.portal?[map.portal]:[]);}
function unique(items,predicate){const matches=items.filter(predicate);return matches.length===1?matches[0]:null;}
export function linkedPortalArrival(target,geometry){
 if(!point(target)||geometry?.complete!==true)return null;
 const dirs=[[0,1],[1,0],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
 for(const radius of [32,24,40,48,16,8,0])for(const [dx,dy] of dirs){
  const length=Math.hypot(dx,dy),p={x:Math.round(target.x+dx/length*radius),y:Math.round(target.y+dy/length*radius)};
  try{return validateWorldStep(geometry,p,p,1);}catch(e){if(!['invalid_world_position','world_path_blocked'].includes(e.message))throw e;}
 }
 return null;
}
// Maps must be an authoritative normalized catalog, not data from the request.
// Authorization callback must explicitly allow each transition after checking quest gates.
export function createPortalResolver({loadMaps,loadGeometry,authorize}){
 return async(c,{characterId,mapId,portalId})=>{
  const maps=await loadMaps(c,characterId);
  const source=unique(maps,m=>m.id===mapId);if(!source)return null;
  const portal=unique(portals(source),p=>point(p)&&key(p)===portalId);if(!portal)return null;
  const destination=unique(maps,m=>m.id===portal.to);if(!destination)return null;
  if(await authorize(c,{characterId,source,portal,destination})!==true)return null;
  const geometry=await loadGeometry(c,destination.id);
  if(geometry?.complete!==true)return null;
  let arrival;
  if(portal.arrivalMode==='portal'){
   const target=unique(portals(destination),p=>point(p)&&key(p)===portal.targetPortalId);
   arrival=linkedPortalArrival(target,geometry);
  }else if(portal.arrivalMode==='spawn')arrival=destination.spawn;
  else{
   const back=portals(destination).find(p=>p.to===source.id);
   arrival=portal.destinationArrival||back?.arrival||destination.spawn;
  }
  if(!point(arrival))return null;
  try{validateWorldStep(geometry,arrival,arrival,1);}catch(e){if(['invalid_world_position','world_path_blocked'].includes(e.message))return null;throw e;}
  return {id:portalId,authorized:true,sourceMapId:source.id,destinationMapId:destination.id,x:portal.x,y:portal.y,arrival:{x:arrival.x,y:arrival.y},geometry};
 };
}
