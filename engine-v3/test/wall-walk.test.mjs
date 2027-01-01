// [L8] Trzymanie kierunku w ścianę nie może słać żądania co 250 ms, a pozycja z serwera i tak musi dojść.
// [L9] Przy nieaktualnej geometrii klient musi dogonić serwer, a skręt po kontrolnym żądaniu nie cofa pozycji.
import test from 'node:test';
import assert from 'node:assert/strict';
import {stepWorldDirection} from '../src/battle/world-movement.mjs';
import {walkPace} from '../src/client/movement-input.mjs';

const policy={pixelsPerSecond:145,maxElapsedMs:350,tapMs:150};
const geometry={width:800,height:600,blocked:[]};

function walker({x=0,clientGeometry=geometry,serverGeometry=clientGeometry}={}){
 let now=10000,seq=0,moving=false,held=null,moveTimer=false;
 const entries=[];
 const push=(at,fn,priority)=>entries.push({at,fn,priority,seq:seq++});
 // Serwer jak world-position.mjs: po przerwie ponad 600 ms krok jest krótki, a krok w ścianę nie zmienia czasu pozycji.
 const server={position:{mapId:'m',x,y:300},movedAt:0,requests:0,times:[]};
 const api={async walkWorld(){
  server.requests++;server.times.push(now);
  const idle=now-server.movedAt,elapsed=Math.min(policy.maxElapsedMs,idle>600?policy.tapMs:idle);
  const next=stepWorldDirection(serverGeometry,server.position,{dx:held.dx,dy:held.dy},policy.pixelsPerSecond*elapsed/1000);
  if(next.x!==server.position.x||next.y!==server.position.y){server.position={...server.position,...next};server.movedAt=now;}
  return {position:server.position};
 }};
 // Pętla jak walkFromInput w play.mjs: co 250 ms pyta walkPace, czy i jaki krok wysłać, i potwierdza wynik serwerowi.
 let client=server.position,lastStep=null;
 const pace=walkPace();
 function scheduleMove(delay=0){
  if(moveTimer||moving||!held)return;
  moveTimer=true;
  push(now+delay,async()=>{
   moveTimer=false;
   if(!held)return;
   const from=client,step=pace.next(now,from,policy,250,ms=>stepWorldDirection(clientGeometry,from,held,policy.pixelsPerSecond*ms/1000));
   if(!step){scheduleMove(250);return;}
   moving=true;
   if(step.predicted)client=step.predicted;
   const {position}=await api.walkWorld();
   pace.settled?.(step,from,position);
   lastStep={from,predicted:step.predicted,position,dx:held.dx};
   client=position;
   moving=false;
   scheduleMove(250);
  },1);
 }
 const game={
  hold(dx){held={dx,dy:0};scheduleMove(0);},
  release(){held=null;},
  at(time,fn){push(time,fn,0);},
  position:()=>client,
  lastStep:()=>lastStep
 };
 const run=async ms=>{
  const end=now+ms;
  for(;;){
   entries.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.seq-b.seq);
   if(!entries.length||entries[0].at>end)break;
   const entry=entries.shift();now=entry.at;entry.fn();
   await new Promise(resolve=>setImmediate(resolve));
  }
  now=end;
 };
 return {game,server,run};
}

test('[L8] przy ścianie idzie najwyżej jedno kontrolne żądanie na 2 sekundy',async()=>{
 const {game,server,run}=walker();
 game.hold(-1);
 await run(20000);
 assert.ok(server.requests>=9&&server.requests<=11,'żądań w 20 s: '+server.requests);
});

test('[L8] pozycja zmieniona na serwerze dochodzi z kontrolnym żądaniem i postać wraca do ściany',async()=>{
 const {game,server,run}=walker();
 game.hold(-1);
 await run(5000);
 server.position={...server.position,x:600};
 const before=server.requests;
 await run(2250);
 assert.ok(server.requests>before,'brak kontrolnego żądania');
 assert.ok(game.position().x>0&&game.position().x<=600,'klient nie zna pozycji z serwera: x='+game.position().x);
 await run(8000);
 assert.equal(game.position().x,server.position.x);
 assert.ok(server.position.x<policy.pixelsPerSecond*policy.tapMs/1000,'postać nie wróciła do ściany: x='+server.position.x);
});

test('[L8] gdy pełny krok się nie mieści, krótki krok nadal dosuwa postać do ściany',async()=>{
 // 88: krótki krok (21,75), pełny (36,25), zostaje 30, czyli mniej niż pełny krok i więcej niż krótki.
 const {game,server,run}=walker({x:88});
 game.hold(-1);
 await run(3000);
 assert.equal(game.position().x,server.position.x);
 assert.ok(Math.abs(server.position.x-8.25)<1e-6,'x='+server.position.x);
});

test('[L9] przy starej geometrii postać dogania serwer z normalną prędkością, nie jednym krokiem na 2 s',async()=>{
 // Klient widzi grubą ścianę [280,4500], której serwer już nie ma. Idzie w prawo w ścianę; serwer przesuwa postać.
 const stale={width:5000,height:600,blocked:[[280,0,4500,600]]};
 const open={width:5000,height:600,blocked:[]};
 const {game,server,run}=walker({x:270,clientGeometry:stale,serverGeometry:open});
 game.hold(1);
 await run(10000);
 const moved=server.position.x-270;
 assert.ok(moved>policy.pixelsPerSecond*10*0.9,'przejechane px w 10 s: '+moved);
 assert.ok(server.requests>=38,'żądań w 10 s: '+server.requests);
});

test('[L9] skręt od ściany 250-600 ms po kontrolnym żądaniu nie przewiduje dłuższego kroku niż serwer',async()=>{
 for(const offset of [250,300,350,400,450,500,550,600]){
  const {game,server,run}=walker();
  game.hold(-1);
  await run(1);
  assert.equal(server.requests,1,'pierwsze żądanie w ścianę od razu: '+server.requests);
  const probeAt=server.times[0];
  game.at(probeAt+offset,()=>{game.release();game.hold(1);});
  await run(offset+300);
  const step=game.lastStep();
  assert.ok(step&&step.dx===1,'brak kroku w wolną stronę po '+offset+' ms');
  assert.ok(step.position.x>0,'serwer nie ruszył po '+offset+' ms');
  assert.ok(step.predicted.x<=step.position.x+1e-9,'cofnięcie po '+offset+' ms: przewidziano '+step.predicted.x+', serwer '+step.position.x);
  assert.ok(Math.abs(step.predicted.x-step.position.x)<1e-9,'rozjazd predykcji po '+offset+' ms: '+step.predicted.x+' vs '+step.position.x);
 }
});
