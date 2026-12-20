import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createPublishedWorldCatalog} from '../src/battle/world-published-catalog.mjs';
import {createWorldMapCatalog} from '../src/battle/world-map-catalog.mjs';
test('catalog imports published maps and preserves original encounter definitions',async()=>{
 const pack=JSON.parse(await readFile(new URL('../../data/gm-world-published.json',import.meta.url),'utf8'));
 const catalog=createWorldMapCatalog(pack);
 const maps=await catalog.loadMaps();
 assert.equal(maps.length,14+pack.maps.length);
 const forest=await catalog.loadMap(null,'forest');
 assert.equal(forest.mobs.x,736);
 assert.equal(forest.mobs.y,256);
 const map=await catalog.loadMap(null,'nowa-mapa-3');
 assert.equal(map.portals[0].to,'nowa-mapa-4');
 assert.equal((await catalog.loadGeometry(null,map.id)).complete,false);
 assert.equal((await catalog.loadGeometry(null,'forest')).complete,false);
 assert.equal((await catalog.loadGeometry(null,'laguna')).width,1536);
 assert.equal(await catalog.loadGeometry(null,'island'),null);
 forest.mobs.x=0;assert.equal((await catalog.loadMap(null,'forest')).mobs.x,736);
 assert.equal(await catalog.loadMap(null,'missing'),null);
});
test('publication cannot overwrite a built-in or duplicate an ID',()=>{
 assert.throws(()=>createWorldMapCatalog({version:1,maps:[{id:'forest'}]}),/duplicate_or_invalid_map_id/);
});

import {loadIslandRaster} from '../src/battle/world-island-raster.mjs';
import {validateWorldStep} from '../src/battle/world-movement.mjs';
test('trusted original island raster yields a candidate, not automatically approved geometry',async()=>{
 const raster=await loadIslandRaster();assert.ok(raster,'original PNG must be present in checkout');
 assert.match(raster.sourceSha256,/^[a-f0-9]{64}$/);assert.equal(raster.rgba.length,900);
 const catalog=createWorldMapCatalog({version:1,maps:[]},{islandRaster:raster});
 const map=await catalog.loadMap(null,'island'),g=await catalog.loadGeometry(null,'island');
 assert.equal(g.complete,false);assert.equal(g.width,480);assert.equal(g.height,480);
 assert.ok(g.blocked.length>0);assert.ok(g.blocked.length<=225);
 assert.deepEqual(validateWorldStep(g,map.spawn,map.spawn,1),map.spawn);
});

test('original art also works with older approved snapshots while custom art is preserved',async()=>{
 const catalog=createWorldMapCatalog({version:1,maps:[]});
 const lagoon=await catalog.loadMap(null,'laguna');
 const {art,width,height,offsetY,...savedNpc}=lagoon.npc[0];
 assert.equal(art,'assets/npc/opiekun-laguny.png');
 const snapshot={version:2,maps:[{...lagoon,geometry:await catalog.loadGeometry(null,'laguna'),npc:[savedNpc,{...savedNpc,x:500,art:'assets/custom-guardian.png'}]}]};
 const db={query:async()=>({rows:[{id:'old-revision',snapshot,approved_map_ids:['laguna']}]})};
 const live=createPublishedWorldCatalog(db,async()=>assert.fail('expected existing publication'));
 const [restored,custom]=(await live.loadMap(db,'laguna')).npc;
 assert.deepEqual(restored,{...savedNpc,art,width,height,offsetY});
 assert.equal(custom.art,'assets/custom-guardian.png');
 assert.equal(snapshot.maps[0].npc[0].art,undefined);
});
