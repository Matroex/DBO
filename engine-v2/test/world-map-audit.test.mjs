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
