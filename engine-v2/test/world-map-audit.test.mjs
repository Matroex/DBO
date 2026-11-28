import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldMapCatalog} from '../src/battle/world-map-catalog.mjs';
import {auditWorldMaps} from '../src/battle/world-map-audit.mjs';
test('audit identifies missing geometry and blocked spawn without certifying drafts',async()=>{
 const rows=await auditWorldMaps(createWorldMapCatalog({version:1,maps:[]}));
 const byId=new Map(rows.map(r=>[r.id,r]));
 assert.equal(rows.length,14);
 assert.equal(byId.get('laguna').spawn,'walkable');
 assert.equal(byId.get('stadium').spawn,'world_path_blocked');
 assert.equal(byId.get('island').geometry,'missing');
 assert.equal(byId.get('laguna').geometry,'draft');
 assert.equal(rows.filter(r=>r.geometry==='complete').length,0);
});
