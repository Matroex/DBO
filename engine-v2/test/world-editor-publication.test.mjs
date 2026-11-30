import test from 'node:test';
import assert from 'node:assert/strict';
import {WorldEditorPublication} from '../src/battle/world-editor-publication.mjs';
const starter={id:'laguna',name:'Laguna',sizeX:48,sizeY:32,spawn:{x:720,y:550.4},portals:[],geometry:{width:1536,height:1024,blocked:[]}};
function fixture(draft='r1',head=null,locations=[],maps=[starter]){
 const queries=[];let released=false;
 const client={async query(sql,args){queries.push(sql);if(sql.startsWith('SELECT revision_id'))return {rows:draft?[{revision_id:draft}]:[]};if(sql.startsWith('SELECT publication_id'))return {rows:head?[{publication_id:head}]:[]};if(sql.startsWith('SELECT snapshot'))return {rows:[{snapshot:{version:2,maps}}]};if(sql.startsWith('SELECT map_id'))return {rows:locations};if(sql.startsWith('INSERT INTO world_editor_publications'))return {rows:[{id:args[0],revision_id:args[1],previous_id:args[2],actor_account_id:args[3]}]};return {rows:[]};},release(){released=true;}};
 return {service:new WorldEditorPublication({connect:async()=>client}),queries,released:()=>released};
}
test('publishing saves immutable revision and independent head in one transaction',async()=>{
 const f=fixture(),row=await f.service.publish({revisionId:'r1',actorAccountId:'gm'});
 assert.equal(row.revision_id,'r1');assert.equal(row.previous_id,null);
 assert.ok(f.queries.some(q=>q.startsWith('INSERT INTO world_editor_publication_head')));
 assert.equal(f.queries.at(-1),'COMMIT');assert.equal(f.released(),true);
});
test('stale draft or publication cannot overwrite reviewed version',async()=>{
 for(const [draft,head,error] of [['r2',null,'editor_revision_conflict'],['r1','p2','editor_publication_conflict']]){
  const f=fixture(draft,head);
  await assert.rejects(f.service.publish({revisionId:'r1',actorAccountId:'gm'}),{message:error});
  assert.equal(f.queries.at(-1),'ROLLBACK');assert.ok(!f.queries.some(q=>q.startsWith('INSERT')));
  assert.equal(f.released(),true);
 }
});

test('publication refuses to remove a map occupied by a character',async()=>{
 const f=fixture('r1',null,[{map_id:'existing',position_x:10,position_y:10}]);
 await assert.rejects(f.service.publish({revisionId:'r1',actorAccountId:'gm'}),{message:'editor_occupied_map_conflict'});
 assert.ok(f.queries.some(q=>q.includes('SHARE MODE NOWAIT')));assert.equal(f.queries.at(-1),'ROLLBACK');assert.equal(f.released(),true);
});

test('publication cannot remove the starter map even with no existing characters',async()=>{
 const f=fixture('r1',null,[],[]);
 await assert.rejects(f.service.publish({revisionId:'r1',actorAccountId:'gm'}),{message:'editor_required_world_conflict'});
 assert.equal(f.queries.at(-1),'ROLLBACK');assert.ok(!f.queries.some(q=>q.startsWith('INSERT')));
});

function approvalFixture({locations=[],maps=[starter],active=null,existing=null,busy=false}={}){
 const queries=[],client={async query(sql,args){
  queries.push(sql);
  if(sql.includes('h.singleton=true AND p.id=$1'))return {rows:[{id:'p2',snapshot:{version:2,maps}}]};
  if(sql.startsWith('SELECT approved_map_ids'))return {rows:existing?[{approved_map_ids:existing}]:[]};
  if(sql.startsWith('LOCK TABLE')&&busy)throw Object.assign(Error('busy'),{code:'55P03'});
  if(sql.startsWith('WITH RECURSIVE'))return {rows:active?[active]:[]};
  if(sql.startsWith('SELECT map_id'))return {rows:locations};
  return {rows:[]};
 },release(){}};
 return {service:new WorldEditorPublication({connect:async()=>client}),queries};
}
test('activation rechecks moved characters, preserves approved maps and rejects busy runtime',async()=>{
 const blocked={...starter,geometry:{...starter.geometry,blocked:[[800,800,900,900]]}};
 for(const [options,message] of [
  [{maps:[blocked],locations:[{map_id:'laguna',position_x:850,position_y:850}]},'editor_occupied_map_conflict'],
  [{active:{id:'p1',approved_map_ids:['old-map']}},'editor_required_world_conflict'],
  [{busy:true},'editor_runtime_busy']
 ]){
  const f=approvalFixture(options);
  await assert.rejects(f.service.approveGeometry({publicationId:'p2',actorAccountId:'admin'}),{message});
  assert.equal(f.queries.at(-1),'ROLLBACK');assert.ok(!f.queries.some(q=>q.startsWith('INSERT INTO world_geometry_approvals')));
 }
 const f=approvalFixture(),result=await f.service.approveGeometry({publicationId:'p2',actorAccountId:'admin'});
 assert.deepEqual(result.approvedMapIds,['laguna']);
 assert.ok(f.queries.findIndex(q=>q.startsWith('LOCK TABLE'))<f.queries.findIndex(q=>q.startsWith('SELECT map_id')));
 assert.equal(f.queries.at(-1),'COMMIT');
 const retry=approvalFixture({existing:['laguna'],busy:true});assert.equal((await retry.service.approveGeometry({publicationId:'p2',actorAccountId:'admin'})).replayed,true);
});
