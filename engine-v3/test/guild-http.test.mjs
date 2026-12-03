import test from 'node:test';
import assert from 'node:assert/strict';
import {guildHandler} from '../src/character/guild-http.mjs';
const id='11111111-1111-4111-8111-111111111111';
const path='/api/v1/characters/'+id+'/guild';
const req={method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}};
function fixture(row,members=[]){
 const calls=[];
 const handler=guildHandler({authenticate:async()=>({id:'owner'})},{query:async(sql,args)=>{
  calls.push({sql,args});
  if(sql.includes("definition_id='guild_rules'"))return {rows:[]};
  return {rows:sql.includes('LEFT JOIN guild_members')?(row?[row]:[]):members};
 }});
 return {handler,calls};
}
test('guild endpoints reject unauthorized access and other accounts',async()=>{
 const {handler,calls}=fixture(null);
 assert.equal((await handler({...req,headers:{}},path)).status,401);
 assert.equal((await handler({...req,method:'PUT'},path+'/members')).status,405);
 assert.equal(calls.length,0);
 for(const suffix of ['','/members','/planet'])assert.equal((await handler(req,path+suffix)).status,404);
 assert.equal(calls.length,3);
 assert.ok(calls.every(c=>c.args[0]===id&&c.args[1]==='owner'));
});
test('character without membership receives empty guild views',async()=>{
 const {handler,calls}=fixture({id,guild_id:null});
 assert.deepEqual((await handler(req,path)).body,{guild:null,creationCosts:{gold:10000000,zeni:30}});
 assert.deepEqual((await handler(req,path+'/members')).body,{members:[]});
 assert.deepEqual((await handler(req,path+'/planet')).body,{planet:null});
 assert.equal(calls.length,4);
});
test('guild overview and planet expose persisted values and bounded bonuses',async()=>{
 const row={id,guild_id:'guild',guild_name:'Test Guild',level:20,member_count:'2',buildings:{smith:3,wars:99,education:2}};
 const {handler}=fixture(row);
 const {guild}= (await handler(req,path)).body;
 assert.equal(guild.name,'Test Guild');
 assert.equal(guild.level,20);
 assert.equal(guild.memberCount,'2');
 assert.equal(guild.bonuses.smith,3);
 assert.equal(guild.bonuses.education,20);
 const {planet}=(await handler(req,path+'/planet')).body;
 assert.equal(planet.buildings.wars,5);
 assert.equal(planet.buildings.smith,3);
 assert.equal(planet.buildings.pantry,0);
});
test('roster query rechecks current membership and ownership',async()=>{
 const members=[{id,name:'Test',level:20,race_id:'saiyan'}];
 const {handler,calls}=fixture({id,guild_id:'guild'},members);
 assert.deepEqual((await handler(req,path+'/members')).body,{members});
 assert.deepEqual(calls[1].args,['guild',id,'owner']);
 assert.match(calls[1].sql,/EXISTS/);
 assert.match(calls[1].sql,/owner.account_id=\$3/);
});
