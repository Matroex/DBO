import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadIslandRaster} from '../src/battle/world-island-raster.mjs';
import {createEditablePreviewCatalog} from '../src/battle/world-editable-catalog.mjs';
import {createWorldMapCatalog} from '../src/battle/world-map-catalog.mjs';
import {exportEditableWorld,replaceEditableMap,validateEditableWorld} from '../src/battle/world-map-editor.mjs';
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

test('map drafts reject off-map portal sources, invalid modes and hidden malformed collision shapes',()=>{
 const map={id:'a',name:'A',sizeX:10,sizeY:10,spawn:{x:16,y:16},portals:[],geometry:{width:320,height:320,blocked:[]}};
 const pack=m=>({version:2,maps:[m]});
 for(const p of [{x:-1,y:0,to:'a'},{x:320,y:10,to:'a'},{x:10,y:320,to:'a'},{x:20,y:20,to:'a',portalId:3},{x:20,y:20,to:'a',arrivalMode:'typo'},null]){
  assert.throws(()=>validateEditableWorld(pack({...map,portals:[p]})),/invalid_map_portals|invalid_portal_destination/);
 }
 for(const g of [{circles:[{x:0,y:0,r:10},{x:4,y:4,r:-1}]},{polygons:[[[0,0],[10,0],[5,4],[10,10],[0,10]]]},{terrace:{x:0,y:0,r:10,cells:[[1,1,0,0]]}}]){
  assert.throws(()=>validateEditableWorld(pack({...map,geometry:{...map.geometry,...g}})),/invalid_map_geometry/);
 }
 assert.equal(validateEditableWorld(pack({...map,portals:[{x:319.9,y:0,to:'a',arrivalMode:'spawn'}]})).maps.length,1);
});

test('map drafts reject malformed NPCs and scenery before runtime loads them',()=>{
 const map={id:'a',name:'A',sizeX:10,sizeY:10,portals:[],geometry:null};
 const validate=patch=>validateEditableWorld({version:2,maps:[{...map,...patch}]});
 for(const npc of [{},'npc',[null],[{x:320,y:2}],[{x:'16',y:4}]]){
  assert.throws(()=>validate({npc}),{message:'invalid_map_npcs'});
 }
 for(const scenery of [{},'scenery',[null],[{x:2,y:3,width:4,height:0}]]){
  assert.throws(()=>validate({scenery}),{message:'invalid_map_scenery'});
 }
 const npc=[{x:0,y:319.5,label:'NPC'}],scenery=[{x:-8,y:300,width:32,height:32}];
 const result=validate({npc,scenery}).maps[0];
 assert.deepEqual(result.npc,npc);
 assert.deepEqual(result.scenery,scenery);
});
