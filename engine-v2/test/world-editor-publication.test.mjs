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
