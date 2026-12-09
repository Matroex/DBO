import {drawWorldMarker,questMarkPosition} from '../src/client/world-visual.mjs';
import {legacyQuestSpot} from '../src/content/legacy-quest-spots.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {projectWorldVisual} from '../src/battle/world-visual.mjs';
test('published tile maps and their animated transformed scenery reach the player without geometry',()=>{
 const map={id:'new',sizeX:10,sizeY:10,terrain:{version:1,tiles:Array(100).fill(5)},scenery:[{x:10,y:20,width:40,height:50,art:'assets/custom/'+'a'.repeat(64)+'.png',effect:'campfire',rotation:90,editorLayer:2},{x:0,y:0,width:20,height:20,art:'https://bad.example/a.png'}],geometry:{blocked:[]}};
 const result=projectWorldVisual(map);
 assert.equal(result.terrain.tiles.length,100);assert.equal(result.scenery.length,1);assert.equal(result.scenery[0].effect,'campfire');assert.equal(result.scenery[0].rotation,90);assert.equal(Object.hasOwn(result,'geometry'),false);
 const overlay=projectWorldVisual({...map,terrain:null,editorOverlay:{version:1,cells:{0:5,100:5,1:999}}});assert.deepEqual(overlay.editorOverlay.cells,{0:5});
});

test('ground items are the bare item image above the ground, without a frame',()=>{
 const drawn=[],image={};
 const ctx={save(){},restore(){},translate(...args){drawn.push(args);},beginPath(){},ellipse(){},fill(){},drawImage(...args){drawn.push(args);}};
 drawWorldMarker(ctx,{kind:'pickup',x:10,y:15,image:'assets/items/stone.png'},{id:'forest'},path=>path==='assets/items/stone.png'?image:null,0);
 assert.deepEqual(drawn,[[10,15],[image,-11,-26,22,22]]);
});

test('map portal keeps the original sprite size and draws nine moving sparks',()=>{
 const image={},draws=[],sparks=[];
 const ctx={save(){},restore(){},beginPath(){},ellipse(){},fill(){},stroke(){},moveTo(){},lineTo(){},arc(...args){sparks.push(args);},drawImage(...args){draws.push(args);}};
 drawWorldMarker(ctx,{kind:'portal',x:100,y:140},{id:'forest'},()=>image,0);
 assert.deepEqual(draws,[[image,71,74,58,72]]);
 assert.equal(sparks.length,9);
 const before=sparks[0];
 drawWorldMarker(ctx,{kind:'portal',x:100,y:140},{id:'forest'},()=>image,500);
 assert.notDeepEqual(sparks[9],before);
});

// Wartości wyliczone ze wzorów main (world.js: editorQuestTargets, resolveEditorQuestPoint, drawQuestMark).
test('quest exclamation stands where main puts it for every kind of target',()=>{
 const map={id:'forest',width:1000,height:800,
  markers:[{kind:'npc',x:100,y:300,art:'assets/npc.png',width:34,height:49},{kind:'npc',x:400,y:300},{kind:'npc',x:110,y:290},{kind:'mob',x:500,y:500,art:'assets/m.png'},{kind:'mob',x:600,y:500},{kind:'boss',x:700,y:500}],
  portals:[{x:200,y:600}],scenery:[{x:300,y:100,width:80,height:60,art:'assets/house.png'}]};
 const at=(kind,x,y)=>questMarkPosition(map,{x,y,targetKind:kind});
 assert.deepEqual(at('free',250,260),{x:250,y:260},'a free point is exactly where it was placed');
 assert.deepEqual(at('npc',100,300),{x:100,y:224},'NPC with art: top of the sprite minus 27');
 assert.deepEqual(at('npc',400,300),{x:400,y:273},'NPC marker without art: 27 above the point');
 assert.deepEqual(at('npc',110,290),{x:100,y:224},'a marker lying on a sprite takes the sprite top');
 assert.deepEqual(at('portal',200,600),{x:200,y:515});
 assert.deepEqual(at('mobs',500,500),{x:500,y:401});
 assert.deepEqual(at('mobs',600,500),{x:600,y:448});
 assert.deepEqual(at('boss',700,500),{x:700,y:404});
 assert.deepEqual(at('scenery',340,130),{x:340,y:72},'object with art: top edge minus 28, centred');
 assert.deepEqual(at('scenery',800,700),{x:800,y:673},'object without art: 27 above the point');
 assert.deepEqual(questMarkPosition(map,{x:50,y:400,legacy:true}),{x:50,y:332},'built-in spot keeps 68');
 assert.deepEqual(questMarkPosition({id:'laguna'},{x:838,y:550,legacy:true}),{x:838,y:459});
 assert.deepEqual(questMarkPosition(map,{x:300,y:100}),{x:340,y:72},'old save without a type: building corner resolves to the building like in main');
 assert.deepEqual(questMarkPosition(map,{x:900,y:50}),{x:900,y:50},'a target that no longer exists leaves the mark at the saved spot');
});

test('built-in quest spots carry the exclamation offsets that main draws',()=>{
 const spot=(id,index,mapId,legacySceneryIndex)=>legacyQuestSpot(id,index,{legacySceneryIndex},mapId);
 assert.deepEqual(spot('island-krillin',0,'island').mark,{dx:0,dy:-78});
 assert.deepEqual(spot('island-master-training',0,'island').mark,{dx:49,dy:-49});
 assert.deepEqual(spot('stadium-first-tournament',0,'stadium').mark,{dx:0,dy:-11});
 assert.deepEqual(spot('stadium-first-tournament',5,'stadium').mark,{dx:0,dy:-38});
 assert.deepEqual(spot('mountain-town-journey',2,'mountainTown').mark,{dx:0,dy:-31});
 assert.deepEqual(spot('high-tower-journey',0,'highTowerForest',2).mark,{dx:0,dy:-102});
 assert.deepEqual(spot('north-journey',0,'mountainLake',0).mark,{dx:0,dy:-116});
 assert.equal(spot('forest-roshi',0,'forest').mark,undefined);
 assert.deepEqual(questMarkPosition({id:'island'},{x:294,y:179,...spot('island-master-training',0,'island')}),{x:343,y:130});
});
