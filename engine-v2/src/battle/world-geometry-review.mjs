import {validGeometry} from './world-geometry-structure.mjs';
import {validateWorldStep} from './world-movement.mjs';
import {linkedPortalArrival} from './world-portal-catalog.mjs';
import {validateEditableWorld} from './world-map-editor.mjs';
import {hasWalkablePortalInteraction,usesLinkedPortalEntryOnly} from './world-portal-interaction.mjs';

// Structural review of exact snapshot; no trust in editor-supplied complete flags.
export function reviewWorldGeometry(snapshot){
 const pack=validateEditableWorld(snapshot),maps=new Map(pack.maps.map(m=>[m.id,m]));
 const point=(g,p)=>{try{validateWorldStep(g,p,p,1);return true;}catch{return false;}};
 const rows=pack.maps.map(m=>{
  const issues=[],g=m.geometry;
  if(!validGeometry(g))issues.push('invalid_geometry');
  else{
   const linkedOnly=usesLinkedPortalEntryOnly(m,pack.maps);
   if(!linkedOnly&&!point(g,m.spawn))issues.push('blocked_or_missing_spawn');
   for(const p of m.portals){
    if(!hasWalkablePortalInteraction(g,p))issues.push('blocked_portal:'+ (p.portalId??p.to));
    const dest=maps.get(p.to),dg=dest?.geometry;
    if(!validGeometry(dg)){issues.push('missing_destination_geometry:'+p.to);continue;}
    let arrival;
    if(p.arrivalMode==='portal'){
     const targets=dest.portals.filter(t=>(t.portalId||('xy:'+t.x+':'+t.y))===p.targetPortalId);
     if(targets.length===1)arrival=linkedPortalArrival(targets[0],{...dg,complete:true});
    }else arrival=p.arrivalMode==='spawn'?dest.spawn:p.destinationArrival??dest.portals.find(t=>t.to===m.id)?.arrival??dest.spawn;
    if(!point(dg,arrival))issues.push('blocked_or_missing_arrival:'+p.to);
   }
  }
  return {mapId:m.id,ok:issues.length===0,issues};
 });
 return {ok:rows.every(r=>r.ok),maps:rows};
}
