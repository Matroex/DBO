import {drawWorldMarker} from '../src/client/world-visual.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {projectWorldVisual} from '../src/battle/world-visual.mjs';
test('published tile maps and their animated transformed scenery reach the player without geometry',()=>{
 const map={id:'new',sizeX:10,sizeY:10,terrain:{version:1,tiles:Array(100).fill(5)},scenery:[{x:10,y:20,width:40,height:50,art:'assets/custom/'+'a'.repeat(64)+'.png',effect:'campfire',rotation:90,editorLayer:2},{x:0,y:0,width:20,height:20,art:'https://bad.example/a.png'}],geometry:{blocked:[]}};
 const result=projectWorldVisual(map);
 assert.equal(result.terrain.tiles.length,100);assert.equal(result.scenery.length,1);assert.equal(result.scenery[0].effect,'campfire');assert.equal(result.scenery[0].rotation,90);assert.equal(Object.hasOwn(result,'geometry'),false);
 const overlay=projectWorldVisual({...map,terrain:null,editorOverlay:{version:1,cells:{0:5,100:5,1:999}}});assert.deepEqual(overlay.editorOverlay.cells,{0:5});
});

test('ground items use the original item image and position above the ground',()=>{
 const drawn=[],image={};
 const ctx={save(){},restore(){},translate(...args){drawn.push(args);},beginPath(){},ellipse(){},fill(){},fillRect(){},strokeRect(){},drawImage(...args){drawn.push(args);}};
 drawWorldMarker(ctx,{kind:'pickup',x:10,y:15,image:'assets/items/stone.png'},{id:'forest'},path=>path==='assets/items/stone.png'?image:null,0);
 assert.deepEqual(drawn,[[10,15],[image,-11,-26,22,22]]);
});
