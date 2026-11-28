import {validateEditableWorld} from './world-map-editor.mjs';
import {createEditablePreviewCatalog} from './world-editable-catalog.mjs';

// Test environment only. Read only the explicitly published snapshot, never a draft.
export function createPublishedWorldCatalog(pool,initial){
 let cachedId=null,cachedCatalog=null;
 async function catalog(c){
  const {rows:[row]}=await (c??pool).query('SELECT p.id,r.snapshot FROM world_editor_publication_head h JOIN world_editor_publications p ON p.id=h.publication_id JOIN world_editor_revisions r ON r.id=p.revision_id WHERE h.singleton=true');
  const id=row?.id??'initial';
  if(cachedId===id&&cachedCatalog)return cachedCatalog;
  const snapshot=validateEditableWorld(row?.snapshot??await initial());
  const next=createEditablePreviewCatalog(snapshot);
  cachedId=id;cachedCatalog=next;return next;
 }
 return {
  loadMaps:async(c)=>(await catalog(c)).loadMaps(),
  loadMap:async(c,id)=>(await catalog(c)).loadMap(c,id),
  // Preview geometry stays incomplete: a publication is not a movement safety approval.
  loadGeometry:async(c,id)=>(await catalog(c)).loadGeometry(c,id)
 };
}
