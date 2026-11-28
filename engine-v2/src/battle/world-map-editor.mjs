import {validateWorldStep} from './world-movement.mjs';
// Editor drafts contain full map definitions, including original maps. Stable IDs survive edits.
export async function exportEditableWorld(catalog){
 const maps=await catalog.loadMaps();
 return {version:2,maps:await Promise.all(maps.map(async map=>({...map,geometry:await catalog.loadGeometry(null,map.id)})))};
}
export function validateEditableWorld(pack){
 if(pack?.version!==2||!Array.isArray(pack.maps))throw Error('invalid_editable_world');
 const ids=new Set();
 for(const m of pack.maps){
  if(typeof m?.id!=='string'||!m.id||ids.has(m.id)||typeof m.name!=='string'||!m.name.trim()||!Number.isFinite(m.sizeX)||!Number.isFinite(m.sizeY)||m.sizeX<=0||m.sizeY<=0||m.sizeX>100||m.sizeY>100)throw Error('invalid_editable_map');
  ids.add(m.id);
  if(!Array.isArray(m.portals))throw Error('invalid_map_portals');
  const keys=new Set();
  for(const p of m.portals){
   const id=p.portalId||('xy:'+p.x+':'+p.y);
   if(keys.has(id)||typeof p.to!=='string'||![p.x,p.y].every(Number.isFinite))throw Error('invalid_map_portals');
   keys.add(id);
  }
  if(m.geometry!==null){
   const g=m.geometry;
   if(!g||g.width!==m.sizeX*32||g.height!==m.sizeY*32||!Array.isArray(g.blocked))throw Error('invalid_map_geometry');
   // Validate geometry structure independently of whether the sample point is blocked.
   try{validateWorldStep(g,{x:0,y:0},{x:0,y:0},1);}catch(e){if(e.message!=='world_path_blocked')throw e;}
  }
 }
 for(const m of pack.maps)for(const p of m.portals)if(!ids.has(p.to))throw Error('missing_portal_destination');
 return structuredClone(pack);
}
// Drafts never enable movement automatically. Publication is a separate trusted operation.
export function replaceEditableMap(pack,map){
 const next=validateEditableWorld(pack);
 const index=next.maps.findIndex(m=>m.id===map?.id);
 if(index<0)throw Error('unknown_map');
 next.maps[index]={...structuredClone(map),geometry:map.geometry?{...structuredClone(map.geometry),complete:false}:null};
 return validateEditableWorld(next);
}
