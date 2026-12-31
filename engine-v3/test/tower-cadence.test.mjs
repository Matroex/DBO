import test from 'node:test';
import assert from 'node:assert/strict';
import {manualTowerBatch,createManualTowerClock,createTowerAnimator,heroX,runManualTowerPulse} from '../public/manual-tower-view.mjs';
import {TowerSession} from '../src/client/tower-session.mjs';

test('[M13] wieża ręczna: bez zmiany klawiszy paczka idzie co 250 ms, po zmianie już po 125 ms',()=>{
 assert.equal(manualTowerBatch(225,1,1),null);
 assert.deepEqual(manualTowerBatch(250,1,1),Array(10).fill(1));
 assert.equal(manualTowerBatch(100,5,1),null);
 assert.deepEqual(manualTowerBatch(125,5,1),Array(5).fill(5));
 // Pierwsza paczka walki nie czeka dłużej niż dotąd.
 assert.deepEqual(manualTowerBatch(125,1,null),Array(5).fill(1));
});

test('[M13] nowe klawisze nie cofają się dalej niż o 125 ms, a przerwa w sieci nie jest doganiana',()=>{
 assert.deepEqual(manualTowerBatch(225,5,1),[1,1,1,1,5,5,5,5,5]);
 assert.equal(manualTowerBatch(5000,1,1).length,16);
});

// Pętla jak w play.mjs: puls co 25 ms, a własne żądanie w drodze też blokuje stronę.
function fight(rtt){
 const clock=createManualTowerClock();let flight=null,ticks=0,requests=0;
 clock.reset(0);
 for(let now=25;now<=10000;now+=25){
  if(flight&&now>=flight.back){clock.accept(flight.ticks);ticks+=flight.ticks;clock.done();flight=null;}
  const inputs=clock.take(now,1,flight!==null);
  if(inputs){flight={ticks:inputs.length,back:now+rtt};requests++;}
 }
 return {speed:ticks*25/10000,requests};
}

test('[M13] własne żądanie w drodze nie spowalnia walki',()=>{
 for(const rtt of [25,150,250]){
  const {speed}=fight(rtt);
  assert.ok(speed>=0.9&&speed<=1,'RTT '+rtt+': tempo '+speed);
 }
});

test('[M13] wysłane klawisze są zapamiętane: bez ich zmiany idzie najwyżej 4 żądania na sekundę',()=>{
 assert.ok(fight(25).requests<=40,'żądań w 10 s: '+fight(25).requests);
});

test('[M13] inne zajęcie strony wstrzymuje walkę i nie jest potem doganiane',()=>{
 const clock=createManualTowerClock();
 clock.reset(0);
 assert.equal(clock.take(1000,1,true),null);
 assert.equal(clock.take(1100,1,false),null);
 assert.deepEqual(clock.take(1125,1,false),Array(5).fill(1));
});

test('[M13] krok przy stanach co 250 ms jest równy i nie gubi animacji chodu',()=>{
 const animator=createTowerAnimator(),state=position=>({floor:1,position,heroMs:0,dodgeMs:0,charge:null,form:null,slots:null,foes:[]});
 const steps=[];
 let last=null;
 for(let now=0;now<=2000;now+=25){
  // 112 px/s, czyli 28 px na paczkę; stan przychodzi co 250 ms z lekkim opóźnieniem sieci.
  if(now%250===0)animator.update(state(now/250*28),100,now+(now%500?30:0));
  const {hero}=animator.frame(now+30);
  if(now>600){steps.push(hero.x-last);assert.notEqual(hero.walk,null,'chód przerwany w '+now);}
  last=hero.x;
 }
 assert.ok(Math.max(...steps)<=4&&Math.min(...steps)>=1.5,'kroki: '+Math.min(...steps).toFixed(2)+' do '+Math.max(...steps).toFixed(2));
 assert.ok(last<=heroX(224));
});

