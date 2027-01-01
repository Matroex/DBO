import {loadIslandRaster} from './world-island-raster.mjs';
import {readFile} from 'node:fs/promises';
import {loadWorldMapSpeedPct,authorizeWorldPortal,loadMovementRules} from './world-travel-policy.mjs';
import {createPortalResolver} from './world-portal-catalog.mjs';
import {createPublishedWorldCatalog} from './world-published-catalog.mjs';
import {createWorldMapCatalog} from './world-map-catalog.mjs';
import {exportEditableWorld,validateEditableWorld} from './world-map-editor.mjs';

// Only the trusted server chooses the source of map definitions. Drafts are never read by gameplay.
// Krok ruchu liczył prędkość postaci 11 zapytaniami (statystyki, umiejętności, gildia, ekwipunek...).
// Wynik pamiętamy kilka sekund: po zmianie ekwipunku prędkość zmienia się z takim opóźnieniem.
// shortcut: pamięć w jednym procesie, 3 s; przy kilku procesach silnika każdy ma własną.
export function briefly(load,keyOf,ms=3000){
 const seen=new Map();
 return async(c,...args)=>{
  const key=keyOf(c,...args),now=Date.now(),hit=seen.get(key);
  if(hit&&hit.until>now)return hit.value;
  const value=await load(c,...args);
  seen.set(key,{value,until:now+ms});
  if(seen.size>2000)for(const [k,e] of seen)if(e.until<=now)seen.delete(k);
  return value;
 };
}
export async function createWorldRuntime(pool,{pack,islandRaster,requireReviewedGeometry=true}={}){
 if(!pool)throw Error('World runtime requires database');
 const source=pack??JSON.parse(await readFile(new URL('../../../data/gm-world-published.json',import.meta.url),'utf8'));
 const raster=islandRaster===undefined&&!pack?await loadIslandRaster():islandRaster;
 const initial=validateEditableWorld(await exportEditableWorld(createWorldMapCatalog(source,{islandRaster:raster})));
 const initialSnapshot=async()=>structuredClone(initial);
 const catalog=createPublishedWorldCatalog(pool,initialSnapshot);
 const resolvePortal=async(c,args)=>{
  const view=await catalog.open(c);
  return createPortalResolver({
   loadMaps:view.loadMaps,
   loadGeometry:view.loadGeometry,
   authorize:async(c,args)=>(await view.loadGeometry(c,args.source.id))?.complete===true&&await authorizeWorldPortal(c,args)
  })(c,args);
 };
 return {initialSnapshot,adapters:{
  inspectMap:Object.assign((c,id)=>catalog.loadMapWithGeometry(c,id),{open:async c=>(await catalog.open(c)).loadMapWithGeometry}),
  loadMaps:c=>catalog.loadMaps(c),
  // [L25] Id i nazwy wszystkich map, także bez zatwierdzonej geometrii (loadMap.names je pomija).
  mapNames:async c=>(await catalog.open(c)).mapNames(false),
  loadMap:Object.assign(async(c,id)=>{
   const map=await catalog.loadMapWithGeometry(c,id);
   if(requireReviewedGeometry&&map?.geometry?.complete!==true)return null;
   return map;
  },{names:async c=>(await catalog.open(c)).mapNames(requireReviewedGeometry),
   // [M24] loadMaps zwraca też mapy niezatwierdzone, więc zostają tylko te, które zna mapNames.
   maps:async c=>{
    const view=await catalog.open(c),known=view.mapNames(requireReviewedGeometry);
    return (await view.loadMaps()).filter(map=>known.has(map.id));
   }}),
  movement:{loadGeometry:(c,id)=>catalog.loadGeometry(c,id),loadMoveSpeedPct:briefly(loadWorldMapSpeedPct,(c,id)=>id),loadMovementRules:briefly(loadMovementRules,()=>'rules'),maxElapsedMs:350,tapMs:150},
  portals:{resolvePortal}
 }};
}
