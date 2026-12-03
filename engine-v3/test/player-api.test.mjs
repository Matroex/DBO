import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayerApi} from '../src/client/player-api.mjs';
const id='11111111-1111-4111-8111-111111111111',token='a'.repeat(43);
test('player transport uses server session and submits only command inputs',async()=>{
 const calls=[],api=createPlayerApi({fetchImpl:async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>url.endsWith('/login')?{token}:{}};}});
 await assert.rejects(api.profile(id),/unauthorized/);
 await api.login('test','password');await api.equip(id,id,'main','bron');await api.startTraining(id,'strength',2);await api.startSpirit(id,5);await api.logout();
 assert.deepEqual(JSON.parse(calls[1][1].body),{action:'equip',itemId:id,set:'main',slot:'bron'});
 assert.deepEqual(JSON.parse(calls[2][1].body),{attribute:'strength',hours:2});
 assert.deepEqual(JSON.parse(calls[3][1].body),{minutes:5});
 assert.equal(calls[1][1].headers.Authorization,'Bearer '+token);
 assert.equal(api.authenticated(),false);
});
test('expired authentication clears session',async()=>{
 const api=createPlayerApi({fetchImpl:async url=>url.endsWith('/login')?{ok:true,json:async()=>({token})}:{ok:false,status:401,json:async()=>({error:'unauthorized'})}});
 await api.login('test','password');await assert.rejects(api.characters(),/unauthorized/);assert.equal(api.authenticated(),false);
});

test('world commands send only server-recognized inputs and unavailable staging routes do not block core UI',async()=>{
 const calls=[],api=createPlayerApi({fetchImpl:async(url,opts)=>{calls.push([url,opts]);return url.endsWith('/login')?{ok:true,json:async()=>({token})}:url.endsWith('/world-position')||url.endsWith('/quests')?{ok:false,status:404,json:async()=>({error:'not_found'})}:{ok:true,json:async()=>({battle:null})};}});
 await api.login('test','password');await api.startBattle(id,'forest:mob:0');await api.claimQuest(id,'forest-roshi',1);
 assert.deepEqual(JSON.parse(calls[1][1].body),{encounterId:'forest:mob:0'});
 assert.deepEqual(JSON.parse(calls[2][1].body),{questId:'forest-roshi',expectedStep:1});
 assert.deepEqual(await api.worldSnapshot(id),{available:false,battle:null,position:null,quests:[]});
});

test('world snapshot includes current server map when available',async()=>{
 const api=createPlayerApi({fetchImpl:async url=>({ok:true,json:async()=>url.endsWith('/login')?{token}:url.endsWith('/world-map')?{map:{id:'laguna',geometryApproved:false}}:url.endsWith('/world-position')?{position:null}:url.endsWith('/quests')?{quests:[]}:{battle:null}})});
 await api.login('test','password');assert.equal((await api.worldSnapshot(id)).map.id,'laguna');
});

test('missing world battle route does not prevent core player UI from loading',async()=>{
 const api=createPlayerApi({fetchImpl:async url=>url.endsWith('/login')?{ok:true,json:async()=>({token})}:{ok:false,status:404,json:async()=>({error:'not_found'})}});
 await api.login('test','password');
 assert.deepEqual(await api.worldSnapshot(id),{available:false,battle:null,position:null,quests:[]});
 assert.equal(api.authenticated(),true);
});
test('world snapshot propagates unexpected server failures',async()=>{
 const api=createPlayerApi({fetchImpl:async url=>url.endsWith('/login')?{ok:true,json:async()=>({token})}:{ok:false,status:500,json:async()=>({error:'internal_error'})}});
 await api.login('test','password');
 await assert.rejects(api.worldSnapshot(id),e=>e.status===500);
});

test('quest catalog and upgrade candidates use authenticated server routes',async()=>{
 const calls=[],api=createPlayerApi({fetchImpl:async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>url.endsWith('/login')?{token}:url.endsWith('/catalog')?{catalog:[]}:{items:[]}};}});
 await api.login('test','password');await api.questCatalog(id);await api.questUpgradeCandidates(id,'forest-roshi',2);
 assert.ok(calls[1][0].endsWith('/quests/catalog'));assert.equal(calls[1][1].method,'GET');
 assert.ok(calls[2][0].endsWith('/quests/upgrade-candidates'));assert.deepEqual(JSON.parse(calls[2][1].body),{questId:'forest-roshi',expectedStep:2});
 assert.equal(calls[2][1].headers.Authorization,'Bearer '+token);
});