test('[M13] szczyt osiągnięty w trakcie żądania jest wysyłany zaraz po nim',async()=>{
 const sent=[];let release,session;
 const api={
  climbStart:async()=>({session:{sessionId:'s',state:{tick:0,cleared:false}}}),
  climbTick:async(c,q,e,s,tick,inputs)=>{
   sent.push(inputs.length);
   if(sent.length===1)await new Promise(resolve=>{release=resolve;});
   return {session:{sessionId:'s',state:{tick:tick+inputs.length,cleared:sent.length===2}}};
  }
 };
 session=new TowerSession(api,{characterId:'c',questId:'q',expectedStep:0});
 await session.start();
 let atTop=false;
 session.enqueue(1);
 const first=session.send(()=>atTop);
 session.enqueue(1);session.enqueue(1);atTop=true;
 assert.equal(await session.send(()=>atTop),null);
 release();
 assert.equal((await first).cleared,true);
 assert.deepEqual(sent,[1,2]);
});

test('[T-056] puls wieży ręcznej to 25 ms i strona nie może go zmienić',t=>{
 t.mock.timers.enable({apis:['setInterval']});
 let pulses=0;
 // Drugi argument nie istnieje: play.mjs nie podstawi własnego, wolniejszego zegara.
 runManualTowerPulse(()=>pulses++,step=>setInterval(step,100));
 t.mock.timers.tick(1000);
 assert.equal(pulses,40);
});

test('[T-056] wspinaczka wysyła paczkę co sekundę',()=>{
 const timers=[],every=(step,ms)=>timers.push({step,ms});
 let sends=0;
 new TowerSession({},{characterId:'c',questId:'q',expectedStep:0}).autoSend(()=>sends++,every);
 assert.deepEqual(timers.map(t=>t.ms),[1000]);
 timers[0].step();
 assert.equal(sends,1);
});

const boss=(windupMs,hp=10,isBoss=true)=>({foes:[{boss:false,hp:10,windupMs:null},{boss:isBoss,hp,windupMs}]});
function firstBatch(tower,elapsed=400){
 const clock=createManualTowerClock();clock.reset(0);
 return clock.take(elapsed,1,false,tower)?.length??0;
}

test('[T-056] tylko zamach żywego bossa skraca paczkę do 10 ticków',()=>{
 assert.equal(firstBatch(boss(500)),10);
 assert.equal(firstBatch(boss(0)),10);
 assert.equal(firstBatch(boss(null)),16);
 assert.equal(firstBatch(boss(500,0)),16);
 assert.equal(firstBatch(boss(500,10,false)),16);
 assert.equal(firstBatch(undefined),16);
 // Zmiana klawiszy dalej idzie po 5 tickach, także w zamachu.
 assert.equal(firstBatch(boss(500),125),5);
});

test('[T-056] czas ponad krótką paczkę przepada, a po zamachu wraca pełna',()=>{
 const clock=createManualTowerClock();clock.reset(0);
 assert.equal(clock.take(400,1,false,boss(500)).length,10);
 clock.accept(10);clock.done();
 assert.equal(clock.take(500,1,false,boss(500)),null,'150 ms ponad limit nie jest doganiane');
 assert.equal(clock.take(800,1,false,boss(null)).length,16);
});

test('[T-056] zawieszone żądanie wspinaczki wstrzymuje grę, a nie kończy sesji',async()=>{
 const sent=[];let release;
 const api={
  climbStart:async()=>({session:{sessionId:'s',state:{tick:0,cleared:false}}}),
  climbTick:async(c,q,e,s,tick,inputs)=>{
   sent.push(inputs.length);
   if(sent.length===1)await new Promise(resolve=>{release=resolve;});
   return {session:{sessionId:'s',state:{tick:tick+inputs.length,cleared:false}}};
  }
 };
 const session=new TowerSession(api,{characterId:'c',questId:'q',expectedStep:0});
 await session.start();
 for(let i=0;i<25;i++)session.enqueue(1);
 const hung=session.flush();
 // Dziesięć sekund gry bez odpowiedzi: kolejka staje na 100 i nic nie rzuca.
 let accepted=25;
 for(let i=0;i<250;i++)if(session.enqueue(1))accepted++;
 assert.equal(accepted,100);assert.equal(session.full,true);assert.equal(session.failed,false);
 release();await hung;
 assert.equal(session.full,false);assert.equal(session.enqueue(1),true);
 await session.flush();
 assert.deepEqual(sent,[25,76]);
});
