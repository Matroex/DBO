import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldMapCatalog} from '../src/battle/world-map-catalog.mjs';
import {exportEditableWorld,replaceEditableMap} from '../src/battle/world-map-editor.mjs';
import {createEditablePreviewCatalog} from '../src/battle/world-editable-catalog.mjs';
test('preview uses edited original map definitions without restoring hardcoded values',async()=>{
 const original=createWorldMapCatalog({version:1,maps:[]});
 const draft=await exportEditableWorld(original),m=draft.maps.find(m=>m.id==='forest');
 const edited=replaceEditableMap(draft,{...m,name:'Edited forest',spawn:{x:400,y:500},mobs:{...m.mobs,x:444},geometry:{...m.geometry,blocked:[]}});
 const preview=createEditablePreviewCatalog(edited);
 assert.equal((await preview.loadMap(null,'forest')).name,'Edited forest');
 assert.equal((await preview.loadMap(null,'forest')).mobs.x,444);
 assert.deepEqual((await preview.loadMap(null,'forest')).spawn,{x:400,y:500});
 assert.deepEqual((await preview.loadGeometry(null,'forest')).blocked,[]);
 assert.equal((await original.loadMap(null,'forest')).mobs.x,736);
 assert.equal((await preview.loadGeometry(null,'forest')).complete,false);
 const exported=await exportEditableWorld(preview);
 assert.deepEqual(exported,edited);
});
