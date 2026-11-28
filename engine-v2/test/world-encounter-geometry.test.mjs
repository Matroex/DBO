import test from 'node:test';
import assert from 'node:assert/strict';
import {isNearWorldEncounter} from '../src/battle/world-encounter-geometry.mjs';
test('legacy circular encounter radii are strict and map scoped',()=>{
 for(const [id,mode,key,radius] of [['forest','mob','mobs',110],['highTowerForest','mob','mobs',115],['forest','boss','boss',70],['forest','dungeon','dungeon',55]]){
  const map={id,[key]:{x:200,y:300}};
  assert.equal(isNearWorldEncounter(map,{mapId:id,x:200+radius-0.01,y:300},mode),true);
  assert.equal(isNearWorldEncounter(map,{mapId:id,x:200+radius,y:300},mode),false);
  assert.equal(isNearWorldEncounter(map,{mapId:'other',x:200,y:300},mode),false);
 }
});
test('custom interaction rectangle takes priority, including its boundary',()=>{
 const map={id:'mountain',mobs:{x:200,y:300,interactionBounds:{left:-10,right:20,top:-30,bottom:5}}};
 assert.equal(isNearWorldEncounter(map,{mapId:map.id,x:190,y:270},'mob'),true);
 assert.equal(isNearWorldEncounter(map,{mapId:map.id,x:221,y:300},'mob'),false);
 map.mobs.interactionBounds.right=NaN;
 assert.equal(isNearWorldEncounter(map,{mapId:map.id,x:200,y:300},'mob'),false);
});
test('mountain special tent bounds and missing markers fail closed',()=>{
 const map={id:'mountain',mobs:{x:544,y:128}};
 assert.equal(isNearWorldEncounter(map,{mapId:map.id,x:544,y:80},'mob'),true);
 assert.equal(isNearWorldEncounter(map,{mapId:map.id,x:544,y:128},'mob'),false);
 assert.equal(isNearWorldEncounter(map,{mapId:map.id,x:544,y:80},'boss'),false);
 assert.equal(isNearWorldEncounter(map,{mapId:map.id,x:NaN,y:80},'mob'),false);
});
