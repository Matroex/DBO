import test from 'node:test';
import assert from 'node:assert/strict';
import {worldStatusHandler,publicWorldStatus,enrichWorldLoot} from '../src/battle/world-status-http.mjs';
const id='11111111-1111-4111-8111-111111111111',path='/api/v1/characters/'+id+'/world-battle';
const req={method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}};
test('battle status exposes relative timing before the opening attack',()=>{
 const row={status:'running',state:{started:1000,nextHeroAttack:1500,hero:{},enemies:[]}};
 assert.equal(publicWorldStatus(row,1100).openingAttackInMs,400);
 assert.equal(publicWorldStatus(row,1520).openingAttackInMs,0);
 assert.equal(publicWorldStatus({...row,state:{...row.state,nextHeroAttack:4500}},1600).openingAttackInMs,undefined);
 assert.equal(publicWorldStatus({...row,status:'finished'},1600).openingAttackInMs,undefined);
});
test('read-only battle status authenticates, scopes ownership and projects safe fields',async()=>{
 let calls=0;
 const auth={authenticate:async()=>({id:'owner'})};
 const row={id:'battle',encounter_id:'forest:mob:0',status:'running',version:2,state:{started:1,processedThrough:2,kills:1,hero:{hp:30,ki:40,maxHp:300,maxKi:500,attack:999},enemies:[{id:'mob',hp:1,max:10,secret:true}],pendingLoot:[{secret:true,quantity:3}]}};
 const handler=worldStatusHandler(auth,{query:async(sql,args)=>{if(sql.includes('content_definitions'))return {rows:[]};calls++;assert.deepEqual(args,[id,'owner']);assert.match(sql,/c.account_id=\$2/);return {rows:[row]};}});
 assert.equal((await handler({...req,headers:{}},path)).status,401);
 assert.equal((await handler({...req,method:'POST'},path)).status,405);
 assert.equal(calls,0);
 const result=await handler(req,path);
 assert.equal(result.status,200);assert.equal(result.body.battle.hero.hp,30);
 assert.equal(result.body.battle.hero.attack,undefined);
 assert.deepEqual(result.body.battle.pendingLoot,[]);
 assert.equal(result.body.battle.lootCount,3);
 assert.equal(result.body.battle.enemies[0].secret,undefined);
 assert.equal((await worldStatusHandler(auth,{query:async()=>({rows:[]})})(req,path)).status,404);
});

test('running battle shows dropped loot with names; finished battle exposes it only as pending loot',async()=>{
 const row={id:'battle',revision_id:'r',status:'running',version:1,state:{hero:{},enemies:[],pendingLoot:[{definitionId:'ore',qualityId:'common',quantity:4,secret:true}]}};
 const pool={query:async()=>({rows:[{definition_id:'ore',data:{name:'Ruda',image:'assets/items/ore.png',sell:2}}]})};
 const running=await enrichWorldLoot(pool,row,publicWorldStatus(row));
 assert.deepEqual(running.pendingLoot,[]);
 assert.equal(running.droppedLoot[0].name,'Ruda');assert.equal(running.droppedLoot[0].image,'assets/items/ore.png');
 assert.equal(running.droppedLoot[0].quantity,4);assert.equal(running.droppedLoot[0].secret,undefined);
 const done=await enrichWorldLoot(pool,row,publicWorldStatus({...row,status:'finished',state:{...row.state,status:'finished'}}));
 assert.deepEqual(done.droppedLoot,[]);assert.equal(done.pendingLoot[0].name,'Ruda');
});

test('log entries keep the hit enemy; entries saved without it still work',()=>{
 const row={status:'running',state:{generation:2,hero:{},enemies:[{id:'mob',hp:1,max:10},{id:'mob',hp:1,max:10}],
  log:[{at:1,side:'hero',kind:'attack',damage:3},{at:2,side:'hero',kind:'attack',damage:4,enemy:'2:1'},{at:3,side:'hero',kind:'attack',damage:4,enemy:{secret:true}}]}};
 const {log,enemies}=publicWorldStatus(row,10);
 assert.deepEqual(enemies.map(e=>e.key),['2:0','2:1']);
 assert.deepEqual(log.map(e=>e.enemy),[undefined,'2:1',undefined]);
 assert.equal('enemy' in log[0],false);
});
