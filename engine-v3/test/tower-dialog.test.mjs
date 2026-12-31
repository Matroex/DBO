// Okna wspinaczki i minigry Kaio: prawdziwe moduły z przeglądarki na atrapie DOM, z ręcznie sterowanym czasem.
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Jak trasa serwera: /tower-physics.mjs to plik walki.
registerHooks({resolve:(specifier,context,next)=>next(specifier==='./tower-physics.mjs'?'../battle/tower-climb.mjs':specifier,context)});
const {openTowerDialog}=await import('../src/client/tower-dialog.mjs');
const {openKaioDialog}=await import('../src/client/kaio-dialog.mjs');
const {initialTowerState,advanceTower}=await import('../src/battle/tower-climb.mjs');
const {initialKaioState,advanceKaio}=await import('../src/battle/kaio-game.mjs');

// Płótno zapisuje tylko przesunięcia: po nich widać, czy postać, zwierzak i ptaki się ruszają.
let moves=[];
const nothing=()=>{},gradient={addColorStop:nothing};
const ctx=new Proxy({},{get:(_,name)=>name==='translate'?(x,y)=>{moves.push([x,y]);}:/Gradient$/.test(String(name))?()=>gradient:nothing,set:()=>true});
function element(){
 const found=new Map(),listeners={};
 return {style:{},dataset:{},hidden:false,textContent:'',listeners,
  setAttribute:nothing,showModal:nothing,remove:nothing,append:nothing,focus:nothing,
  addEventListener:(type,listener)=>{listeners[type]=listener;},
  getContext:()=>ctx,
  querySelector(selector){if(!found.has(selector))found.set(selector,element());return found.get(selector);},
  querySelectorAll:()=>[]};
}

async function open(t,openDialog,api,options){
 t.mock.timers.enable({apis:['setInterval']});
 let dialog,frame,now=1000;
 const fake={window:{addEventListener:nothing,removeEventListener:nothing},document:{createElement:()=>dialog=element(),body:{append:nothing}},
  Image:class{},requestAnimationFrame:callback=>{frame=callback;return 1;},cancelAnimationFrame:nothing};
 Object.assign(globalThis,fake);
 t.after(()=>{for(const name of Object.keys(fake))delete globalThis[name];});
 await openDialog(api,options);
 return {
  status:()=>dialog.querySelector('[role=status]').textContent,
  press:key=>dialog.listeners.keydown({key,preventDefault:nothing,stopPropagation:nothing}),
  // Klatka co 16 ms razem z zegarem wysyłki; zwraca to, co ostatnia klatka przesunęła.
  async run(ms){
   for(let passed=0;passed<ms;passed+=16){
    now+=16;moves=[];frame(now);t.mock.timers.tick(16);await new Promise(setImmediate);
   }
   return moves;
  }
 };
}

// Serwer, który liczy te same kroki, ale pierwszą paczkę trzyma do release().
function server(initial,advance){
 const sent=[];let release,state=initial;
 return {
  sent,release:()=>release(),
  start:async()=>({session:{sessionId:'s',state}}),
  tick:async(c,q,e,s,tick,inputs)=>{
   sent.push(inputs.length);
   if(sent.length===1)await new Promise(resolve=>{release=resolve;});
   state=inputs.reduce(advance,state);
   return {session:{sessionId:'s',state}};
  }
 };
}

const windows=[
 {name:'wspinaczka',openDialog:openTowerDialog,advance:advanceTower,initial:initialTowerState(),key:'d',api:s=>({climbStart:s.start,climbTick:s.tick}),options:{}},
 {name:'minigra Kaio',openDialog:openKaioDialog,advance:advanceKaio,initial:initialKaioState('catch-monkey',{seconds:90,speed:100},7),key:'d',api:s=>({gameStart:s.start,gameTick:s.tick}),options:{kind:'catch-monkey'}}
];
for(const w of windows)test('[T-056] '+w.name+': wysyłka co sekundę, przy zawieszonym żądaniu napis i nieruchomy obraz, potem dalej bez przewijania',async t=>{
 const fake=server(w.initial,w.advance);
 const page=await open(t,w.openDialog,w.api(fake),{characterId:'c',questId:'q',expectedStep:0,...w.options});
 page.press(w.key);
 await page.run(960);
 assert.deepEqual(fake.sent,[],'przed upływem sekundy nic nie idzie');
 await page.run(64);
 assert.equal(fake.sent.length,1,'po sekundzie idzie pierwsza paczka');
 // Kolejka (100 ticków po 40 ms) zapełnia się po ok. 4 s.
 await page.run(5000);
 assert.equal(page.status(),'Czekam na serwer…');
 const still=await page.run(16);
 for(let i=0;i<6;i++)assert.deepEqual(await page.run(16),still,'obraz drży w czasie czekania');
 fake.release();
 await page.run(1024);
 assert.notEqual(page.status(),'Czekam na serwer…');
 // Po sekundzie od odpowiedzi idzie reszta kolejki i tylko bieżące kroki, bez nadrabiania czekania.
 assert.ok(fake.sent[1]<=100,'druga paczka: '+fake.sent[1]);
 await page.run(1008);
 assert.ok(fake.sent[2]<=27,'trzecia paczka: '+fake.sent[2]);
});
