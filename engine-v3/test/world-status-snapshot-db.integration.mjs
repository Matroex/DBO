import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {WorldEditorRepository} from '../src/battle/world-editor-repository.mjs';
import {WorldEditorPublication} from '../src/battle/world-editor-publication.mjs';
import {worldEditorHandler} from '../src/battle/world-editor-http.mjs';

// Liczy wiersze ze snapshotem świata, które faktycznie przyszły z bazy.
function countingPool(pool){
 const reads={snapshots:0};
 const counted=result=>{reads.snapshots+=result.rows?.filter(row=>row.snapshot).length??0;return result;};
 return {reads,
  query:async(...args)=>counted(await pool.query(...args)),
  connect:async()=>{const c=await pool.connect();return {query:async(...args)=>counted(await c.query(...args)),release:()=>c.release()};}};
}
const token='a'.repeat(43);
const request=(body)=>Object.assign(Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]),
 {method:body===undefined?'GET':'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'}});

test('[L51] publication status names the candidate and the live world without reading either snapshot',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const admin=await new AuthService(pool).register('status_admin','test-password');
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'admin')",[admin.id]);
  const runtime=await createWorldRuntime(pool),editor=new WorldEditorRepository(pool),publication=new WorldEditorPublication(pool);
  const counting=countingPool(pool);
  const handler=worldEditorHandler({authenticate:async()=>({id:admin.id,roles:['admin']})},editor,{initialSnapshot:runtime.initialSnapshot,publication:new WorldEditorPublication(counting)});
  const status=async()=>(await handler(request(),'/api/v1/gm/world-editor/published')).body;

  assert.deepEqual(await status(),{publicationId:null,revisionId:null,activePublicationId:null,activeRevisionId:null});
  const {draft,candidate}=await publication.prepareInitial({snapshot:await runtime.initialSnapshot(),login:'status_admin'});
  assert.deepEqual(await status(),{publicationId:candidate.id,revisionId:draft.id,activePublicationId:null,activeRevisionId:null});
  await publication.approveGeometry({publicationId:candidate.id,actorAccountId:admin.id});
  const live={publicationId:candidate.id,revisionId:draft.id,activePublicationId:candidate.id,activeRevisionId:draft.id};
  assert.deepEqual(await status(),live);

  const next=await editor.save({snapshot:draft.snapshot,expectedRevisionId:draft.id,actorAccountId:admin.id});
  const pending=await publication.publish({revisionId:next.id,expectedPublicationId:candidate.id,actorAccountId:admin.id});
  assert.deepEqual(await status(),{...live,publicationId:pending.id,revisionId:next.id});
  assert.equal(counting.reads.snapshots,0);
 }finally{await pool.end();}
});
