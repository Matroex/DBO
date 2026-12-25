import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {makeServer} from '../src/server.mjs';

test('the server serves form bodies and both aura layers, and nothing else under those names',async()=>{
 const server=makeServer({pool:{query:async()=>({rows:[]})},adminEditors:true}).listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const status=async name=>{const r=await fetch('http://127.0.0.1:'+server.address().port+'/engine-art/forms/'+name);await r.arrayBuffer();return r.status;};
  for(const key of ['ssjgod','ssjbperfect'])
   for(const name of ['body-'+key+'.png','aura-'+key+'-tyl.png','aura-'+key+'-przod.png'])assert.equal(await status(name),200,name);
  for(const name of ['aura-ssjgod.png','aura-ssjgod-bok.png','aura-ssjgod-tyl.png.webp','ssj1.png'])assert.equal(await status(name),404,name);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