test('map pickups use owned character routes and send only pickup id',async()=>{
 const calls=[],api=createPlayerApi({fetchImpl:async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>url.endsWith('/login')?{token}:url.endsWith('/pickups')?{pickups:[]}:{pickup:{pickupId:'forest-stone'}}};}});
 await api.login('test','password');assert.deepEqual(await api.pickups(id),{pickups:[]});await api.pickup(id,'forest-stone');
 assert.ok(calls[1][0].endsWith('/quests/pickups'));assert.equal(calls[1][1].method,'GET');
 assert.ok(calls[2][0].endsWith('/quests/pickup'));assert.deepEqual(JSON.parse(calls[2][1].body),{pickupId:'forest-stone'});assert.equal(calls[2][1].headers.Authorization,'Bearer '+token);
});

test('tower transport sends only quest identity and input ticks',async()=>{
 const calls=[],api=createPlayerApi({fetchImpl:async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>url.endsWith('/login')?{token}:{session:{}}};}});
 await api.login('test','password');await api.climbStart(id,'tower',2);await api.climbTick(id,'tower',2,id,0,[1,3]);
 assert.ok(calls[1][0].endsWith('/quests/climb-start'));assert.deepEqual(JSON.parse(calls[1][1].body),{questId:'tower',expectedStep:2});
 assert.ok(calls[2][0].endsWith('/quests/climb-tick'));assert.deepEqual(JSON.parse(calls[2][1].body),{questId:'tower',expectedStep:2,sessionId:id,expectedTick:0,inputs:[1,3]});
});

test('combat layout transport validates mode and sends only the 21 selected moves',async()=>{
 const calls=[],api=createPlayerApi({fetchImpl:async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>url.endsWith('/login')?{token}:{moves:Array(21).fill(null),techniques:[],skills:[]}};}});
 await api.login('test','password');await api.combatLayout(id,'story');const moves=Array(21).fill(null);moves[0]='skill:bron';await api.saveCombatLayout(id,'pvp',moves);
 assert.ok(calls[1][0].endsWith('/combat-layout/story'));assert.equal(calls[1][1].method,'GET');assert.ok(calls[2][0].endsWith('/combat-layout/pvp'));assert.deepEqual(JSON.parse(calls[2][1].body),{moves});assert.throws(()=>api.combatLayout(id,'invalid'),/invalid_combat_mode/);
});

test('character snapshot waits for spiritual settlement before reading other panels',async()=>{
 let finishSpirit;const calls=[];
 const pending=new Promise(resolve=>{finishSpirit=resolve;});
 const api=createPlayerApi({fetchImpl:async url=>{
  calls.push(url);
  if(url.endsWith('/login'))return {ok:true,json:async()=>({token})};
  if(url.endsWith('/spirit'))await pending;
  return {ok:true,json:async()=>url.endsWith('/training')?{job:null}:{}};
 }});
 await api.login('test','password');
 const snapshot=api.snapshot(id);
 assert.equal(calls.length,2);
 assert.ok(calls[1].endsWith('/spirit'));
 finishSpirit();
 const view=await snapshot;
 assert.equal(calls.length,7);
 assert.equal(view.training,null);
 assert.ok(calls.some(url=>url.endsWith('/combat-stats')));
});

test('session survives reload, is extended only by player activity and ends after 20 idle minutes',async()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 let time=1000;const calls=[];
 const options={storage,now:()=>time,fetchImpl:async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>url.endsWith('/login')?{token}:{}};}};
 await createPlayerApi(options).login('test','password');
 assert.equal(JSON.parse(calls[0][1].body).game,true);
 const reloaded=createPlayerApi(options);assert.equal(reloaded.authenticated(),true);
 await reloaded.profile(id);assert.equal(calls.filter(([u])=>u.endsWith('/touch')).length,0);
 time+=19*60000;await reloaded.activity();await reloaded.activity();
 assert.equal(calls.filter(([u])=>u.endsWith('/touch')).length,1);
 time+=19*60000;assert.equal(reloaded.expired(),false);assert.equal(createPlayerApi(options).authenticated(),true);
 time+=60000;assert.equal(reloaded.expired(),true);await reloaded.activity();assert.equal(reloaded.expired(),true);
 assert.equal(createPlayerApi(options).authenticated(),false);
 await reloaded.logout();assert.equal(data.size,0);
});
