import {validateWorldStep} from './world-movement.mjs';
import {linkedPortalArrival} from './world-portal-catalog.mjs';
import {validateEditableWorld} from './world-map-editor.mjs';

// Structural review of exact snapshot; no trust in editor-supplied complete flags.
export function reviewWorldGeometry(snapshot){
 const pack=validateEditableWorld(snapshot),maps=new Map(pack.maps.map(m=>[m.id,m]));
 const point=(g,p)=>{try{validateWorldStep(g,p,p,1);return true;}catch{return false;}};
 const validGeometry=g=>{
  if(!g||!Array.isArray(g.blocked))return false;
  const finite=v=>typeof v==='number'&&Number.isFinite(v);
  const rect=r=>Array.isArray(r)&&r.length===4&&r.every(finite)&&r[0]<=r[2]&&r[1]<=r[3];
  if(!g.blocked.every(rect))return false;
  if(!Array.isArray(g.circles??[])||!(g.circles??[]).every(c=>c&&[c.x,c.y,c.r].every(finite)&&c.r>0))return false;
  if(!Array.isArray(g.polygons??[])||!(g.polygons??[]).every(p=>{
   if(!Array.isArray(p)||p.length<3||!p.every(v=>Array.isArray(v)&&v.length===2&&v.every(finite)))return false;
   const cross=p.map((v,i)=>{const w=p[(i+1)%p.length],z=p[(i+2)%p.length];return (w[0]-v[0])*(z[1]-w[1])-(w[1]-v[1])*(z[0]-w[0]);});
   return cross.every(n=>n>0)||cross.every(n=>n<0);
  }))return false;
  if(g.terrace&&(![g.terrace.x,g.terrace.y,g.terrace.r].every(finite)||g.terrace.r<=0||!Array.isArray(g.terrace.cells)||!g.terrace.cells.every(rect)))return false;
  return true;
 };
 // A portal is usable within 58px, not necessarily on its marker.
 // Sample actual walkable points conservatively; this is not a full connectivity proof.
 const portalReachable=(g,p)=>{
  if(point(g,p))return true;
  for(let r=4;r<58;r+=4)for(let i=0;i<32;i++){
   const angle=i*Math.PI/16;
   if(point(g,{x:p.x+r*Math.cos(angle),y:p.y+r*Math.sin(angle)}))return true;
  }
  return false;
 };
 const rows=pack.maps.map(m=>{
  const issues=[],g=m.geometry;
  if(!validGeometry(g))issues.push('invalid_geometry');
  else{
   const incoming=pack.maps.flatMap(src=>src.portals.filter(p=>p.to===m.id));
   const linkedOnly=m.spawn==null&&incoming.length>0&&incoming.every(p=>p.arrivalMode==='portal');
   if(!linkedOnly&&!point(g,m.spawn))issues.push('blocked_or_missing_spawn');
   for(const p of m.portals){
    if(!portalReachable(g,p))issues.push('blocked_portal:'+ (p.portalId??p.to));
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
