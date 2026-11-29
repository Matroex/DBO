import {validateEditableWorld} from './world-map-editor.mjs';


// Test environment only. Read only the explicitly published snapshot, never a draft.
export function createPublishedWorldCatalog(pool,initial){
 let cachedId=null,cachedCatalog=null;
 async function catalog(c){
  const {rows:[row]}=await (c??pool).query('SELECT p.id,r.snapshot,a.approved_map_ids FROM world_editor_publication_head h JOIN world_editor_publications p ON p.id=h.publication_id JOIN world_editor_revisions r ON r.id=p.revision_id LEFT JOIN world_geometry_approvals a ON a.publication_id=p.id WHERE h.singleton=true');
  const id=row?row.id+':'+JSON.stringify(row.approved_map_ids??[]):'initial';
  if(cachedId===id&&cachedCatalog)return cachedCatalog;
  const snapshot=validateEditableWorld(row?.snapshot??await initial());
  const maps=new Map(snapshot.maps.map(({geometry,...map})=>[map.id,{map,geometry}]));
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
  // Only explicitly approved maps in the current publication enable movement.
  loadGeometry:async(c,id)=>(await catalog(c)).loadGeometry(c,id)
 };
}
