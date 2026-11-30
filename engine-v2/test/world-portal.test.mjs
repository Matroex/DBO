import test from 'node:test';
import assert from 'node:assert/strict';
import {useVerifiedWorldPortal} from '../src/battle/world-portal.mjs';
function fixture(overrides={},options={}){
 const calls=[];
 const c={release(){calls.push('release');},async query(sql,args){
 calls.push(sql);
 if(sql.startsWith('LOCK TABLE')&&options.publicationBusy)throw Object.assign(Error('lock unavailable'),{code:'55P03'});
 if(sql.startsWith('SELECT id,revision_id,parameters'))return {rows:[]};
 if(sql.startsWith('SELECT id'))return {rowCount:options.denied?0:1};
 if(sql.startsWith('SELECT EXISTS'))return {rows:[{busy:!!options.busy}]};
 if(sql.startsWith('SELECT map_id'))return {rows:[{map_id:'forest',position_x:10,position_y:10}]};
 if(sql.startsWith('SELECT clock_timestamp'))return {rows:[{now:new Date(1000)}]};
 if(sql.startsWith('UPDATE'))assert.deepEqual(args,['hero','town',20,30,new Date(1000)]);
 return {};
 }};
 const resolvePortal=async(_c,args)=>{
 assert.deepEqual(args,{characterId:'hero',mapId:'forest',portalId:'p1'});
 return {id:'p1',authorized:true,sourceMapId:'forest',destinationMapId:'town',x:10,y:10,arrival:{x:20,y:30},geometry:{complete:true,width:100,height:100,blocked:[]},...overrides};
 };
 return {calls,run:()=>useVerifiedWorldPortal({connect:async()=>c},{accountId:'owner',characterId:'hero',portalId:'p1'},{resolvePortal})};
}
test('authorized nearby portal uses only server arrival and clears encounter zone',async()=>{
 const f=fixture();assert.equal((await f.run()).mapId,'town');
 assert.ok(f.calls.some(s=>s.includes('encounter_zone=NULL')));
 assert.deepEqual(f.calls.slice(-2),['COMMIT','release']);
});
test('portal failures never write position',async()=>{
 for(const [p,o,error] of [[{}, {denied:true},/not_found/],[{}, {busy:true},/world_movement_busy/],[{authorized:false},{},/portal_access_denied/],[{sourceMapId:'town'},{},/portal_access_denied/],[{x:68},{},/portal_out_of_range/],[{geometry:{complete:false}},{},/world_geometry_incomplete/],[{arrival:{x:100,y:30}},{},/invalid_world_position/],[{geometry:{complete:true,width:100,height:100,blocked:[[19,29,21,31]]}},{},/world_path_blocked/]]){
 const f=fixture(p,o);await assert.rejects(f.run(),error);assert.ok(!f.calls.some(s=>s.startsWith('UPDATE')));assert.deepEqual(f.calls.slice(-2),['ROLLBACK','release']);
 }
});

test('expired spirit settlement is checked after ownership and before movement activity gate',async()=>{
 const f=fixture();await f.run();
 const own=f.calls.findIndex(s=>s.startsWith('SELECT id FROM characters'));
 const settle=f.calls.findIndex(s=>s.startsWith('SELECT id,revision_id,parameters'));
 const busy=f.calls.findIndex(s=>s.startsWith('SELECT EXISTS'));
 assert.ok(own>=0&&settle>own&&busy>settle);
});

test('portal rejects concurrent publication before resolving a destination',async()=>{
 const f=fixture({}, {publicationBusy:true});await assert.rejects(f.run(),/world_publication_busy/);
 assert.ok(!f.calls.some(s=>s.startsWith('SELECT map_id')||s.startsWith('UPDATE')));
 assert.deepEqual(f.calls.slice(-2),['ROLLBACK','release']);
 const ok=fixture();await ok.run();assert.ok(ok.calls.findIndex(s=>s.startsWith('LOCK TABLE'))<ok.calls.findIndex(s=>s.startsWith('SELECT map_id')));
});
