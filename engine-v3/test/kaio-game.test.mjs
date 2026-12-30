import test from 'node:test';
import assert from 'node:assert/strict';
import {initialKaioState,advanceKaio,kaioKinds} from '../src/battle/kaio-game.mjs';
import {botRun} from './kaio-bot.mjs';
import {Readable} from 'node:stream';
import {questHandler} from '../src/content/quest-http.mjs';

const settings={seconds:60,speed:100},seeds=Array.from({length:60},(_,i)=>i*7919+1);

for(const kind of kaioKinds)test(kind+': wygrywalna w domyślnym czasie, ale nie sama i nie od razu',()=>{
 for(const speed of [50,100,150]){
  const runs=seeds.map(seed=>botRun(initialKaioState(kind,{seconds:60,speed},seed)).state);
  const won=runs.filter(r=>r.cleared);
  assert.ok(won.length>=seeds.length*(speed>100?.6:.9),speed+'%: '+won.length+' wygranych');
  assert.ok(won.every(r=>r.tick>20),speed+'%: wygrana w pierwszej sekundzie');
 }
});

test('bez ruchu czas mija i nic się nie zalicza; po czasie stan stoi',()=>{
 for(const kind of kaioKinds){
  let state=initialKaioState(kind,{seconds:10,speed:100},5);
  for(let i=0;i<250;i++)state=advanceKaio(state,0);
  assert.equal(state.over,true,kind);assert.equal(state.cleared,false,kind);
  const later=advanceKaio(state,5);
  assert.equal(later.tick,state.tick+1);assert.deepEqual([later.hero,later.prey],[state.hero,state.prey]);
 }
});

test('te same wejścia dają ten sam wynik, a trzymany młotek uderza raz',()=>{
 const start=initialKaioState('hit-grasshopper',settings,11),a=botRun(start);
 assert.deepEqual(a.inputs.reduce(advanceKaio,JSON.parse(JSON.stringify(start))),a.state);
 let state=start,swings=0;
 for(let i=0;i<100;i++){const next=advanceKaio(state,8);if(next.hero.swing>state.hero.swing)swings++;state=next;}
 assert.equal(swings,1);
 assert.throws(()=>advanceKaio(start,16),/invalid_climb_input/);
});

test('trasy minigry przyjmują młotek i odrzucają wejścia spoza zakresu',async()=>{
 const calls=[],service={climbStart:async(...a)=>(calls.push(a),{}),climbTick:async(...a)=>(calls.push(a),{})};
 const handle=questHandler({authenticate:async()=>({id:'account'})},service),id='11111111-1111-4111-8111-111111111111';
 const post=(action,body)=>{const req=Readable.from([Buffer.from(JSON.stringify(body))]);Object.assign(req,{method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'}});return handle(req,'/api/v1/characters/'+id+'/quests/'+action);};
 const tick={questId:'q',expectedStep:0,sessionId:id,expectedTick:0,inputs:[0,15]};
 assert.equal((await post('game-start',{questId:'q',expectedStep:0})).status,200);
 assert.equal((await post('game-tick',tick)).status,200);
 for(const bad of [{...tick,inputs:[16]},{...tick,cleared:true}])assert.equal((await post('game-tick',bad)).status,400);
 assert.equal(calls.length,2);
});
