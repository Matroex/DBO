import {validateEditableWorld} from './world-map-editor.mjs';


// Test environment only. Read only the explicitly published snapshot, never a draft.
export function createPublishedWorldCatalog(pool,initial){
 let cachedId=null,cachedCatalog=null;
 async function catalog(c){
  const {rows:[row]}=await (c??pool).query('SELECT p.id,r.snapshot FROM world_editor_publication_head h JOIN world_editor_publications p ON p.id=h.publication_id JOIN world_editor_revisions r ON r.id=p.revision_id WHERE h.singleton=true');
  const id=row?.id??'initial';
  if(cachedId===id&&cachedCatalog)return cachedCatalog;
  const snapshot=validateEditableWorld(row?.snapshot??await initial());
  const maps=new Map(snapshot.maps.map(({geometry,...map})=>[map.id,{map,geometry}]));
  const next={
   loadMaps:async()=>structuredClone([...maps.values()].map(v=>v.map)),
   loadMap:async(_c,id)=>structuredClone(maps.get(id)?.map??null),
   loadGeometry:async(_c,id)=>{
    const g=maps.get(id)?.geometry;
    // Initial trusted geometry may retain its completeness. Edited publications
    // require separate review; never trust a completeness flag from a draft.
    return g?{...structuredClone(g),complete:!row&&g.complete===true}:null;
   }
  };
  cachedId=id;cachedCatalog=next;return next;
 }
 return {
  loadMaps:async(c)=>(await catalog(c)).loadMaps(),
  loadMap:async(c,id)=>(await catalog(c)).loadMap(c,id),
  // Edited geometry stays incomplete until a separate safety approval exists.
  loadGeometry:async(c,id)=>(await catalog(c)).loadGeometry(c,id)
 };
}
