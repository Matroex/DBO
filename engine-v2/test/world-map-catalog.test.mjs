import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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
