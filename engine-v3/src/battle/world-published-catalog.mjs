import {withLegacyMapArt} from './world-legacy-art.mjs';
import {validateEditableWorld} from './world-map-editor.mjs';


// The staged head is not the live world. Only the nearest approved ancestor is active.
export async function readActiveWorldPublication(c){
 const {rows:[row]}=await c.query(`WITH RECURSIVE lineage AS (
 SELECT p.id,p.revision_id,p.previous_id,0 AS depth FROM world_editor_publication_head h JOIN world_editor_publications p ON p.id=h.publication_id WHERE h.singleton=true
 UNION ALL
 SELECT p.id,p.revision_id,p.previous_id,l.depth+1 FROM lineage l JOIN world_editor_publications p ON p.id=l.previous_id
 ) SELECT l.id,l.revision_id,r.snapshot,a.approved_map_ids FROM lineage l JOIN world_geometry_approvals a ON a.publication_id=l.id JOIN world_editor_revisions r ON r.id=l.revision_id ORDER BY l.depth LIMIT 1`);
 return row??null;
}
export function createPublishedWorldCatalog(pool,initial){
 let cachedId=null,cachedCatalog=null;
 async function catalog(c){
  const row=await readActiveWorldPublication(c??pool);
  const id=row?row.id+':'+JSON.stringify(row.approved_map_ids??[]):'initial';
  if(cachedId===id&&cachedCatalog)return cachedCatalog;
  const snapshot=validateEditableWorld(row?.snapshot??await initial());
  const maps=new Map(snapshot.maps.map(({geometry,...map})=>[map.id,{map:withLegacyMapArt(map),geometry}]));
  const geometryFor=id=>{
   const g=maps.get(id)?.geometry;
   return g?{...structuredClone(g),complete:row?(row.approved_map_ids??[]).includes(id):g.complete===true}:null;
  };
  const next={
   loadMaps:async()=>structuredClone([...maps.values()].map(v=>v.map)),
   loadMap:async(_c,id)=>structuredClone(maps.get(id)?.map??null),
   loadGeometry:async(_c,id)=>geometryFor(id),
   loadMapWithGeometry:async(_c,id)=>maps.has(id)?{...structuredClone(maps.get(id).map),geometry:geometryFor(id)}:null
  };
  cachedId=id;cachedCatalog=next;return next;
 }
 return {
  loadMaps:async(c)=>(await catalog(c)).loadMaps(),
  loadMap:async(c,id)=>(await catalog(c)).loadMap(c,id),
  loadMapWithGeometry:async(c,id)=>(await catalog(c)).loadMapWithGeometry(c,id),
  // Only explicitly approved maps in the active publication enable movement.
  loadGeometry:async(c,id)=>(await catalog(c)).loadGeometry(c,id)
 };
}
