import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {worldEditorHandler} from '../src/battle/world-editor-http.mjs';
const root='/api/v1/gm/world-editor',token='a'.repeat(43);
function req(method='GET',payload,authorized=true){
 const r=Readable.from(payload===undefined?[]:[Buffer.from(JSON.stringify(payload))]);
 r.method=method;r.headers={'content-type':'application/json',...(authorized?{authorization:'Bearer '+token}:{})};return r;
}
test('editor requires an administrator and derives actor from session',async()=>{
 let roles=['player'],calls=0;
 const repo={current:async()=>null,save:async x=>{calls++;assert.equal(x.actorAccountId,'gm-account');return {id:'new',snapshot:x.snapshot};}};
 const handler=worldEditorHandler({authenticate:async()=>({id:'gm-account',roles})},repo,{initialSnapshot:async()=>({version:2,maps:[]})});
 assert.equal((await handler(req('GET',undefined,false),root)).status,401);
 assert.equal((await handler(req(),root)).status,403);
 roles=['gm'];
 assert.equal((await handler(req(),root)).status,403,'GM role alone cannot use the creator');
 roles=['admin'];
 assert.equal((await handler(req(),root)).body.revisionId,null);
 const snapshot={version:2,maps:[]};
 assert.equal((await handler(req('POST',{expectedRevisionId:null,snapshot,actorAccountId:'forged'}),root+'/save')).status,400);
 assert.equal((await handler(req('POST',{expectedRevisionId:null,snapshot}),root+'/save')).status,200);
 assert.equal(calls,1);
});
test('editor maps revision conflicts without silently overwriting changes',async()=>{
 const handler=worldEditorHandler({authenticate:async()=>({id:'admin',roles:['admin']})},{save:async()=>{throw Error('editor_revision_conflict');}},{});
 assert.equal((await handler(req('POST',{expectedRevisionId:null,snapshot:{}}),root+'/save')).status,409);
});

test('draft review requires an administrator and exact revision identity',async()=>{
 const id='12345678-1234-1234-1234-123456789abc';let roles=['player'],calls=0;
 const h=worldEditorHandler({authenticate:async()=>({id:'gm',roles})},{},{publication:{reviewDraft:async revisionId=>{calls++;assert.equal(revisionId,id);return {revisionId,maps:[],issues:[]};}}});
 assert.equal((await h(req('POST',{revisionId:id}),root+'/draft-review')).status,403);
 roles=['gm'];assert.equal((await h(req('POST',{revisionId:id}),root+'/draft-review')).status,403);
 roles=['admin'];assert.equal((await h(req('POST',{revisionId:id,extra:true}),root+'/draft-review')).status,400);
 assert.equal((await h(req('POST',{revisionId:id}),root+'/draft-review')).status,200);assert.equal(calls,1);
});

test('published status distinguishes candidate from live world and activation conflicts are retryable',async()=>{
 const id='12345678-1234-1234-1234-123456789abc';
 const h=worldEditorHandler({authenticate:async()=>({id:'admin',roles:['admin']})},{},{publication:{current:async()=>({id,revision_id:'draft'}),active:async()=>({id:'prior',revision_id:'active'}),approveGeometry:async()=>{throw Error('editor_runtime_busy');}}});
 assert.deepEqual((await h(req(),root+'/published')).body,{publicationId:id,revisionId:'draft',activePublicationId:'prior',activeRevisionId:'active'});
 assert.equal((await h(req('POST',{publicationId:id}),root+'/geometry-approve')).status,409);
});
