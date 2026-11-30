import {withLegacyMapArt} from './world-legacy-art.mjs';
import {mountainLakeGeometry,mountainTownGeometry} from './world-water-geometry.mjs';
import {legacyBaseGeometry} from './world-legacy-geometry.mjs';
import {lagoonGeometry,islandGeometry} from './world-starter-geometry.mjs';
import {legacyMapDefinitions} from './world-legacy-maps.mjs';
import {creatorTerrainGeometry} from './world-terrain-geometry.mjs';
import {creatorRectangleGeometry} from './world-creator-geometry.mjs';
const portalKey=p=>p.portalId||('xy:'+p.x+':'+p.y);
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const inMap=(p,m)=>point(p)&&p.x>=0&&p.y>=0&&p.x<m.sizeX*32&&p.y<m.sizeY*32;
export function createWorldMapCatalog(pack,{islandRaster=null}={}){
 if(pack?.version!==1||!Array.isArray(pack.maps))throw Error('invalid_world_publication');
 const originals=legacyMapDefinitions().map(withLegacyMapArt),builtin=new Set(originals.map(m=>m.id));
 const maps=new Map(originals.map(m=>[m.id,{...m,portals:structuredClone(m.portals??(m.portal?[m.portal]:[]))}]));
 const geometry=new Map();
 for(const m of originals){const g=m.id==='laguna'?lagoonGeometry():m.id==='island'&&islandRaster?islandGeometry(islandRaster.rgba):m.id==='mountainLake'?mountainLakeGeometry():m.id==='mountainTown'?mountainTownGeometry():legacyBaseGeometry(m);if(g)geometry.set(m.id,g);}
 for(const raw of pack.maps){
  if(!raw||typeof raw.id!=='string'||!raw.id||maps.has(raw.id))throw Error('duplicate_or_invalid_map_id');
  const m=structuredClone(raw);
  m.portals=m.portals??[];
  if(!Array.isArray(m.portals)||m.portals.some(p=>!inMap(p,m)||typeof p.to!=='string')||new Set(m.portals.map(portalKey)).size!==m.portals.length)throw Error('invalid_map_portals');
  geometry.set(m.id,m.terrain?creatorTerrainGeometry(m):creatorRectangleGeometry(m));
  maps.set(m.id,m);
 }
 for(const m of maps.values()){
  if(builtin.has(m.id))continue;
  m.portals=m.portals.filter(p=>maps.has(p.to));
  const e=m.entryPortal,source=maps.get(e?.from);
  if(source&&source.id!==m.id&&inMap(e,source)&&inMap(m.spawn,m)){
   const p={x:e.x,y:e.y,to:m.id,destinationArrival:{x:m.spawn.x,y:m.spawn.y}};
   if(!source.portals.some(old=>portalKey(old)===portalKey(p)))source.portals.push(p);
  }
 }
 const claimed=new Set();
 for(const m of maps.values()){
  if(builtin.has(m.id))continue;
  for(const p of m.portals){
   if(p.arrivalMode!=='portal'||p.portalReturn!==true||!builtin.has(p.to))continue;
   const target=maps.get(p.to),key=p.to+'|'+p.targetPortalId;
   if(claimed.has(key))continue;
   const match=target.portals.find(t=>portalKey(t)===p.targetPortalId);
   if(!match)continue;
   claimed.add(key);target.portals=target.portals.map(t=>t===match?{...t,to:m.id,arrivalMode:'portal',targetPortalId:portalKey(p)}:t);
  }
 }
 return {
  loadMaps:async()=>structuredClone([...maps.values()]),
  loadMap:async(_c,id)=>structuredClone(maps.get(id)??null),
  loadGeometry:async(_c,id)=>structuredClone(geometry.get(id)??null)
 };
}
