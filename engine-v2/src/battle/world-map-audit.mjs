import {validateWorldStep} from './world-movement.mjs';
import {linkedPortalArrival} from './world-portal-catalog.mjs';
import {hasWalkablePortalInteraction,usesLinkedPortalEntryOnly} from './world-portal-interaction.mjs';
const portalKey=p=>p.portalId||('xy:'+p.x+':'+p.y);
function checkPoint(g,p){
 if(!p)return 'missing_point';
 if(!g)return 'missing_geometry';
 try{validateWorldStep({...g,complete:true},p,p,1);return 'walkable';}
 catch(e){if(['invalid_world_position','world_path_blocked'].includes(e.message))return e.message;throw e;}
}
// Diagnostic only: incomplete geometry is never approved by this report.
export async function auditWorldMaps(catalog){
 const maps=await catalog.loadMaps(),byId=new Map(maps.map(m=>[m.id,m])),geometries=new Map();
 for(const m of maps)geometries.set(m.id,await catalog.loadGeometry(null,m.id));
 const rows=[];
 for(const m of maps){
  const g=geometries.get(m.id);
  const portals=[];
  for(const p of m.portals??[]){
   const destination=byId.get(p.to),dg=geometries.get(p.to);
   let arrival=null,issue=null;
   if(!destination)issue='missing_destination';
   else if(p.arrivalMode==='portal'){
    const targets=(destination.portals??[]).filter(t=>portalKey(t)===p.targetPortalId);
    if(targets.length!==1)issue='missing_or_ambiguous_target';
    else if(!dg)issue='missing_geometry';
    else {
     // Evaluate the draft geometry without declaring it production-ready.
     arrival=linkedPortalArrival(targets[0],{...dg,complete:true});
     if(!arrival)issue='no_walkable_arrival';
    }
   }else if(p.arrivalMode==='spawn')arrival=destination.spawn;
   else arrival=p.destinationArrival??destination.portals?.find(t=>t.to===m.id)?.arrival??destination.spawn;
   portals.push({id:portalKey(p),to:p.to,source:checkPoint(g,p),interaction:g?(hasWalkablePortalInteraction(g,p)?'walkable_sample':'no_walkable_sample'):'missing_geometry',arrival:issue??checkPoint(dg,arrival),geometryComplete:dg?.complete===true});
  }
  rows.push({id:m.id,geometry:g?.complete===true?'complete':g?'draft':'missing',spawn:checkPoint(g,m.spawn),entry:usesLinkedPortalEntryOnly(m,maps)?'linked_portal_only':'spawn',portals});
 }
 return rows;
}
