// [L8] Trzymanie kierunku w ścianę nie może słać żądania co 250 ms, a pozycja z serwera i tak musi dojść.
import test from 'node:test';
import assert from 'node:assert/strict';
import {stepWorldDirection} from '../src/battle/world-movement.mjs';
import {walkPace} from '../src/client/movement-input.mjs';

const policy={pixelsPerSecond:145,maxElapsedMs:350,tapMs:150};
const geometry={width:800,height:600,blocked:[]};

function walker(x){
 let now=10000;const timers=[];
 // Serwer jak world-position.mjs: po przerwie ponad 600 ms krok jest krótki, a krok w ścianę nie zmienia czasu pozycji.
 const server={position:{mapId:'m',x,y:300},movedAt:0,requests:0};
 const api={async walkWorld(_,dx,dy){
  server.requests++;
  const idle=now-server.movedAt,elapsed=Math.min(policy.maxElapsedMs,idle>600?policy.tapMs:idle);
  const next=stepWorldDirection(geometry,server.position,{dx,dy},policy.pixelsPerSecond*elapsed/1000);
  if(next.x!==server.position.x||next.y!==server.position.y){server.position={...server.position,...next};server.movedAt=now;}
  return {position:server.position};
 }};
 // Pętla jak walkFromInput w play.mjs: co 250 ms pyta walkPace, czy i jaki krok wysłać.
 let client=server.position,held=null;
 const pace=walkPace();
 const tick=async()=>{
  const from=client,step=pace.next(now,from,policy,250,ms=>stepWorldDirection(geometry,from,held,policy.pixelsPerSecond*ms/1000));
  if(step)client=(await api.walkWorld('hero',held.dx,held.dy)).position;
  timers.push({fn:tick,at:now+250});
 };
 const game={hold(dx){held={dx,dy:0};timers.push({fn:tick,at:now});},position:()=>client};
 const run=async ms=>{
  const end=now+ms;
  for(;;){
   timers.sort((a,b)=>a.at-b.at);
   if(!timers.length||timers[0].at>end)break;
   const timer=timers.shift();now=timer.at;timer.fn();
   await new Promise(resolve=>setImmediate(resolve));
  }
  now=end;
 };
 return {game,server,run};
}

test('[L8] przy ścianie idzie najwyżej jedno kontrolne żądanie na 2 sekundy',async()=>{
 const {game,server,run}=walker(0);
 game.hold(-1);
 await run(20000);
 assert.ok(server.requests>=9&&server.requests<=11,'żądań w 20 s: '+server.requests);
});

test('[L8] pozycja zmieniona na serwerze dochodzi z kontrolnym żądaniem i postać wraca do ściany',async()=>{
 const {game,server,run}=walker(0);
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
 const {game,server,run}=walker(88);
 game.hold(-1);
 await run(3000);
 assert.equal(game.position().x,server.position.x);
 assert.ok(Math.abs(server.position.x-8.25)<1e-6,'x='+server.position.x);
});
