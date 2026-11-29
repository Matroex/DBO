import test from 'node:test';
import assert from 'node:assert/strict';
import {worldMapHandler} from '../src/battle/world-map-http.mjs';
const path='/api/v1/characters/11111111-1111-4111-8111-111111111111/world-map',req={method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}};
test('map metadata is ownership-scoped and excludes draft geometry',async()=>{
 let own=true,released=0;const c={query:async sql=>({rows:sql.startsWith('SELECT l.map_id')?(own?[{map_id:'laguna'}]:[]):sql.startsWith('SELECT d.definition_id')?[{id:'laguna:mob:0',name:'Dummy',mode:'mob'}]:[]}),release(){released++;}};
 const handler=worldMapHandler({authenticate:async()=>({id:'account'})},{connect:async()=>c},async()=>({id:'laguna',name:'Laguna',sizeX:48,sizeY:32,geometry:{complete:false,blocked:[]},portals:[],mobs:{x:10,y:10}}));
 assert.equal((await handler({method:'GET',headers:{}},path)).status,401);
 const response=await handler(req,path);assert.equal(response.status,200);assert.equal(response.body.map.geometryApproved,false);assert.equal(response.body.map.geometry,undefined);assert.equal(response.body.map.encounters.length,1);
 own=false;assert.equal((await handler(req,path)).status,404);assert.equal(released,2);
});

test('map metadata provides effective movement speed only for owned characters',async()=>{
 const c={query:async sql=>({rows:sql.startsWith('SELECT l.map_id')?[{map_id:'laguna'}]:[]}),release(){}};
 const movement={loadMovementRules:async()=>({basePixelsPerSecond:200}),loadMoveSpeedPct:async(db,id)=>{assert.equal(id,'11111111-1111-4111-8111-111111111111');return 25;},maxElapsedMs:100};
 const handler=worldMapHandler({authenticate:async()=>({id:'account'})},{connect:async()=>c},async()=>({id:'laguna',sizeX:48,sizeY:32,geometry:{complete:true}}),movement);
 assert.deepEqual((await handler(req,path)).body.map.movementPolicy,{pixelsPerSecond:250,maxElapsedMs:100});
});
