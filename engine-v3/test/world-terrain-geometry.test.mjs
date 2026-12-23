import {terrainPalette} from '../public/world-editor-terrain.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {validateWorldStep} from '../src/battle/world-movement.mjs';
import {readFile} from 'node:fs/promises';
import {BLOCKED_TERRAIN_IDS,TERRAIN_PALETTE_SIZE,creatorTerrainPointBlocked,creatorTerrainGeometry} from '../src/battle/world-terrain-geometry.mjs';
test('server palette matches legacy terrain source',async()=>{
 const source=await readFile(new URL('../../js/world-tiles.js',import.meta.url),'utf8');
 const raw=source.slice(source.indexOf('const data='),source.indexOf('const palette'));
 const rows=[...raw.matchAll(/\[\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]\s*,\s*([01])\s*,/g)];
 assert.equal(rows.length,80);
 assert.deepEqual(terrainPalette.slice(0,80).map(t=>t.key),rows.map(r=>r[1]));
 assert.equal(terrainPalette.length,TERRAIN_PALETTE_SIZE);
 assert.deepEqual(terrainPalette.filter(t=>t.blocked).map(t=>t.id),BLOCKED_TERRAIN_IDS);
 assert.deepEqual(rows.flatMap((r,i)=>r[3]==='1'?[i]:[]),BLOCKED_TERRAIN_IDS.filter(id=>id<80));
 assert.equal(rows[38][1],'gold');
});
test('terrain imports contiguous blocked runs and preserves explicit obstacles',()=>{
 const map={sizeX:10,sizeY:10,blocked:[[1,1,2,2]],scenery:[],terrain:{version:1,tiles:Array(100).fill(0)}};
 map.terrain.tiles[12]=5;map.terrain.tiles[13]=8;
 assert.equal(creatorTerrainPointBlocked(map,64,32),true);
 assert.equal(creatorTerrainPointBlocked(map,128,32),false);
 assert.equal(creatorTerrainPointBlocked(map,320,32),true);
 const g=creatorTerrainGeometry(map);
 assert.deepEqual(g.blocked,[[1,1,2,2],[64,32,128,64]]);
 assert.equal(g.complete,false);
 map.terrain.tiles[0]=TERRAIN_PALETTE_SIZE;assert.throws(()=>creatorTerrainGeometry(map),/invalid_creator_terrain/);
});
test('gold terrace uses legacy circular boundary',()=>{
 const map={sizeX:10,sizeY:10,blocked:[],scenery:[],terrain:{version:1,tiles:Array(100).fill(38),terrace:{x:160,y:160,r:64}}};
 assert.equal(creatorTerrainPointBlocked(map,224,160),false);
 assert.equal(creatorTerrainPointBlocked(map,225,160),true);
 const g=creatorTerrainGeometry(map);
 assert.equal(g.terracePending,false);
 assert.deepEqual(validateWorldStep(g,{x:160,y:160},{x:224,y:160},100),{x:224,y:160});
 assert.throws(()=>validateWorldStep(g,{x:160,y:160},{x:225,y:160},100),/world_path_blocked/);
 // Both endpoints are outside the special gold band, but crossing it outside the circle is forbidden.
 assert.throws(()=>validateWorldStep(g,{x:0,y:160},{x:160,y:160},200),/world_path_blocked/);
});
