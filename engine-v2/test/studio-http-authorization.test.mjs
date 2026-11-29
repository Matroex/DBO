import test from 'node:test';
import assert from 'node:assert/strict';
import {contentStudioHandler} from '../src/content/studio-http.mjs';
const root='/api/v1/gm/content-studio';
test('GM publication and restoration requests are denied before reading a request body',async()=>{
 let reads=0,activations=0;
 const handle=contentStudioHandler({authenticate:async()=>({id:'gm',roles:['gm']})},{},{publication:{activate:async()=>{activations++;}}});
 const req={method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async *[Symbol.asyncIterator](){reads++;yield Buffer.from('{}');}};
 for(const suffix of ['/publish','/restore'])assert.equal((await handle(req,root+suffix)).status,403);
 assert.equal(reads,0);assert.equal(activations,0);
});
