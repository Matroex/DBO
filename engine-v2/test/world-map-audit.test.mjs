import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldMapCatalog} from '../src/battle/world-map-catalog.mjs';
import {auditWorldMaps} from '../src/battle/world-map-audit.mjs';
test('audit identifies missing geometry and blocked spawn without certifying drafts',async()=>{
 const rows=await auditWorldMaps(createWorldMapCatalog({version:1,maps:[]}));
 const byId=new Map(rows.map(r=>[r.id,r]));
 assert.equal(rows.length,14);
 assert.equal(byId.get('laguna').spawn,'walkable');
 assert.equal(byId.get('stadium').spawn,'walkable');
 assert.equal(byId.get('island').geometry,'missing');
 assert.equal(byId.get('laguna').geometry,'draft');
 assert.equal(rows.filter(r=>r.geometry==='complete').length,0);
});

import {validateWorldStep} from '../src/battle/world-movement.mjs';
test('stadium entry is inside original arena bounds and walkable without widening the arena',async()=>{
 const c=createWorldMapCatalog({version:1,maps:[]}),m=await c.loadMap(null,'stadium'),g=await c.loadGeometry(null,'stadium');
 assert.deepEqual(m.spawn,{x:160,y:208});
 assert.deepEqual(validateWorldStep(g,m.spawn,{x:160,y:160},48),{x:160,y:160});
 assert.throws(()=>validateWorldStep(g,m.spawn,{x:160,y:224},16),/world_path_blocked/);
});

test('draft collision audit reports blocked points and does not mutate approval',async()=>{
 const geometry={width:320,height:320,blocked:[[20,20,40,40]],complete:false};
 const maps=[{id:'a',spawn:{x:30,y:30},portals:[{x:10,y:10,to:'b',arrivalMode:'spawn'}]},{id:'b',spawn:{x:50,y:50},portals:[]}];
 const rows=await auditWorldMaps({loadMaps:async()=>maps,loadGeometry:async()=>geometry});
 assert.equal(rows[0].spawn,'world_path_blocked');
 assert.equal(rows[0].portals[0].source,'walkable');
 assert.equal(rows[0].portals[0].arrival,'walkable');
 assert.equal(rows[0].portals[0].geometryComplete,false);
 assert.equal(rows[1].geometry,'draft');
 assert.equal(geometry.complete,false);
});
