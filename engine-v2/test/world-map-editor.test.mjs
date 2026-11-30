import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadIslandRaster} from '../src/battle/world-island-raster.mjs';
import {createEditablePreviewCatalog} from '../src/battle/world-editable-catalog.mjs';
import {createWorldMapCatalog} from '../src/battle/world-map-catalog.mjs';
import {exportEditableWorld,replaceEditableMap} from '../src/battle/world-map-editor.mjs';
test('all legacy and creator maps can be exported and edited without changing stable IDs',async()=>{
 const pack=JSON.parse(await readFile(new URL('../../data/gm-world-published.json',import.meta.url),'utf8'));
 const draft=await exportEditableWorld(createWorldMapCatalog(pack));
 assert.equal(draft.maps.length,14+pack.maps.length);
 let current=draft;
 for(const m of draft.maps){
  current=replaceEditableMap(current,{...m,name:m.name+' test'});
 }
 assert.deepEqual(current.maps.map(m=>m.id),draft.maps.map(m=>m.id));
 assert.ok(current.maps.every(m=>m.name.endsWith(' test')));
 assert.ok(draft.maps.every(m=>!m.name.endsWith(' test')));
 assert.ok(current.maps.every(m=>!m.geometry?.complete));
});
test('editing does not permit missing portal destinations',async()=>{
 const draft=await exportEditableWorld(createWorldMapCatalog({version:1,maps:[]}));
 const m=draft.maps.find(m=>m.id==='laguna');
 assert.throws(()=>replaceEditableMap(draft,{...m,portals:[{x:100,y:100,to:'missing'}]}),/missing_portal_destination/);
});

test('all repository maps retain editable geometry and independent previews with the original island image',async()=>{
 const pack=JSON.parse(await readFile(new URL('../../data/gm-world-published.json',import.meta.url),'utf8'));
 const islandRaster=await loadIslandRaster();
 assert.ok(islandRaster);
 const original=await exportEditableWorld(createWorldMapCatalog(pack,{islandRaster}));
 const initial=structuredClone(original);
 assert.ok(original.maps.every(m=>m.geometry));
 let edited=original;
 for(const m of original.maps){
  const copy=structuredClone(m);
  copy.name+=' [draft]';
  copy.geometry.blocked.push([1,1,2,2]);
  copy.geometry.complete=true; // an editor cannot grant runtime approval
  edited=replaceEditableMap(edited,copy);
 }
 const preview=createEditablePreviewCatalog(edited);
 assert.deepEqual((await preview.loadMaps()).map(m=>m.id),original.maps.map(m=>m.id));
 for(const m of original.maps){
  const map=await preview.loadMap(null,m.id),geometry=await preview.loadGeometry(null,m.id);
  assert.equal(map.name,m.name+' [draft]');
  assert.deepEqual(geometry.blocked,[...m.geometry.blocked,[1,1,2,2]]);
  assert.equal(geometry.complete,false);
  geometry.blocked.length=0;
  assert.equal((await preview.loadGeometry(null,m.id)).blocked.length,m.geometry.blocked.length+1);
 }
 assert.deepEqual(original,initial);
});
