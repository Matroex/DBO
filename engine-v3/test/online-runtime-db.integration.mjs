import {PNG} from 'pngjs';
import {randomUUID} from 'node:crypto';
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
  const login='asset_'+randomUUID().replaceAll('-','').slice(0,20),password='test-only-password';
  const api=async(path,body,token,status=200)=>{const response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});assert.equal(response.status,status,path+' '+await response.clone().text());return response.json();};
  const account=await api('/api/v1/auth/register',{login,password,acceptTerms:true},null,201);
  const {token}=await api('/api/v1/auth/login',{login,password});
  const image=new PNG({width:2,height:2});image.data.fill(255);
  const payload={name:'Test asset',base64:PNG.sync.write(image).toString('base64')};
  await api('/api/v1/gm/assets',payload,token,403);
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'gm')",[account.id]);
  await api('/api/v1/gm/assets',payload,token,403);
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'admin')",[account.id]);
  const {asset}=await api('/api/v1/gm/assets',payload,token,201);
  const replay=await api('/api/v1/gm/assets',payload,token,201);assert.equal(replay.asset.path,asset.path);
  assert.ok((await api('/api/v1/gm/assets',undefined,token)).assets.some(a=>a.path===asset.path));
  const file=await fetch(base+'/engine-art/'+asset.path.slice(7));assert.equal(file.status,200);assert.equal(file.headers.get('content-type'),'image/png');
  assert.equal(PNG.sync.read(Buffer.from(await file.arrayBuffer())).width,2);
  await api('/api/v1/gm/assets',{name:'Bad',base64:'YWJj'},token,400);
 }finally{if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
});
