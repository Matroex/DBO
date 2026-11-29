import test from 'node:test';
import assert from 'node:assert/strict';
import {createPublishedWorldCatalog} from '../src/battle/world-published-catalog.mjs';
import {reviewWorldGeometry} from '../src/battle/world-geometry-review.mjs';

const map=(id)=>({id,name:id,sizeX:10,sizeY:10,spawn:{x:50,y:50},portals:[],geometry:{width:320,height:320,blocked:[],complete:true}});
const snapshot=()=>({version:2,maps:[map('a'),map('b')]});
test('published geometry is locked until its exact publication is approved',async()=>{
 let row;const pool={query:async()=>({rows:row?[row]:[]})};
 const catalog=createPublishedWorldCatalog(pool,async()=>snapshot());
 assert.equal((await catalog.loadGeometry(null,'a')).complete,true);
 row={id:'publication-1',snapshot:snapshot(),approved_map_ids:null};
 assert.equal((await catalog.loadGeometry(null,'a')).complete,false);
 row={...row,approved_map_ids:['a']};
 assert.equal((await catalog.loadGeometry(null,'a')).complete,true);
 assert.equal((await catalog.loadGeometry(null,'b')).complete,false);
 row={id:'publication-2',snapshot:snapshot(),approved_map_ids:null};
 assert.equal((await catalog.loadGeometry(null,'a')).complete,false);
});
test('catalog returns defensive copies and unknown maps stay unavailable',async()=>{
 const catalog=createPublishedWorldCatalog({query:async()=>({rows:[]})},async()=>snapshot());
 const g=await catalog.loadGeometry(null,'a');g.blocked.push([0,0,100,100]);
 const a=await catalog.loadMap(null,'a');a.spawn.x=1;
 assert.deepEqual((await catalog.loadGeometry(null,'a')).blocked,[]);
 assert.equal((await catalog.loadMap(null,'a')).spawn.x,50);
 assert.equal(await catalog.loadGeometry(null,'missing'),null);
});
test('geometry review identifies a blocked spawn despite a complete flag',()=>{
 const world=snapshot();world.maps[0].geometry.blocked.push([40,40,60,60]);
 const result=reviewWorldGeometry(world);
 assert.equal(result.ok,false);
 assert.deepEqual(result.maps[0].issues,['blocked_or_missing_spawn']);
 assert.equal(result.maps[1].ok,true);
});
test('geometry review detects unsafe arrival on another map',()=>{
 const world=snapshot();world.maps[0].portals.push({portalId:'p',x:100,y:100,to:'b',destinationArrival:{x:150,y:150}});
 world.maps[1].geometry.blocked.push([140,140,160,160]);
 assert.deepEqual(reviewWorldGeometry(world).maps[0].issues,['blocked_or_missing_arrival:b']);
});

test('map and approved geometry are read together from the same publication',async()=>{
 let queries=0;
 const world=snapshot();
 const catalog=createPublishedWorldCatalog({query:async()=>{queries++;return {rows:[{id:'publication',snapshot:world,approved_map_ids:['a']}]};}},async()=>snapshot());
 const a=await catalog.loadMapWithGeometry(null,'a');assert.equal(queries,1);assert.equal(a.geometry.complete,true);
 a.geometry.blocked.push([0,0,30,30]);
 assert.equal((await catalog.loadMapWithGeometry(null,'a')).geometry.blocked.length,0);
 assert.equal((await catalog.loadMapWithGeometry(null,'b')).geometry.complete,false);
 assert.equal(await catalog.loadMapWithGeometry(null,'missing'),null);
});

test('geometry review accepts interaction near a blocked portal marker without relocating it',()=>{
 const world=snapshot();
 world.maps[0].portals.push({portalId:'p',x:100,y:100,to:'b',arrivalMode:'spawn'});
 world.maps[0].geometry.blocked.push([90,90,110,110]);
 assert.equal(reviewWorldGeometry(world).maps[0].ok,true);
 world.maps[0].geometry.blocked.push([40,40,160,160]);
 assert.ok(reviewWorldGeometry(world).maps[0].issues.includes('blocked_portal:p'));
});
test('linked portal only map does not need an invented spawn',()=>{
 const world=snapshot();
 delete world.maps[1].spawn;
 world.maps[0].portals.push({portalId:'a',x:100,y:100,to:'b',arrivalMode:'portal',targetPortalId:'b'});
 world.maps[1].portals.push({portalId:'b',x:100,y:100,to:'a',arrivalMode:'portal',targetPortalId:'a'});
 assert.equal(reviewWorldGeometry(world).ok,true);
 world.maps[0].portals[0]={portalId:'a',x:100,y:100,to:'b',arrivalMode:'spawn'};
 assert.ok(reviewWorldGeometry(world).maps[1].issues.includes('blocked_or_missing_spawn'));
});
