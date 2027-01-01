import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {initialTowerState} from '../src/battle/tower-climb.mjs';
import {initialKaioState} from '../src/battle/kaio-game.mjs';

// [T-056] testy sesji przechodziły, gdy okna jej nie używały. Te uruchamiają okna na atrapie strony.
// Serwer gry podaje fizykę wieży pod adresem obok okna, więc Node potrzebuje tego samego przekierowania.
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(specifier,context,next){
 return next(specifier==='./tower-physics.mjs'?new URL('../battle/tower-climb.mjs',context.parentURL).href:specifier,context);
}`));

// Rysowanie nas nie obchodzi: płótno przyjmuje każde wywołanie.
const canvas=new Proxy(function(){},{get:(target,key)=>key===Symbol.toPrimitive?()=>0:canvas,apply:()=>canvas,set:()=>true});
function element(){
 const found=new Map();
 return {style:{},dataset:{},textContent:'',hidden:false,addEventListener(){},append(){},remove(){},showModal(){},focus(){},
  getContext:()=>canvas,querySelectorAll:()=>[],querySelector(selector){if(!found.has(selector))found.set(selector,element());return found.get(selector);}};
}

const windows={
 wieża:{module:()=>import('../src/client/tower-dialog.mjs'),open:'openTowerDialog',start:'climbStart',tick:'climbTick',state:initialTowerState(),options:{}},
 Kaio:{module:()=>import('../src/client/kaio-dialog.mjs'),open:'openKaioDialog',start:'gameStart',tick:'gameTick',
  state:initialKaioState('hit-grasshopper',{seconds:60,speed:100},1),options:{kind:'hit-grasshopper'}}
};

for(const [name,game] of Object.entries(windows))test('[T-056] okno '+name+': wysyłka co sekundę, a zawieszony serwer wstrzymuje grę bez nadrabiania',async t=>{
 let created,frame;
 const timers=[];
 Object.assign(globalThis,{Image:class{},document:{createElement:()=>created=element(),body:element()},
  window:{addEventListener(){},removeEventListener(){}},requestAnimationFrame:step=>{frame=step;return 1;},cancelAnimationFrame(){}});
 t.mock.method(globalThis,'setInterval',(step,ms)=>{timers.push({step,ms});return 0;});
 const sent=[];let release;
 const api={
  [game.start]:async()=>({session:{sessionId:'s',state:game.state}}),
  [game.tick]:async(c,q,e,s,tick,inputs)=>{
   sent.push(inputs.length);
   if(sent.length===1)await new Promise(resolve=>{release=resolve;});
   return {session:{sessionId:'s',state:{...game.state,tick:tick+inputs.length}}};
  }
 };
 const opened=await (await game.module())[game.open](api,{characterId:'c',questId:'q',expectedStep:0,...game.options});
 const status=()=>created.querySelector('[role=status]').textContent;
 let now=0;
 const play=frames=>{for(let i=0;i<frames;i++)frame(now+=100);};
 const answered=()=>new Promise(resolve=>setImmediate(resolve));

 assert.deepEqual(timers.map(timer=>timer.ms),[1000]);
 play(11);timers[0].step();
 assert.equal(sent.length,1);
 // Dziesięć sekund bez odpowiedzi.
 play(100);
 assert.equal(status(),'Czekam na serwer…');
 release();await answered();
 // Jedna klatka po odpowiedzi, nawet po 5 s w ukrytej karcie, to dwa lub trzy kroki po 40 ms, a nie przewinięcie zaległych sekund.
 frame(now+=5000);
 assert.notEqual(status(),'Czekam na serwer…');
 timers[0].step();await answered();
 const added=sent[1]-(100-sent[0]);
 assert.ok(added>=2&&added<=3,'kroki dodane po wznowieniu: '+added);
 opened.close();
});
