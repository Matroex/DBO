import {isReservedConquestId} from './world-map-ids.mjs';
import {validateCreatorTerrain,TERRAIN_PALETTE_SIZE} from './world-terrain-geometry.mjs';
import {validGeometry} from './world-geometry-structure.mjs';
import {isOnMap,validateMapMarkers} from './world-map-markers.mjs';

// Editor drafts contain full map definitions, including original maps. Stable IDs survive edits.
export async function exportEditableWorld(catalog){
 const maps=await catalog.loadMaps();
 return {version:2,maps:await Promise.all(maps.map(async map=>({...map,geometry:await catalog.loadGeometry(null,map.id)})))};
}
export function validateEditableWorld(pack){
 if(pack?.version!==2||!Array.isArray(pack.maps))throw Error('invalid_editable_world');
 const ids=new Set();
 for(const m of pack.maps){
  if(typeof m?.id!=='string'||!m.id||isReservedConquestId(m.id)||ids.has(m.id)||typeof m.name!=='string'||!m.name.trim()||!Number.isFinite(m.sizeX)||!Number.isFinite(m.sizeY)||m.sizeX<=0||m.sizeY<=0||m.sizeX>200||m.sizeY>100)throw Error('invalid_editable_map');
  ids.add(m.id);
  validateMapMarkers(m);
  if(m.terrain)validateCreatorTerrain(m);
  if(m.editorOverlay!==undefined){const o=m.editorOverlay;if(o?.version!==1||!o.cells||typeof o.cells!=='object'||Array.isArray(o.cells)||!Number.isInteger(m.sizeX)||!Number.isInteger(m.sizeY)||Object.entries(o.cells).some(([k,v])=>!/^\d+$/.test(k)||Number(k)>=m.sizeX*m.sizeY||!Number.isInteger(v)||v<0||v>=TERRAIN_PALETTE_SIZE))throw Error('invalid_editable_map');}
  for(const kind of ['mobs','boss','dungeon']){
   const p=m[kind];if(p==null)continue;
   if(!isOnMap(p,m))throw Error('invalid_encounter_marker');
   if(p.encounterIds!==undefined){
    if(!Array.isArray(p.encounterIds)||!p.encounterIds.length||p.encounterIds.length>(kind==='boss'?1:3)||new Set(p.encounterIds).size!==p.encounterIds.length)throw Error('invalid_encounter_marker');
    const prefix=m.id.toLowerCase()+':';
    if(kind==='dungeon'||p.encounterIds.some(id=>typeof id!=='string'||!id.startsWith(prefix)||!(kind==='boss'?id===prefix+'boss':/^[012]$/.test(id.slice((prefix+'mob:').length))&&id.startsWith(prefix+'mob:'))))throw Error('invalid_encounter_marker');
   }
  }
  if(m.fishing!==undefined&&(!Array.isArray(m.fishing)||m.fishing.length>50||m.fishing.some(p=>!p||!isOnMap(p,m))))throw Error('invalid_encounter_marker');
  if(!Array.isArray(m.portals))throw Error('invalid_map_portals');
  const keys=new Set();
  for(const p of m.portals){
   if(!isOnMap(p,m)||typeof p.to!=='string'||!p.to)throw Error('invalid_map_portals');
   if(p.portalId!==undefined&&(typeof p.portalId!=='string'||!p.portalId.trim()||p.portalId.length>128))throw Error('invalid_map_portals');
   const id=p.portalId||('xy:'+p.x+':'+p.y);
   if(keys.has(id))throw Error('invalid_map_portals');
   if(p.arrivalMode!==undefined&&!['portal','spawn'].includes(p.arrivalMode))throw Error('invalid_portal_destination');
   if(p.requiredLevel!==undefined&&(!Number.isSafeInteger(p.requiredLevel)||p.requiredLevel<1||p.requiredLevel>2147483647))throw Error('invalid_portal_requirements');
   if(p.requiredQuestId!==undefined&&(typeof p.requiredQuestId!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(p.requiredQuestId)))throw Error('invalid_portal_requirements');
   if(p.requiredQuestStep!==undefined&&(!p.requiredQuestId||!Number.isSafeInteger(p.requiredQuestStep)||p.requiredQuestStep<0||p.requiredQuestStep>500))throw Error('invalid_portal_requirements');
   keys.add(id);
  }
  if(m.geometry!==null){
   const g=m.geometry;
   if(!g||g.width!==m.sizeX*32||g.height!==m.sizeY*32||!Array.isArray(g.blocked))throw Error('invalid_map_geometry');
   if(!validGeometry(g))throw Error('invalid_map_geometry');
  }
 }
 const mapsById=new Map(pack.maps.map(m=>[m.id,m]));
 for(const m of pack.maps)for(const p of m.portals){
  const dest=mapsById.get(p.to);
  if(!dest)throw Error('missing_portal_destination');
  if(p.arrivalMode==='portal'){
   if(typeof p.targetPortalId!=='string'||dest.portals.filter(t=>(t.portalId||('xy:'+t.x+':'+t.y))===p.targetPortalId).length!==1)throw Error('invalid_portal_destination');
  }
  if(p.destinationArrival!==undefined){
   const a=p.destinationArrival;
   if(!a||![a.x,a.y].every(Number.isFinite)||a.x<0||a.y<0||a.x>=dest.sizeX*32||a.y>=dest.sizeY*32)throw Error('invalid_portal_destination');
  }
 }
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
