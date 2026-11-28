import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldUiAdapter} from '../src/client/world-ui-adapter.mjs';
import {createWorldSession} from '../src/client/world-session.mjs';
test('UI bridge renders server state and gates controls throughout battle lifecycle',async()=>{
 let battle=null,position={mapId:'forest',x:10,y:20};
 const api={position:async()=>({position}),status:async()=>({battle}),
 move:async(_id,x,y)=>({position:position={...position,x,y}}),
 start:async()=>({battle:battle={id:'b',status:'running'}}),
 stop:async()=>({battle:battle={id:'b',status:'finished',pendingLoot:[{quantity:1}]}}),
 claim:async()=>{battle={...battle,lootClaimed:true,pendingLoot:[]};return {items:[]};}};
 const views=[],ui=createWorldUiAdapter(createWorldSession(api,'hero'),{render:v=>views.push(v)});
 assert.equal(await ui.move(1,2),false);
 assert.equal(await ui.recover(),true);
 assert.equal(await ui.move(12,20),true);
 assert.equal(ui.view().state.position.x,12);
 assert.equal(await ui.start('forest:mob:0'),true);
 assert.equal(await ui.move(14,20),false);
 assert.equal(await ui.stop(),true);
 assert.equal(ui.view().canClaim,true);
 assert.equal(await ui.start('forest:mob:0'),false);
 assert.equal(await ui.claim([]),true);
 assert.equal(ui.view().canStart,true);
 assert.ok(views.some(v=>v.busy));
 ui.dispose();assert.equal(await ui.recover(),false);
});
test('UI bridge prevents overlapping requests and requires recovery after errors',async()=>{
 let release;
 const api={position:async()=>({position:{x:0,y:0}}),status:async()=>({battle:null}),move:()=>new Promise((_,reject)=>{release=()=>reject(Error('network'));})};
 const errors=[],ui=createWorldUiAdapter(createWorldSession(api,'hero'),{render:()=>{},onError:e=>errors.push(e.message)});
 await ui.recover();const moving=ui.move(1,1);
 assert.equal(await ui.move(2,2),false);
 await Promise.resolve();release();
 assert.equal(await moving,false);
 assert.deepEqual(errors,['network']);assert.equal(ui.view().recovering,true);
 assert.equal(await ui.move(1,1),false);assert.equal(await ui.recover(),true);
});
