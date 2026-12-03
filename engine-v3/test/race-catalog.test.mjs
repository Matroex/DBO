import test from 'node:test';
import assert from 'node:assert/strict';
import {CharacterService} from '../src/character/service.mjs';
import {characterHandler} from '../src/character/http.mjs';
test('creation catalog exposes enabled and upcoming races without exposing internal data',async()=>{
 const pool={query:async(sql)=>{assert.match(sql,/status='published'/);return {rows:[{definition_id:'saiyan',data:{name:'Saiyan',creationEnabled:true,privateField:1}},{definition_id:'majin',data:{name:'Majin',creationEnabled:false}},{definition_id:'unknown',data:{creationEnabled:'true'}}]};}};
 const service=new CharacterService(pool),handler=characterHandler({authenticate:async()=>({id:'account'})},service);
 const path='/api/v1/characters/races';
 const result=await handler({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},path);
 assert.equal(result.status,200);
 assert.deepEqual(result.body.races,[{id:'saiyan',name:'Saiyan',creationEnabled:true},{id:'majin',name:'Majin',creationEnabled:false},{id:'unknown',name:'unknown',creationEnabled:false}]);
 assert.equal((await handler({method:'GET',headers:{}},path)).status,401);
});
