import {drawWorldGround,drawWorldMarker,questMarkPosition} from '../src/client/world-visual.mjs';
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

// Wykrzyknik stoi w zapisanym punkcie, czyli tam, gdzie żółta kropka w kreatorze, niezależnie od typu celu.
test('quest exclamation stands exactly on the saved point, like the yellow dot in the creator',()=>{
 const map={id:'banditLand',width:464,height:1200,markers:[{kind:'npc',x:100,y:300,art:'assets/npc.png',height:49}],portals:[{x:200,y:600}],scenery:[{x:321,y:1030,width:104,height:89,art:'assets/camp.png'}]};
 for(const [kind,x,y] of [['free',250,260],['scenery',373,1074],['scenery',321,1030],['npc',100,300],['portal',200,600],['mobs',380,350],[undefined,772,209],[null,10,20]])
  assert.deepEqual(questMarkPosition(map,{x,y,targetKind:kind}),{x,y},String(kind));
});

test('built-in spots keep the main offset above the NPC and the creator shows the dot there',()=>{
 assert.deepEqual(questMarkPosition({id:'forest'},{x:50,y:400,legacy:true}),{x:50,y:332});
 assert.deepEqual(questMarkPosition({id:'laguna'},{x:838,y:550,legacy:true}),{x:838,y:459});
 assert.deepEqual(questMarkPosition({id:'island'},{x:294,y:179,legacy:true,mark:{dx:49,dy:-49}}),{x:343,y:130});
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
 assert.deepEqual(questMarkPosition({id:'island'},{x:294,y:179,legacy:true,...spot('island-master-training',0,'island')}),{x:343,y:130});
});

test('hidden map points are not drawn in the game, but the quest mark still is',()=>{
 const calls=[],ctx=new Proxy({},{get:(_,k)=>(...a)=>calls.push(k),set:()=>true});
 drawWorldMarker(ctx,{kind:'npc',x:10,y:10,hidden:true,label:'X'},{id:'forest'},()=>null,0);
 drawWorldMarker(ctx,{kind:'mob',x:10,y:10,hidden:true},{id:'forest'},()=>null,0);
 assert.deepEqual(calls,[]);
 drawWorldMarker(ctx,{kind:'quest',x:10,y:10,hidden:true},{id:'forest',width:100,height:100},()=>null,0);
 assert.ok(calls.length>0);
});

test('the tile layer is redrawn only when the map content or its tile art changes',t=>{
 const before=globalThis.document;t.after(()=>{globalThis.document=before;});
 globalThis.document={createElement:()=>({getContext:()=>({save(){},restore(){},beginPath(){},rect(){},clip(){}})})};
 let draws=0,ready='a';
 const renderer={readiness:()=>ready,draw:()=>++draws,drawCell:()=>++draws,drawWater(){}};
 const ctx={fillRect(){},drawImage(){}};
 // Jak w grze: każde pobranie świata daje świeżą kopię mapy.
 const ground=map=>{drawWorldGround(ctx,structuredClone(map),()=>null,renderer,0);return draws;};
 const map={id:'m',width:64,height:32,sizeX:2,sizeY:1,spawn:{x:16,y:16},terrain:{version:1,tiles:[0,1]}};
 assert.equal(ground(map),1);
 assert.equal(ground(map),1,'the same map fetched again reuses the layer');
 assert.equal(ground({...map,terrain:{version:1,tiles:[0,2]}}),2,'a changed tile');
 assert.equal(ground({...map,terrain:{version:1,tiles:[0,2],visual:{details:0}}}),3,'changed visual settings');
 // Każdy krok zmienia jedno pole względem poprzedniego, inaczej przerysowanie mogłoby wynikać z czego innego.
 let current={...map,terrain:{version:1,tiles:[0,2],visual:{details:0}}};
 for(const [i,[field,value]] of [['spawn',{x:48,y:16}],['width',96],['height',64],['sizeX',3],['sizeY',2]].entries()){
  current={...current,[field]:value};
  assert.equal(ground(current),4+i,'changed '+field);
 }
 ready='b';
 assert.equal(ground(current),9,'tile art finished loading');
 const overlay={...map,terrain:null,editorOverlay:{version:1,cells:{0:5}}};
 assert.equal(ground(overlay),10,'a built-in map with painted cells');
 assert.equal(ground(overlay),10);
 assert.equal(ground({...overlay,editorOverlay:{version:1,cells:{1:5}}}),11,'a moved painted cell');
});

test('the tile layer renderer sees only the map fields that make up the cache key',t=>{
 const before=globalThis.document;t.after(()=>{globalThis.document=before;});
 globalThis.document={createElement:()=>({getContext:()=>({save(){},restore(){},beginPath(){},rect(){},clip(){}})})};
 const seen=[],renderer={readiness:()=>'key-fields',draw:(_,map)=>seen.push(map),drawCell:(_,map)=>seen.push(map),drawWater(){}};
 const map={id:'m',name:'n',width:64,height:32,sizeX:2,sizeY:1,spawn:{x:16,y:16},scenery:[],unkeyed:1};
 for(const source of [{...map,terrain:{version:1,tiles:[0,1]}},{...map,editorOverlay:{version:1,cells:{0:5}}}])
  drawWorldGround({fillRect(){},drawImage(){}},source,()=>null,renderer,0);
 assert.equal(seen.length,2);
 for(const view of seen)for(const field of ['id','name','scenery','unkeyed'])assert.equal(field in view,false,field);
});
