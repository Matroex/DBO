import test from 'node:test';
import assert from 'node:assert/strict';
import {newTerrainMap,paintTerrain,paintLegacyOverlay} from '../public/world-editor-terrain.mjs';
import {pickPoint} from '../public/world-editor-content.mjs';
// Renderer przy imporcie ładuje atlasy; w Node wystarczy pusty obraz.
globalThis.Image=class{addEventListener(){}};
await import('../public/world-editor-renderer.mjs');
import {validateEditableWorld} from '../src/battle/world-map-editor.mjs';
import {creatorTerrainGeometry} from '../src/battle/world-terrain-geometry.mjs';

import {creatorRectangleGeometry} from '../src/battle/world-creator-geometry.mjs';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';

const make=(sizeX,sizeY=15)=>newTerrainMap({id:'droga',name:'Droga Węża',sizeX,sizeY});
const pack=map=>({version:2,maps:[map]});

test('mapa o szerokości 200 jest malowana, rysowana i przyjmowana przez serwer do prawego brzegu',()=>{
 const end={x:199*32+16,y:16};
 const map=paintTerrain(make(200),end,end,5);
 assert.equal(map.terrain.tiles[199],5);
 assert.deepEqual(map.geometry.blocked,[[6368,0,6400,32]]);
 map.spawn={x:6380,y:100,label:'Koniec'};
 assert.doesNotThrow(()=>validateEditableWorld(pack(map)));
 assert.equal(creatorTerrainGeometry({...map,blocked:[]}).width,6400);
 assert.equal(globalThis.DBIEditorTerrain.valid(map),true);
 assert.equal(pickPoint(map,6300,100,1).x,6300);
 const png={id:'png',sizeX:200,sizeY:15,art:'assets/world/a.png',geometry:null};
 assert.equal(paintLegacyOverlay(png,end,end,2).editorOverlay.cells[199],2);
});

test('szerokość 201 i wysokość 101 są odrzucane',()=>{
 assert.throws(()=>make(201));
 assert.throws(()=>make(10,101));
 const wide={...make(200),sizeX:201,geometry:null,terrain:{version:1,tiles:Array(201*15).fill(0)}};
 assert.throws(()=>validateEditableWorld(pack(wide)),/invalid_editable_map/);
 assert.throws(()=>creatorTerrainGeometry({...wide,blocked:[]}),/invalid_creator_terrain/);
 assert.throws(()=>paintLegacyOverlay({sizeX:201,sizeY:15,art:'a'},{x:0,y:0},{x:0,y:0},2));
});

test('import prostokątów przyjmuje szerokość 200 i odrzuca 201',()=>{
 const map=sizeX=>({sizeX,sizeY:15,blocked:[],scenery:[]});
 assert.equal(creatorRectangleGeometry(map(200)).width,6400);
 assert.throws(()=>creatorRectangleGeometry(map(201)),/invalid_creator_map/);
});

test('punkt i teleport kroku questa sięgają x=6400 i y=3200',()=>{
 const quest=extra=>({id:'q',name:'Q',mapId:'droga',steps:[{mapId:'droga',dialog:'T',button:'Dalej',requirement:'none',count:1,rewards:[],...extra}]});
 for(const at of [p=>({point:p}),p=>({teleport:{...p,mapId:'droga',mode:'spawn'}})]){
  assert.doesNotThrow(()=>validateStudioDefinition('quest',quest(at({x:6400,y:3200}))));
  for(const p of [{x:6401,y:0},{x:0,y:3201}])assert.throws(()=>validateStudioDefinition('quest',quest(at(p))),/invalid_content_definition/);
 }
});
