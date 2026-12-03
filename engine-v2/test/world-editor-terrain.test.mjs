import test from 'node:test';
import assert from 'node:assert/strict';
import {newTerrainMap,commitTerrain} from '../public/world-editor-terrain.mjs';

const water=5,manual=[3,200,40,240];
test('commitTerrain keeps manual blocks and replaces generated tile runs',()=>{
 const before=newTerrainMap({id:'t',name:'T',sizeX:10,sizeY:10});
 before.geometry.blocked.push(manual);
 const painted=structuredClone(before);painted.terrain.tiles[0]=water;
 commitTerrain(before,painted);
 assert.deepEqual(painted.geometry.blocked,[manual,[0,0,32,32]]);
 const cleared=structuredClone(painted);cleared.terrain.tiles[0]=0;
 commitTerrain(painted,cleared);
 assert.deepEqual(cleared.geometry.blocked,[manual]);
 assert.equal(cleared.geometry.complete,false);
});
