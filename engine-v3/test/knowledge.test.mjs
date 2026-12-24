import test from 'node:test';
import assert from 'node:assert/strict';
import {knowledgeHandler,projectKnowledge} from '../src/content/knowledge-http.mjs';
const token='a'.repeat(43);
const auth={authenticate:async t=>t===token?{id:'account'}:null};
test('knowledge returns only safe public projections',()=>{
 assert.deepEqual(projectKnowledge({id:'i',kind:'item',data:{name:'Item',slot:'bron',qualityIds:['epic'],secret:1}}),{id:'i',kind:'item',name:'Item',slot:'bron',requiredLevel:1,requiredRace:null,qualities:['epic']});
 assert.equal(projectKnowledge({id:'q',kind:'item',data:{name:'Quest',slot:'quest'}}),null);
 assert.equal(projectKnowledge({id:'e',kind:'enemy',data:{name:'Story',mode:'story'}}),null);
 assert.equal(projectKnowledge({id:'r',kind:'combat_rules',data:{name:'Rules'}}),null);
});
test('knowledge validates authorization, method, filters and pagination',async()=>{
 const calls=[];const h=knowledgeHandler(auth,{query:async(sql,args)=>{calls.push({sql,args});return {rows:Array.from({length:31},(_,i)=>({id:String(i),kind:'race',data:{name:'Race '+i,creationEnabled:false}}))};}});
 const req=(url,authorization='Bearer '+token,method='GET')=>({url,method,headers:{authorization}});
 assert.equal(await h(req('/other'),'/other'),null);
 assert.equal((await h(req('/api/v1/knowledge','bad'),'/api/v1/knowledge')).status,401);
 assert.equal((await h(req('/api/v1/knowledge','Bearer '+token,'POST'),'/api/v1/knowledge')).status,405);
 for(const q of ['kind=quest','page=0','page=1.5','q='+ 'a'.repeat(101)])assert.equal((await h(req('/api/v1/knowledge?'+q),'/api/v1/knowledge')).status,400);
 assert.equal(calls.length,0);
 const result=await h(req('/api/v1/knowledge?kind=race&q=%25&page=2'),'/api/v1/knowledge');
 assert.equal(result.status,200);assert.equal(result.body.entries.length,30);assert.equal(result.body.hasNext,true);assert.equal(result.body.page,2);
 assert.deepEqual(calls[0].args,['race','%',31,30,['karta-dbo','booster-dbo','booster-holo-dbo']]);assert.match(calls[0].sql,/status='published'/);
});
