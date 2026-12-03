import {validateEditableWorld} from './world-map-editor.mjs';
// A draft preview consumes the complete edited snapshot, including original story maps.
// Never reload hard-coded originals on top of an edited snapshot.
export function createEditablePreviewCatalog(pack){
 const checked=validateEditableWorld(pack);
 const maps=new Map(checked.maps.map(({geometry,...map})=>[map.id,{map,geometry:geometry?{...geometry,complete:false}:null}]));
 return {
  loadMaps:async()=>structuredClone([...maps.values()].map(v=>v.map)),
  loadMap:async(_c,id)=>structuredClone(maps.get(id)?.map??null),
  loadGeometry:async(_c,id)=>structuredClone(maps.get(id)?.geometry??null)
 };
}
