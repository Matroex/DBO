import test from 'node:test';
import assert from 'node:assert/strict';
import {worldCamera,spriteDirection} from '../src/client/movement-input.mjs';
const map={id:'laguna',width:1600,height:1200};
test('camera follows player without leaving map bounds',()=>{
 assert.deepEqual(worldCamera(map,{mapId:'laguna',x:800,y:600},800,600),{scale:1,ox:-400,oy:-300,mapId:'laguna'});
 assert.equal(worldCamera(map,{mapId:'laguna',x:0,y:0},800,600).ox,0);
 assert.equal(worldCamera(map,{mapId:'laguna',x:1599,y:1199},800,600).ox,-800);
});
test('small map is centered and wrong-map position is ignored',()=>{
 const small={id:'a',width:100,height:100};
 assert.deepEqual(worldCamera(small,{mapId:'b',x:0,y:0},800,600),{scale:1,ox:350,oy:250,mapId:'a'});
 assert.deepEqual(worldCamera({...small,id:'stadium'},null,800,600),{scale:6,ox:100,oy:0,mapId:'stadium'});
 assert.deepEqual(worldCamera({...small,terrain:{}},null,800,600),{scale:6,ox:100,oy:0,mapId:'a'});
 assert.equal(worldCamera(small,null,800,600,2).scale,2);
 assert.equal(worldCamera(null,null,800,600),null);
});
test('sprite uses the original four direction rows',()=>{
 const p={mapId:'a',x:10,y:10};
 for(const [x,y,row] of [[20,10,3],[0,10,2],[10,20,0],[10,0,1]])assert.equal(spriteDirection(p,{mapId:'a',x,y}),row);
 assert.equal(spriteDirection(p,p,3),3);
 assert.equal(spriteDirection(p,{mapId:'b',x:0,y:0},2),2);
});
