import test from 'node:test';
import assert from 'node:assert/strict';
import {remainingSeconds,formatRemaining,activityRefreshDue,battleRefreshDue,spiritRefresher} from '../src/client/activity-clock.mjs';
test('countdowns are clamped and tolerate invalid dates',()=>{
 assert.equal(remainingSeconds('1970-01-01T00:00:01.001Z',0),2);
 assert.equal(remainingSeconds('1970-01-01T00:00:01Z',2000),0);
 assert.equal(remainingSeconds(null,0),null);
 assert.equal(formatRemaining(3661),'01:01:01');
});
test('refreshes only active or newly ready activities, with a bounded cadence',()=>{
 const training={training:{ends_at:new Date(10000),ready:false}};
 assert.equal(activityRefreshDue(training,9000,0),false);
 assert.equal(activityRefreshDue(training,10000,0),true);
 assert.equal(activityRefreshDue(training,10000,9000),false);
 assert.equal(activityRefreshDue({training:{...training.training,ready:true}},20000,0),false);
 // Ducha odświeża spiritRefresher, nie ten warunek.
 assert.equal(activityRefreshDue({spirit:{session:{status:'active',ends_at:new Date(60000)}}},90000,0),false);
 assert.equal(activityRefreshDue(null,20000,0),false);
});

test('opening settlement uses the server deadline before the regular polling cadence',()=>{
 const world={available:true,battle:{status:'running'}};
 assert.equal(battleRefreshDue(world,1499,1000,1500),false);
 assert.equal(battleRefreshDue(world,1500,1000,1500),true);
 assert.equal(battleRefreshDue(world,2499,1500),false);
 assert.equal(battleRefreshDue(world,2500,1500),true);
});
test('battle polling runs only for available active battles at a bounded rate',()=>{
 const w={available:true,battle:{status:'running'}};
 assert.equal(battleRefreshDue(w,999,0),false);
 assert.equal(battleRefreshDue(w,1000,0),true);
 assert.equal(battleRefreshDue({...w,available:false},3000,0),false);
 assert.equal(battleRefreshDue({...w,battle:{status:'finished'}},3000,0),false);
 assert.equal(battleRefreshDue(null,3000,0),false);
});

// Serwer i klient na podstawionym zegarze (ms); zegar gracza (Date) nie bierze w tym udziału.
function spiritHarness({minutes=10,catalog=[],progress=()=>({level:1,points:0}),hold=false}={}){
 const h={now:0,character:'a',version:1,calls:[],reloads:0,errors:[],release:null,fail:null};
 const serve=()=>({state:progress(h.now),session:h.now<minutes*60000?{status:'active',nextMs:60000-h.now%60000}:{status:'completed'}});
 h.view={spirit:serve()};h.world={catalog};
 const call=(name,value)=>{h.calls.push(name);return value;};
 h.tick=spiritRefresher({now:()=>h.now,
  api:{spirit:()=>call('spirit',h.fail?Promise.reject(h.fail):hold?new Promise(done=>{h.release=(value=serve())=>done(value);}):Promise.resolve(serve())),
   questCatalog:async()=>call('quests',{catalog:['fresh']}),combatStats:async()=>call('combat',{attack:2})},
  current:()=>({character:h.character,version:h.version,view:h.view,world:h.world}),
  apply:(patch,fresh)=>{h.view={...h.view,...patch};if(fresh)h.world={catalog:fresh};},
  reload:async()=>{h.reloads++;h.view={spirit:{state:progress(h.now),session:null}};},
  fail:e=>h.errors.push(e.message)});
 h.run=async(until,paused=false)=>{for(;h.now<=until;h.now+=1000)await h.tick(paused);};
 return h;
}
const count=(h,name)=>h.calls.filter(c=>c===name).length;

test('ten minutes of spirit without advance asks only for spirit, once a minute, then reloads once',async()=>{
 const h=spiritHarness();
 await h.run(900000);
 // 10 zapytań z mechanizmu (ostatnie po ends_at) + 1 w pełnym odświeżeniu = najwyżej 11.
 assert.equal(count(h,'spirit'),10);
 assert.equal(h.calls.length,10);
 assert.equal(h.reloads,1);
});
test('spirit is asked shortly after each full minute, never before it',async()=>{
 const h=spiritHarness(),at=[];
 for(;h.now<=200000;h.now+=1000){const before=h.calls.length;await h.tick(false);if(h.calls.length>before)at.push(h.now);}
 assert.deepEqual(at,[61000,121000,181000]);
});
test('a hidden tab asks nothing and catches up at once when visible again',async()=>{
 const h=spiritHarness();
 await h.run(200000,true);
 assert.equal(h.calls.length,0);
 await h.tick(false);
 assert.equal(count(h,'spirit'),1);
});
test('an advance fetches combat stats; a point fetches quests only while a spirit step waits',async()=>{
 const step={requirement:'spirit-point',requirementReady:false};
 const advance=spiritHarness({progress:now=>({level:now<60000?1:2,points:0})});
 await advance.run(70000);
 assert.deepEqual(advance.calls,['spirit','combat']);
 assert.deepEqual(advance.view.combat,{attack:2});
 const point={progress:now=>({level:1,points:now<60000?0:1})};
 const waiting=spiritHarness({...point,catalog:[step]});
 await waiting.run(130000);
 assert.deepEqual(waiting.calls,['spirit','quests','spirit']);
 assert.deepEqual(waiting.world.catalog,['fresh']);
 const done=spiritHarness({...point,catalog:[{...step,requirementReady:true}]});
 await done.run(70000);
 assert.deepEqual(done.calls,['spirit']);
});
test('a late response after cancel, character switch or logout is dropped, and only one refresh runs',async()=>{
 for(const change of [h=>{h.version++;h.view={spirit:{state:{level:1,points:0},session:null}};},h=>{h.character='b';},h=>{h.view=null;}]){
  const h=spiritHarness({hold:true});
  await h.tick(false);h.now=61000;
  const pending=h.tick(false);
  h.now=200000;await h.tick(false);
  assert.equal(count(h,'spirit'),1);
  change(h);
  const view=h.view;h.release();await pending;
  assert.equal(h.view,view);
  assert.equal(h.reloads,0);
 }
});
test('a failed refresh reports once and waits a minute before retrying',async()=>{
 const h=spiritHarness();h.fail=Error('offline');
 await h.run(120000);
 assert.equal(count(h,'spirit'),1);
 assert.deepEqual(h.errors,['offline']);
 await h.run(122000);
 assert.equal(count(h,'spirit'),2);
});
