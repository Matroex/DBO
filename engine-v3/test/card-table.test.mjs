import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Stół z public/ na udawanym DOM-ie: moduły przeglądarkowe zastępują zaślepki, a animacje tylko notują wywołania.
const stubs={
 '/card-view.mjs':'export const cardTile=()=>document.createElement("div");',
 '/confirm-click.mjs':'export const confirmClick=()=>true;',
 '/card-fx.mjs':'export const createCardFx=()=>({snapshot:()=>null,play:async()=>{globalThis.fxCalls.push("play");},skip:()=>{globalThis.fxCalls.push("skip");}});',
};
registerHooks({resolve:(specifier,context,next)=>specifier in stubs?{url:'data:text/javascript,'+encodeURIComponent(stubs[specifier]),shortCircuit:true}:next(specifier,context)});

class Fake{
 constructor(){this.className='';this.children=[];this.dataset={};this.style={};this.hidden=false;this.scrollLeft=0;this.classList={add(){}};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(){}
 showModal(){this.open=true;}
 close(){this.open=false;}
 all(){return this.children.filter(c=>c instanceof Fake).flatMap(c=>[c,...c.all()]);}
 querySelector(selector){return selector.startsWith('.')?this.all().find(n=>n.className.split(' ').includes(selector.slice(1)))??null:null;}
 querySelectorAll(){return [];}
}

test('own move: the animation is not cancelled by a second redraw and the hand stays scrolled',async t=>{
 t.mock.timers.enable({apis:['setTimeout','setInterval']});
 globalThis.document={createElement:()=>new Fake(),body:new Fake()};
 globalThis.HTMLButtonElement=class{};
 globalThis.fxCalls=[];
 t.after(()=>{delete globalThis.document;delete globalThis.HTMLButtonElement;delete globalThis.fxCalls;});
 const side={name:'B',hand:[],field:[],shields:[],grave:[],mana:[],deck:30};
 const state=(version,events)=>({enabled:true,queued:false,invites:[],sent:null,game:{id:'g',version,ranked:false,remainingMs:1000,winner:null,myTurn:true,waiting:false,mulligan:null,choice:null,
  me:side,opponent:{...side,hand:0},cards:{},log:[],events,moves:{end:true,charge:[],play:[],attack:[]}}});
 const play=new Fake(),root={hidden:false,querySelector:id=>id==='#cardsPlay'?play:new Fake()};
 const api={cards:async()=>({enabled:true,decks:[]}),cardGame:async()=>state(1,[]),playCards:async()=>state(2,[{n:1,type:'turn',mine:false}])};
 const {initCardTable}=await import('../public/card-table.mjs');
 const table=initCardTable({root,api,characterId:()=>'c',enabled:()=>true,open(){}});
 const settle=()=>new Promise(setImmediate);
 await table.tab('play');
 t.mock.timers.tick(1);await settle();
 play.querySelector('.card-hand').scrollLeft=120;
 play.all().find(n=>n.children.includes('Zakończ turę')).onclick();await settle();
 assert.equal(globalThis.fxCalls.at(-1),'play');
 assert.equal(play.querySelector('.card-hand').scrollLeft,120);
});
