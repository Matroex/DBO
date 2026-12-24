import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Stół z public/ na udawanym DOM-ie: moduły przeglądarkowe zastępują zaślepki, a animacje tylko notują wywołania.
const stubs={
 '/card-view.mjs':'export const abilityList=()=>document.createElement("ul");export const cardTile=()=>{const tile=document.createElement("div"),cost=document.createElement("span");cost.className="dbo-card-cost";tile.append(cost);return tile;};',
 '/confirm-click.mjs':'export const confirmClick=()=>true;',
 '/card-fx.mjs':'export const createCardFx=()=>({snapshot:()=>null,play:async()=>{globalThis.fxCalls.push("play");},skip:()=>{globalThis.fxCalls.push("skip");}});',
};
registerHooks({resolve:(specifier,context,next)=>specifier in stubs?{url:'data:text/javascript,'+encodeURIComponent(stubs[specifier]),shortCircuit:true}:next(specifier,context)});

class Fake{
 constructor(){this.className='';this.children=[];this.dataset={};this.style={};this.hidden=false;this.scrollLeft=0;this.classList={add(){},remove(){}};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(name,value){if(name==='aria-label')this.ariaLabel=value;}
 showModal(){this.open=true;}
 close(){this.open=false;}
 remove(){this.removed=true;}
 cloneNode(){return new Fake();}
 getBoundingClientRect(){return {x:0,y:0,width:60,height:80};}
 all(){return this.children.filter(c=>c instanceof Fake).flatMap(c=>[c,...c.all()]);}
 querySelector(selector){return selector.startsWith('.')?this.all().find(n=>n.className.split(' ').includes(selector.slice(1)))??null:null;}
 querySelectorAll(){return [];}
}

const state=(version,{events=[],myTurn=true}={})=>{
 const side={name:'B',field:[],shields:[],grave:[],mana:[],deck:30};
 return {enabled:true,queued:false,invites:[],sent:null,game:{id:'g',version,ranked:false,remainingMs:1000,winner:null,myTurn,waiting:false,mulligan:null,choice:null,
  me:{...side,hand:[{u:1,card:'k',cost:1},{u:2,card:'k',cost:1}]},opponent:{...side,hand:0},cards:{k:{name:'K',color:'red'}},log:[],events,moves:{end:true,charge:[1,2],play:[],attack:[]}}};
};
const settle=()=>new Promise(setImmediate);

// Otwarty stół z pierwszym stanem partii; `api` można podmienić przed ruchem.
async function openTable(t,api){
 t.mock.timers.enable({apis:['setTimeout','setInterval']});
 const listeners={},sent=[],body=new Fake(),play=new Fake();
 globalThis.document={createElement:()=>new Fake(),body,elementFromPoint:()=>({closest:s=>s==='[data-zone]'?{dataset:{zone:'me:mana'}}:null})};
 globalThis.HTMLButtonElement=class{};
 globalThis.addEventListener=(type,fn)=>{(listeners[type]??=new Set()).add(fn);};
 globalThis.removeEventListener=(type,fn)=>{listeners[type]?.delete(fn);};
 globalThis.fxCalls=[];
 t.after(()=>{for(const key of ['document','HTMLButtonElement','addEventListener','removeEventListener','fxCalls'])delete globalThis[key];});
 const calls={cards:async()=>({enabled:true,decks:[]}),cardGame:async()=>state(1),playCards:async(id,input)=>{sent.push(input);return state(2,{events:[{n:1,type:'turn',mine:false}],myTurn:false});},...api};
 const {initCardTable}=await import('../public/card-table.mjs');
 const root={hidden:false,querySelector:id=>id==='#cardsPlay'?play:new Fake()};
 const table=initCardTable({root,api:calls,characterId:()=>'c',enabled:()=>true,open(){}});
 await table.tab('play');
 t.mock.timers.tick(1);await settle();
 return {
  play,body,sent,
  text:label=>play.all().find(n=>n.children.includes(label)),
  card:u=>play.all().find(n=>n.dataset.u===u),
  battle:()=>play.all().find(n=>n.className==='card-battle'),
  emit:(type,event)=>{for(const fn of [...listeners[type]??[]])fn({type,clientX:0,clientY:0,...event});},
 };
}

test('own move: the animation is not cancelled by a second redraw and the hand stays scrolled',async t=>{
 const table=await openTable(t);
 table.play.querySelector('.card-hand').scrollLeft=120;
 table.text('Zakończ turę').onclick();await settle();
 assert.equal(globalThis.fxCalls.at(-1),'play');
 assert.equal(table.play.querySelector('.card-hand').scrollLeft,120);
});

test('a poll answered after my move does not bring the old table back',async t=>{
 let late;
 let polls=0;
 const table=await openTable(t,{cardGame:()=>++polls===1?Promise.resolve(state(1)):new Promise(resolve=>{late=resolve;})});
 t.mock.timers.tick(1500);await settle();
 table.text('Zakończ turę').onclick();await settle();
 late(state(1));await settle();
 assert.ok(table.text('Tura przeciwnika'));
});

test('a second finger neither takes over nor finishes a drag',async t=>{
 const table=await openTable(t);
 table.card(1).onpointerdown({button:0,pointerId:1,clientX:0,clientY:0});
 table.card(2).onpointerdown({button:0,pointerId:2,clientX:0,clientY:0});
 table.emit('pointermove',{pointerId:1,clientY:-50});
 table.emit('pointermove',{pointerId:2,clientY:-90});
 table.emit('pointerup',{pointerId:2});
 assert.deepEqual(table.sent,[]);
 table.emit('pointerup',{pointerId:1});
 assert.deepEqual(table.sent.map(input=>input.move),[{type:'charge',card:1}]);
});

test('a drag taken over by scrolling drops the ghost without rebuilding the table',async t=>{
 const table=await openTable(t),shown=table.battle().children;
 table.card(1).onpointerdown({button:0,pointerId:1,clientX:0,clientY:0});
 table.emit('pointermove',{pointerId:1,clientX:20});
 table.emit('pointercancel',{pointerId:1});
 assert.equal(table.battle().children.at(-1).removed,true);
 assert.equal(table.battle().children,shown);
 assert.deepEqual(table.sent,[]);
});

test('the battle window can be folded and reopened without touching the game',async t=>{
 const table=await openTable(t);
 assert.equal(table.battle().open,true);
 let prevented=false;
 table.battle().oncancel({preventDefault:()=>{prevented=true;}});
 assert.deepEqual([prevented,table.battle().open,table.sent],[true,false,[]]);
 table.text('Wróć do walki').onclick();
 assert.equal(table.battle().open,true);
});

test('the graveyard window lists both players, last destroyed card first',async t=>{
 const view=state(1);
 view.game.me.grave=[{u:7,card:'k'},{u:8,card:'z'}];
 view.game.cards.z={name:'Z',color:'red'};
 const table=await openTable(t,{cardGame:async()=>view});
 table.play.all().find(n=>n.className.includes('card-grave')&&n.onclick&&!n.disabled).onclick();
 const graves=table.play.all().find(n=>n.className==='card-graves');
 assert.equal(graves.open,true);
 assert.deepEqual(graves.all().filter(n=>n.className==='card-piece').map(n=>n.ariaLabel),['Z','K']);
 assert.ok(graves.all().some(n=>n.children.includes('Cmentarz: B (0)')));
});
