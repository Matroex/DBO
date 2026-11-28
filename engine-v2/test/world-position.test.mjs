import test from 'node:test';
import assert from 'node:assert/strict';
import {moveVerifiedWorldPosition} from '../src/battle/world-position.mjs';
function fixture({owned=true,busy=false,complete=true,position=true}={}){
 const calls=[];
 const c={release(){calls.push('release');},async query(sql,args){
 calls.push(sql);
 if(sql.startsWith('SELECT id FROM characters'))return {rowCount:owned?1:0};
 if(sql.startsWith('SELECT EXISTS'))return {rows:[{busy}]};
 if(sql.startsWith('SELECT map_id'))return {rows:position?[{map_id:'forest',position_x:10,position_y:10,position_at:new Date(1000)}]:[]};
 if(sql.startsWith('SELECT clock_timestamp'))return {rows:[{now:new Date(2000)}]};
 if(sql.startsWith('UPDATE'))assert.deepEqual(args,['hero',20,10,new Date(2000)]);
 return {};
 }};
 const pool={connect:async()=>c};
 const adapters={loadGeometry:async()=>({width:500,height:500,blocked:[[40,0,50,100]],complete}),loadMoveSpeedPct:async()=>0,maxElapsedMs:100};
 return {calls,move:(to={x:20,y:10})=>moveVerifiedWorldPosition(pool,{accountId:'owner',characterId:'hero',to},adapters)};
}
test('valid movement commits and clears stale encounter zone',async()=>{
 const f=fixture();assert.equal((await f.move()).x,20);
 assert.ok(f.calls.some(x=>x.includes('encounter_zone=NULL')));
 assert.deepEqual(f.calls.slice(-2),['COMMIT','release']);
});
test('ownership, activity, position and complete geometry are mandatory',async()=>{
 for(const [options,error] of [[{owned:false},/not_found/],[{busy:true},/world_movement_busy/],[{position:false},/world_position_missing/],[{complete:false},/world_geometry_incomplete/]]){
 const f=fixture(options);await assert.rejects(f.move(),error);
 assert.ok(!f.calls.some(x=>x.startsWith('UPDATE')));
 assert.deepEqual(f.calls.slice(-2),['ROLLBACK','release']);
 }
});
test('idle time cannot be banked beyond the server window',async()=>{
 const f=fixture();await assert.rejects(f.move({x:30,y:10}),/world_step_too_far/);
 assert.ok(!f.calls.some(x=>x.startsWith('UPDATE')));
});
