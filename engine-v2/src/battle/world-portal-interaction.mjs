import {validateWorldStep} from './world-movement.mjs';

// A portal can be activated strictly within 58 pixels of its marker.
// This samples local walkable positions; it does not prove connectivity from spawn.
export function hasWalkablePortalInteraction(geometry,portal){
 if(!geometry||!Number.isFinite(portal?.x)||!Number.isFinite(portal?.y))return false;
 const walkable=p=>{try{validateWorldStep(geometry,p,p,1);return true;}catch(e){
  if(['invalid_world_position','world_path_blocked'].includes(e.message))return false;
  throw e;
 }};
 if(walkable(portal))return true;
 for(let r=4;r<58;r+=4)for(let i=0;i<32;i++){
  const angle=i*Math.PI/16;
  if(walkable({x:portal.x+r*Math.cos(angle),y:portal.y+r*Math.sin(angle)}))return true;
 }
 return false;
}

export function usesLinkedPortalEntryOnly(m,maps){
 if(m.spawn!=null)return false;
 const incoming=maps.flatMap(src=>(src.portals??[]).filter(p=>p.to===m.id));
 return incoming.length>0&&incoming.every(p=>p.arrivalMode==='portal');
}
