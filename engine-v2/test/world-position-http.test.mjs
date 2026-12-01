import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePositionCommand,worldPositionHandler} from '../src/battle/world-position-http.mjs';
const id='11111111-1111-4111-8111-111111111111',path='/api/v1/characters/'+id+'/world-position';
const req=(method,payload)=>({method,headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(payload));}});
test('movement command never accepts client map, speed, time or destination for portals',()=>{
 assert.deepEqual(parsePositionCommand('move',{x:1,y:2}),{x:1,y:2});
 assert.deepEqual(parsePositionCommand('move',{dx:-1,dy:1}),{dx:-1,dy:1});
 for(const direction of [{dx:0,dy:0},{dx:2,dy:0},{dx:0,dy:.5},{dx:1,dy:0,time:1000}])assert.throws(()=>parsePositionCommand('move',direction));
 assert.deepEqual(parsePositionCommand('portal',{portalId:'p1'}),{portalId:'p1'});
 for(const x of [{x:1,y:2,mapId:'a'},{x:1,y:2,speed:1000},{x:1,y:2,time:0},{x:Infinity,y:2}])assert.throws(()=>parsePositionCommand('move',x));
 assert.throws(()=>parsePositionCommand('portal',{portalId:'p1',x:1,y:2}));
});
test('position endpoints authenticate and pass only allowed fields',async()=>{
 const input={accountId:'owner',characterId:id};
 const handler=worldPositionHandler({authenticate:async()=>({id:'owner'})},{
 read:async x=>{assert.deepEqual(x,input);return null;},
 move:async x=>{assert.deepEqual(x,{...input,to:{x:1,y:2}});return {x:1,y:2};},
 portal:async x=>{assert.deepEqual(x,{...input,portalId:'p1'});throw Error('portal_access_denied');}
 });
 assert.equal((await handler({method:'GET',headers:{}},path)).status,401);
 assert.deepEqual((await handler(req('GET'),path)).body,{position:null});
 assert.equal((await handler(req('GET'),path+'/move')).status,405);
 assert.equal((await handler(req('POST',{x:1,y:2}),path+'/move')).status,200);
 assert.equal((await handler(req('POST',{portalId:'p1'}),path+'/portal')).status,403);
 assert.equal((await handler(req('POST',{x:1,y:2,time:0}),path+'/move')).status,400);
});
