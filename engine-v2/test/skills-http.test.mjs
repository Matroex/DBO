import test from 'node:test';
import assert from 'node:assert/strict';
import {skillsHandler} from '../src/character/skills-http.mjs';
const id='11111111-1111-4111-8111-111111111111',path='/api/v1/characters/'+id+'/skills',req={method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}};
test('skills endpoint scopes ownership and derives bonuses from stored ranks',async()=>{
 let rows=[{skill_id:'medytacja',level:6}],calls=0;
 const handler=skillsHandler({authenticate:async()=>({id:'owner'})},{query:async(sql,args)=>{calls++;assert.deepEqual(args,[id,'owner']);assert.match(sql,/c.account_id=\$2/);return {rows};}});
 assert.equal((await handler({...req,headers:{}},path)).status,401);
 assert.equal((await handler({...req,method:'DELETE'},path)).status,405);
 assert.equal(calls,0);
 const result=await handler(req,path);assert.equal(result.body.bonuses.stats,300);assert.equal(result.body.bonuses.attack,5);
 rows=[];assert.equal((await handler(req,path)).status,404);
 rows=[{skill_id:null,level:null}];assert.deepEqual((await handler(req,path)).body.ranks,{});
});
