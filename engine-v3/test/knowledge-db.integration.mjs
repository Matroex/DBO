import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';

test('published knowledge is isolated from drafts and uses authenticated runtime',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const server=makeServer({pool}).listen(0,'127.0.0.1');
 let draftId;
 try{
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const login='knowledge_'+randomBytes(6).toString('hex'),password='test-password';
  const post=(path,body,token)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  assert.equal((await post('/api/v1/auth/register',{login,password,acceptTerms:true})).status,201);
  const session=await post('/api/v1/auth/login',{login,password});assert.equal(session.status,200);
  const {token}=await session.json();
  const get=path=>fetch(base+path,{headers:{Authorization:'Bearer '+token}});
  const runtime=await (await get('/api/v1/runtime')).json();
  assert.equal(runtime.databaseReady,true);assert.equal(runtime.modules.knowledge,'enabled');assert.equal(runtime.modules.worldMap,'disabled');
  const {rows:[published]}=await pool.query("SELECT id,schema_version FROM content_revisions WHERE status='published'");
  const {rows:[draft]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) VALUES($1,$2) RETURNING id',[published.schema_version,published.id]);draftId=draft.id;
  await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'item','knowledge-private-test',$2)",[draftId,JSON.stringify({name:'Knowledge Private Fixture',slot:'bron',qualityIds:['common'],stackable:false})]);
  const hidden=await get('/api/v1/knowledge?kind=item&q=Knowledge%20Private%20Fixture');assert.equal(hidden.status,200);assert.deepEqual((await hidden.json()).entries,[]);
  const races=await get('/api/v1/knowledge?kind=race');assert.equal(races.status,200);
  const entries=(await races.json()).entries;assert.ok(entries.some(x=>x.id==='saiyan'&&x.creationEnabled));assert.ok(entries.some(x=>x.id==='majin'&&!x.creationEnabled));
  assert.equal((await post('/api/v1/auth/logout',{},token)).status,200);
  assert.equal((await get('/api/v1/knowledge')).status,401);
 }finally{
  try{if(draftId){await pool.query('DELETE FROM content_definitions WHERE revision_id=$1',[draftId]);await pool.query('DELETE FROM content_revisions WHERE id=$1',[draftId]);}}
  finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
 }
});
