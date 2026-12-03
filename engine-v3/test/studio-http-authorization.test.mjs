import test from 'node:test';
import assert from 'node:assert/strict';
import {contentStudioHandler} from '../src/content/studio-http.mjs';
import {customAssetHandler} from '../src/content/custom-assets.mjs';
const root='/api/v1/gm/content-studio';
test('GM publication and restoration requests are denied before reading a request body',async()=>{
 let reads=0,activations=0;
 const handle=contentStudioHandler({authenticate:async()=>({id:'gm',roles:['gm']})},{},{publication:{activate:async()=>{activations++;}}});
 const req={method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async *[Symbol.asyncIterator](){reads++;yield Buffer.from('{}');}};
 for(const suffix of ['/publish','/restore'])assert.equal((await handle(req,root+suffix)).status,403);
 assert.equal(reads,0);assert.equal(activations,0);
});

test('the creator is closed to every role except administrator',async()=>{
 const req={method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}};
 for(const roles of [['player'],['gm'],['player','gm']]){
  const auth={authenticate:async()=>({id:'x',roles})};
  assert.equal((await contentStudioHandler(auth,{},{})(req,root)).status,403,'studio '+roles);
  assert.equal((await customAssetHandler(auth,{})(req,'/api/v1/gm/assets')).status,403,'assets '+roles);
 }
});
