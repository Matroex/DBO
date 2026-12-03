import test from 'node:test';
import assert from 'node:assert/strict';
import {createPortalResolver,linkedPortalArrival} from '../src/battle/world-portal-catalog.mjs';
const geometry={complete:true,width:320,height:320,blocked:[]};
const maps=[{id:'a',portals:[{portalId:'p1',x:30,y:30,to:'b',arrivalMode:'portal',targetPortalId:'p2',destinationArrival:{x:1,y:1}}]},{id:'b',spawn:{x:10,y:10},portals:[{portalId:'p2',x:100,y:100,to:'a'}]}];
const resolve=(overrides={})=>createPortalResolver({loadMaps:async()=>maps,loadGeometry:async()=>geometry,authorize:async()=>true,...overrides})(null,{characterId:'hero',mapId:'a',portalId:'p1'});
test('linked arrival uses target coordinates rather than cached spawn',async()=>{
 assert.deepEqual((await resolve()).arrival,{x:100,y:132});
 assert.deepEqual(linkedPortalArrival({x:100,y:100},{...geometry,blocked:[[99,131,101,133]]}),{x:132,y:100});
 assert.equal(linkedPortalArrival({x:100,y:100},{...geometry,blocked:[[0,0,319,319]]}),null);
});
test('catalog denies missing links, ambiguous maps, incomplete geometry and quest denial',async()=>{
 assert.equal(await resolve({authorize:async()=>false}),null);
 assert.equal(await resolve({loadGeometry:async()=>({...geometry,complete:false})}),null);
 assert.equal(await resolve({loadMaps:async()=>[maps[0],maps[1],maps[1]]}),null);
 assert.equal(await resolve({loadMaps:async()=>[maps[0],{...maps[1],portals:[]}]}),null);
});

test('spawn and explicit arrivals must be walkable and within bounds',async()=>{
 for(const arrivalMode of ['spawn','explicit']){
  const loadMaps=async()=>[{...maps[0],portals:[{...maps[0].portals[0],arrivalMode,destinationArrival:{x:10,y:10}}]},maps[1]];
  assert.deepEqual((await resolve({loadMaps})).arrival,{x:10,y:10});
  assert.equal(await resolve({loadMaps,loadGeometry:async()=>({...geometry,blocked:[[0,0,20,20]]})}),null);
  assert.equal(await resolve({loadMaps,loadGeometry:async()=>({...geometry,width:5})}),null);
 }
});
