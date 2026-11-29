import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {makeServer} from '../src/server.mjs';
async function withServer(options,run){
 const server=makeServer(options).listen(0,'127.0.0.1');
 try{await once(server,'listening');await run('http://127.0.0.1:'+server.address().port);}
 finally{await new Promise(resolve=>server.close(resolve));}
}
test('world lab assets are unavailable by default',async()=>{
 await withServer({},async base=>{
  for(const path of ['/world-lab','/world-lab.mjs','/world-lab/session.mjs','/world-lab/adapter.mjs']){
   const r=await fetch(base+path);assert.equal(r.status,404);await r.text();
  }
 });
});
test('explicit lab opt-in serves only allowlisted local assets with security headers',async()=>{
 await withServer({worldLab:true},async base=>{
  for(const [path,type,marker] of [
   ['/world-lab','text/html','Laboratorium świata'],
   ['/world-lab.mjs','text/javascript','createWorldSession'],
   ['/world-lab/session.mjs','text/javascript','createWorldSession'],
   ['/world-lab/adapter.mjs','text/javascript','createWorldUiAdapter']
  ]){
   const r=await fetch(base+path);assert.equal(r.status,200);
   assert.ok(r.headers.get('content-type').startsWith(type));
   assert.equal(r.headers.get('cache-control'),'no-store');
   assert.equal(r.headers.get('x-content-type-options'),'nosniff');
   assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
   assert.ok((await r.text()).includes(marker));
  }
  const denied=await fetch(base+'/world-lab/private.mjs');assert.equal(denied.status,404);await denied.text();
 });
});

test('world position requires trusted adapters; owned battle status is always authenticated',async()=>{
 const id='11111111-1111-4111-8111-111111111111';
 const paths=['/api/v1/characters/'+id+'/world-position','/api/v1/characters/'+id+'/world-battle'];
 const pool={query:async()=>{throw Error('unexpected database query');}};
 const worldTestAdapters={movement:{},portals:{}};
 for(const options of [{pool},{pool,worldLab:true},{pool,worldTestAdapters}]){
  await withServer(options,async base=>{
   for(const path of paths){const r=await fetch(base+path);assert.equal(r.status,path.endsWith('/world-battle')?401:404);await r.text();}
  });
 }
 await withServer({pool,worldLab:true,worldTestAdapters},async base=>{
  for(const path of paths){const r=await fetch(base+path);assert.equal(r.status,401);await r.text();}
 });
});

test('live browser assets require database test configuration',async()=>{
 const pool={query:async()=>{throw Error('unexpected database query');}};
 const worldTestAdapters={movement:{},portals:{}};
 const paths=[['/world-live-lab','Laboratorium API świata'],['/world-live-lab.mjs','/api/v1/auth/login'],['/world-lab/api.mjs','createWorldApi']];
 for(const options of [{},{pool,worldLab:true},{pool,worldTestAdapters}]){
  await withServer(options,async base=>{
   for(const [path] of paths){const r=await fetch(base+path);assert.equal(r.status,404);await r.text();}
  });
 }
 await withServer({pool,worldLab:true,worldTestAdapters},async base=>{
  for(const [path,marker] of paths){
   const r=await fetch(base+path);assert.equal(r.status,200);
   assert.equal(r.headers.get('cache-control'),'no-store');
   assert.match(r.headers.get('content-security-policy'),/default-src 'self'/);
   assert.ok((await r.text()).includes(marker));
  }
 });
});
