import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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
