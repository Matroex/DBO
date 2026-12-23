import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PNG} from 'pngjs';
import {realmProps,realmNpcs,extraProps,extraNpcs} from '../public/world-editor-extra.mjs';
import {npcAssets} from '../public/world-editor-npcs.mjs';
import {newTerrainMap,paintTerrain,terrainPalette} from '../public/world-editor-terrain.mjs';
import {projectWorldVisual} from '../src/battle/world-visual.mjs';
import {creatorTerrainPointBlocked} from '../src/battle/world-terrain-geometry.mjs';
const root=new URL('../../',import.meta.url);
test('realm sprites have unique keys and artwork at declared size',()=>{
 const keys=new Set([...extraProps,...extraNpcs,...npcAssets].map(a=>a.key)),hashes=new Set();
 for(const a of [...realmProps,...realmNpcs]){
  assert.ok(!keys.has(a.key),a.key);keys.add(a.key);
  const bytes=readFileSync(new URL(a.art,root)),hash=createHash('sha256').update(bytes).digest('hex');
  assert.ok(!hashes.has(hash),a.key);hashes.add(hash);
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[a.width,a.height],a.key);
 }
});
test('all realm borders have the same connecting masks as the original rock border',()=>{
 const files=readdirSync(new URL('assets/ui/map-editor/edges/',root));
 const masks=files.filter(f=>f.startsWith('rock-block-')).map(f=>f.slice(4));
 assert.equal(masks.length,47);
 for(const [name,count] of [['realm',50],['emma',8]])for(let i=0;i<count;i++){
  for(const suffix of masks)assert.ok(files.includes(name+i+suffix),name+i+suffix);
 }
});
test('white chamber, blocked clouds, serpent road and overlay survive projection',()=>{
 const atlas=PNG.sync.read(readFileSync(new URL('assets/ui/map-editor/realm-floors.png',root)));
 assert.equal(atlas.width*atlas.height,(terrainPalette.length-80)*128*128);
 for(let y=0;y<128;y++)assert.ok(atlas.data.subarray(y*atlas.width*4,(y*atlas.width+128)*4).every(n=>n===255));
 const map=newTerrainMap({id:'court',name:'Sąd',sizeX:10,sizeY:10,tile:180});
 const road=paintTerrain(map,{x:32,y:96},{x:256,y:96},196);
 assert.equal(creatorTerrainPointBlocked(road,80,112),false);
 assert.equal(creatorTerrainPointBlocked(road,80,80),true);
 assert.equal(projectWorldVisual(road).terrain.tiles[32],196);
 assert.deepEqual(projectWorldVisual({sizeX:10,sizeY:10,editorOverlay:{version:1,cells:{0:199,1:200}}}).editorOverlay.cells,{0:199});
});
