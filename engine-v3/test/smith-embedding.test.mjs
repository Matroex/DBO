import test from 'node:test';
import assert from 'node:assert/strict';
import {makeServer} from '../src/server.mjs';
test('only authenticated-runtime embedded smith permits same-origin framing',async()=>{
 const server=makeServer({pool:{}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const base='http://127.0.0.1:'+server.address().port;
  for(const [path,policy] of [['/smith',"'none'"],['/smith?embedded=1',"'self'"],['/play',"'none'"],['/play?embedded=1',"'none'"]]){
   const res=await fetch(base+path);
   assert.equal(res.status,200);
   assert.ok(res.headers.get('content-security-policy').includes('frame-ancestors '+policy+';'));
   await res.text();
  }
 }finally{await new Promise(resolve=>server.close(resolve));}
});
