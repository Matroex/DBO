import test from 'node:test';import assert from 'node:assert/strict';import pg from 'pg';
import {once} from 'node:events';
import {makeServer} from '../src/server.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {onlineWorldReady} from '../src/online-runtime.mjs';
test('online mode exposes normal player routes but not lab, editors retain authorization',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});let server;
 try{
  const runtime=await createWorldRuntime(pool,{pack:{version:1,maps:[]}});
  server=makeServer({pool,online:true,adminEditors:true,worldRuntimeAdapters:runtime.adapters,worldEditorInitial:runtime.initialSnapshot}).listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const request=async path=>fetch(base+path);
  const manifest=await (await request('/api/v1/runtime')).json();assert.equal(manifest.mode,'online');
  const ready=await onlineWorldReady(pool);assert.equal((await request('/api/v1/ready')).status,ready?200:503);
  assert.equal((await request('/play')).status,200);assert.equal((await request('/world-lab')).status,404);assert.equal((await request('/world-live-lab')).status,404);
  assert.equal((await request('/content-studio')).status,200);assert.equal((await request('/api/v1/gm/content-studio')).status,401);assert.equal((await request('/api/v1/gm/world-editor')).status,401);
 }finally{if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
});
