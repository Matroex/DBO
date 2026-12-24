import test from 'node:test';
import assert from 'node:assert/strict';
import {moveVerifiedWorldPosition,readVerifiedWorldPosition} from '../src/battle/world-position.mjs';
function fixture({owned=true,busy=false,spiritDue=false,complete=true,position=true,basePixelsPerSecond=145,publicationBusy=false}={}){
 const calls=[];
 const c={release(){calls.push('release');},async query(sql,args){
 calls.push(sql);
 if(sql.startsWith('LOCK TABLE')&&publicationBusy)throw Object.assign(Error('lock unavailable'),{code:'55P03'});
 if(sql.startsWith('SELECT id,revision_id,parameters'))return {rows:[]};
 if(sql.startsWith('SELECT id FROM characters'))return {rowCount:owned?1:0};
 if(sql.startsWith('SELECT\n EXISTS'))return {rows:[{spirit_due:spiritDue&&!calls.some(x=>x.startsWith('SELECT id,revision_id,parameters')),busy,in_travel:false}]};
 if(sql.startsWith('SELECT map_id'))return {rows:position?[{map_id:'forest',position_x:10,position_y:10,position_at:new Date(1000),now:new Date(2000)}]:[]};
 if(sql.startsWith('UPDATE'))assert.deepEqual(args,['hero',20,10,new Date(2000)]);
 return {};
 }};
 const pool={connect:async()=>c};
 const adapters={loadGeometry:async()=>({width:500,height:500,blocked:[[40,0,50,100]],complete}),loadMoveSpeedPct:async()=>0,loadMovementRules:async()=>({basePixelsPerSecond}),maxElapsedMs:100};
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

test('position recovery is read only, ownership scoped and never invents a spawn',async()=>{
 const position_at=new Date(1000);
 const pool={query:async(sql,args)=>{assert.ok(sql.startsWith('SELECT'));assert.deepEqual(args,['hero','owner']);return {rows:[{map_id:'forest',position_x:25,position_y:35,position_at}]};}};
 const input={accountId:'owner',characterId:'hero'};
 assert.deepEqual(await readVerifiedWorldPosition(pool,input),{mapId:'forest',x:25,y:35,positionAt:position_at});
 assert.equal(await readVerifiedWorldPosition({query:async()=>({rows:[{position_x:null}]})},input),null);
 await assert.rejects(readVerifiedWorldPosition({query:async()=>({rows:[]})},input),/not_found/);
});

test('published speed rule changes server movement allowance without bypassing time limit',async()=>{
 const slow=fixture({basePixelsPerSecond:50});
 await assert.rejects(slow.move(),/world_step_too_far/);
 const fast=fixture({basePixelsPerSecond:200});
 assert.equal((await fast.move()).x,20);
 await assert.rejects(fast.move({x:31,y:10}),/world_step_too_far/);
});

test('expired spirit settlement is checked after ownership and before movement activity gate',async()=>{
 const f=fixture({spiritDue:true});await f.move();
 const own=f.calls.findIndex(s=>s.startsWith('SELECT id FROM characters'));
 const settle=f.calls.findIndex(s=>s.startsWith('SELECT id,revision_id,parameters'));
 // Po rozliczeniu bramka jest czytana jeszcze raz.
 assert.ok(own>=0&&settle>own&&f.calls.findLastIndex(s=>s.startsWith('SELECT\n EXISTS'))>settle);
});

test('movement cannot read stale geometry during publication',async()=>{
 const f=fixture({publicationBusy:true});
 await assert.rejects(f.move(),/world_publication_busy/);
 assert.ok(!f.calls.some(s=>s.startsWith('SELECT map_id')||s.startsWith('UPDATE')));
 assert.deepEqual(f.calls.slice(-2),['ROLLBACK','release']);
 const ok=fixture();await ok.move();
 assert.ok(ok.calls.findIndex(s=>s.startsWith('LOCK TABLE'))<ok.calls.findIndex(s=>s.startsWith('SELECT map_id')));
});
