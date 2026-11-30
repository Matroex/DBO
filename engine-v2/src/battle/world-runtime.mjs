import {loadIslandRaster} from './world-island-raster.mjs';
import {readFile} from 'node:fs/promises';
import {loadWorldMoveSpeedPct,authorizeWorldPortal,loadMovementRules} from './world-travel-policy.mjs';
import {createPortalResolver} from './world-portal-catalog.mjs';
import {createPublishedWorldCatalog} from './world-published-catalog.mjs';
import {createWorldMapCatalog} from './world-map-catalog.mjs';
import {exportEditableWorld,validateEditableWorld} from './world-map-editor.mjs';

// Only the trusted server chooses the source of map definitions. Drafts are never read by gameplay.
export async function createWorldRuntime(pool,{pack,islandRaster,requireReviewedGeometry=true}={}){
 if(!pool)throw Error('World runtime requires database');
 const source=pack??JSON.parse(await readFile(new URL('../../../data/gm-world-published.json',import.meta.url),'utf8'));
 const raster=islandRaster===undefined&&!pack?await loadIslandRaster():islandRaster;
 const initial=validateEditableWorld(await exportEditableWorld(createWorldMapCatalog(source,{islandRaster:raster})));
 const initialSnapshot=async()=>structuredClone(initial);
 const catalog=createPublishedWorldCatalog(pool,initialSnapshot);
 const resolvePortal=createPortalResolver({
  loadMaps:c=>catalog.loadMaps(c),
  loadGeometry:(c,id)=>catalog.loadGeometry(c,id),
  authorize:async(c,args)=>(await catalog.loadGeometry(c,args.source.id))?.complete===true&&await authorizeWorldPortal(c,args)
 });
 return {initialSnapshot,adapters:{
  inspectMap:(c,id)=>catalog.loadMapWithGeometry(c,id),
  loadMap:async(c,id)=>{
   const map=await catalog.loadMapWithGeometry(c,id);
   if(requireReviewedGeometry&&map?.geometry?.complete!==true)return null;
   return map;
  },
  movement:{loadGeometry:(c,id)=>catalog.loadGeometry(c,id),loadMoveSpeedPct:loadWorldMoveSpeedPct,loadMovementRules,maxElapsedMs:100},
  portals:{resolvePortal}
 }};
}
