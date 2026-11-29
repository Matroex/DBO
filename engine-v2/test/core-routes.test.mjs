import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {makeServer} from '../src/server.mjs';
test('normal server exposes authenticated training, spirit and combat layout routes without world lab',async()=>{
 const server=makeServer({pool:{query:async()=>{throw Error('unexpected database access');}}});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const base='http://127.0.0.1:'+server.address().port+'/api/v1/characters/12345678-1234-1234-1234-123456789012';
  for(const route of ['/training','/spirit','/combat-layout/story','/combat-layout/pvp']){
   const response=await fetch(base+route);assert.equal(response.status,401);assert.deepEqual(await response.json(),{error:'unauthorized'});
  }
 }finally{await new Promise(resolve=>server.close(resolve));}
});
