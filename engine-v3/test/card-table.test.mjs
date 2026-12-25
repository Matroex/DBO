import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Stół z public/ na udawanym DOM-ie: moduły przeglądarkowe zastępują zaślepki, a animacje tylko notują wywołania.
const stubs={
 '/card-view.mjs':'export const abilityList=()=>document.createElement("ul");export const cardTile=()=>{const tile=document.createElement("div"),cost=document.createElement("span");cost.className="dbo-card-cost";const name=document.createElement("span");name.className="dbo-card-name";const power=document.createElement("span");power.className="dbo-card-power";tile.offsetWidth=100;tile.append(cost,name,power);return tile;};',
 '/confirm-click.mjs':'export const confirmClick=()=>true;',
 '/card-fx.mjs':'export const createCardFx=()=>({snapshot:()=>null,play:async()=>{globalThis.fxCalls.push("play");},skip:()=>{globalThis.fxCalls.push("skip");}});',
};
registerHooks({resolve:(specifier,context,next)=>specifier in stubs?{url:'data:text/javascript,'+encodeURIComponent(stubs[specifier]),shortCircuit:true}:next(specifier,context)});

class Fake{
 constructor(){this.className='';this.children=[];this.dataset={};this.style={};this.hidden=false;this.scrollLeft=0;this.scrollTop=0;this.toggled={};this.marks=new Set();this.classList={add:name=>{this.marks.add(name);},remove:name=>{this.marks.delete(name);},toggle:(name,on)=>{this.toggled[name]=on;}};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(name,value){if(name==='aria-label')this.ariaLabel=value;}
 showModal(){this.open=true;}
 close(){this.open=false;}
 remove(){this.removed=true;}
 cloneNode(){return new Fake();}
 getBoundingClientRect(){return {x:0,y:0,width:60,height:80,bottom:80};}
 all(){return this.children.filter(c=>c instanceof Fake).flatMap(c=>[c,...c.all()]);}
 querySelector(selector){if(selector==='line')return new Fake();const [,key,value]=/^\[data-(u|zone)="(.*)"\]$/.exec(selector)??[];if(key)return this.all().find(n=>String(n.dataset[key])===value)??null;return selector.startsWith('.')?this.all().find(n=>n.className.split(' ').includes(selector.slice(1)))??null:null;}
 querySelectorAll(selector){return selector.startsWith('.')?this.all().filter(n=>n.className.split(' ').includes(selector.slice(1))):[];}
}

const state=(version,{events=[],myTurn=true}={})=>{
 const side={name:'B',field:[],shields:[],grave:[],mana:[],deck:30};
 return {enabled:true,queued:false,invites:[],sent:null,game:{id:'g',version,ranked:false,remainingMs:1000,winner:null,myTurn,waiting:false,mulligan:null,choice:null,
  me:{...side,hand:[{u:1,card:'k',cost:1},{u:2,card:'k',cost:1}]},opponent:{...side,hand:0},cards:{k:{name:'K',color:'red'}},log:[],events,moves:{end:true,charge:[1,2],play:[],attack:[]}}};
};
const settle=()=>new Promise(setImmediate);

// Otwarty stół z pierwszym stanem partii; `api` można podmienić przed ruchem.
async function openTable(t,api){
 t.mock.timers.enable({apis:['setTimeout','setInterval','Date']});
 const listeners={},sent=[],body=new Fake(),play=new Fake();
 globalThis.document={createElement:()=>new Fake(),createElementNS:()=>new Fake(),body,elementFromPoint:()=>({closest:s=>s==='[data-zone]'?{dataset:{zone:'me:mana'}}:null})};
 globalThis.HTMLButtonElement=Fake;
 globalThis.addEventListener=(type,fn)=>{(listeners[type]??=new Set()).add(fn);};
 globalThis.removeEventListener=(type,fn)=>{listeners[type]?.delete(fn);};
 globalThis.fxCalls=[];
 t.after(()=>{for(const key of ['document','HTMLButtonElement','addEventListener','removeEventListener','fxCalls'])delete globalThis[key];});
 const who={id:'c',on:true};
 const aims=[];
 const calls={cards:async()=>({enabled:true,decks:[]}),cardGame:async()=>state(1),playCards:async(id,input)=>{if(input.move?.type==='aim'){aims.push(input.move);return state(1);}sent.push(input);return state(2,{events:[{n:1,type:'turn',mine:false}],myTurn:false});},...api};
 const {initCardTable}=await import('../public/card-table.mjs');
 const root={hidden:false,querySelector:id=>id==='#cardsPlay'?play:new Fake()};
 const table=initCardTable({root,api:calls,characterId:()=>who.id,enabled:()=>who.on,open(){}});
 await table.tab('play');
 t.mock.timers.tick(1);await settle();
 // Guzik akcji ignoruje kliknięcia tuż po zmianie napisu.
 t.mock.timers.tick(600);
 return {
  play,body,sent,who,root,aims,
  arrows:()=>play.all().find(n=>n.dataset.aim)?.innerHTML??'',
  text:label=>play.all().find(n=>n.children.includes(label)),
  card:u=>play.all().find(n=>n.dataset.u===u),
  battle:()=>play.all().find(n=>n.className==='card-battle'),
  emit:(type,event)=>{for(const fn of [...listeners[type]??[]])fn({type,clientX:0,clientY:0,...event});},
 };
}

test('own move: the animation is not cancelled by a second redraw',async t=>{
 const table=await openTable(t);
 table.text('Koniec tury').onclick();await settle();
 assert.equal(globalThis.fxCalls.at(-1),'play');
});

test('a poll answered after my move does not bring the old table back',async t=>{
 let late;
 let polls=0;
 const table=await openTable(t,{cardGame:()=>++polls===1?Promise.resolve(state(1)):new Promise(resolve=>{late=resolve;})});
 t.mock.timers.tick(1500);await settle();
 table.text('Koniec tury').onclick();await settle();
 late(state(1));await settle();
 assert.ok(table.text('Tura przeciw\u00adnika'));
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

const openGraves=async t=>{
 const view=state(1);
 view.game.me.grave=[{u:7,card:'k'}];
 let polls=0;
 // Pierwsza odpowiedź daje partię; dla innej postaci serwer jeszcze nie odpowiedział.
 const table=await openTable(t,{cardGame:id=>id==='c'?Promise.resolve(++polls>2?structuredClone({...view,game:{...view.game,version:polls}}):view):new Promise(()=>{})});
 table.play.all().find(n=>n.className.includes('card-grave')&&n.onclick&&!n.disabled).onclick();
 table.graves=table.play.all().find(n=>n.className==='card-graves');
 assert.deepEqual([table.battle().open,table.graves.open],[true,true]);
 return table;
};
for(const [name,leave] of [
 ['the page is left',table=>{table.root.hidden=true;}],
 ['the character changes',table=>{table.who.id='other';}],
 ['cards are switched off',table=>{table.who.on=false;}],
])test('the battle and graveyard windows close when '+name,async t=>{
 const table=await openGraves(t);
 leave(table);
 t.mock.timers.tick(1500);await settle();
 assert.deepEqual([table.battle().open,table.graves.open],[false,false]);
});

test('a new game state rebuilds the graveyard window only when a graveyard changed',async t=>{
 const table=await openGraves(t),shown=table.graves.children;
 for(let i=0;i<3;i++){t.mock.timers.tick(1500);await settle();}
 assert.equal(table.graves.children,shown);
});

test('a folded window still shows whose turn it is and the time left',async t=>{
 const table=await openTable(t);
 table.battle().oncancel({preventDefault(){}});
 const panel=table.play.children[0];
 assert.ok(panel.all().some(n=>n.children.includes('Twoja tura')));
 assert.equal(panel.querySelector('.card-clock').textContent,'1 s');
});

const action=table=>table.play.all().find(n=>n.className.startsWith('card-action'));
const open=(t,change)=>{const view=state(1);change(view.game);return openTable(t,{cardGame:async()=>view});};

test('the round button ends the turn, dimmed while a move is left and glowing when none is',async t=>{
 const busy=await openTable(t);
 assert.deepEqual([action(busy).children[0],action(busy).className,action(busy).disabled],['Koniec tury','card-action is-idle',false]);
});
test('the round button glows when there is nothing else to do',async t=>{
 const table=await open(t,game=>{game.moves.charge=[];});
 assert.equal(action(table).className,'card-action is-done');
 action(table).onclick();await settle();
 assert.deepEqual(table.sent.map(input=>input.move),[{type:'end'}]);
});
for(const [kind,label] of [['block','Nie blokuj'],['use','Nie używaj']])test('the round button declines a '+kind+' choice with „'+label+'”',async t=>{
 const table=await open(t,game=>{game.myTurn=false;game.choice={kind,question:7,title:'?',min:0,max:1,items:[{id:1,card:'k'}]};});
 assert.equal(action(table).children[0],label);
 action(table).onclick();await settle();
 assert.deepEqual(table.sent.map(input=>input.move),[{type:'pick',ids:[],question:7}]);
});

test('a finger sliding sideways pulls out the next card, and dragging it up plays that one',async t=>{
 const table=await openTable(t);
 const second=table.card(2);
 second.getBoundingClientRect=()=>({x:60,y:0,width:60,height:80});
 table.card(1).onpointerdown({button:0,pointerId:1,pointerType:'touch',clientX:10,clientY:200});
 table.emit('pointermove',{pointerId:1,clientX:70,clientY:195});
 table.emit('pointermove',{pointerId:1,clientX:70,clientY:100});
 table.emit('pointerup',{pointerId:1});
 assert.deepEqual(table.sent.map(input=>input.move),[{type:'charge',card:2}]);
});

const choose=(kind,version,extra={})=>{const view=state(version);Object.assign(view.game,{myTurn:false,choice:{kind,title:'?',min:0,max:1,items:[{id:1,card:'k'}]}},extra);return view;};

test('the second click of a double click does not reach the choice that just appeared',async t=>{
 const sent=[];
 const table=await openTable(t,{cardGame:async()=>choose('block',1),playCards:async(id,input)=>{sent.push(input);return choose('use',2);}});
 action(table).onclick();await settle();
 assert.equal(action(table).children[0],'Nie używaj');
 action(table).onclick();await settle();
 assert.equal(sent.length,1);
 t.mock.timers.tick(500);
 action(table).onclick();await settle();
 assert.equal(sent.length,2);
});

test('the round button is off while the number of picked cards is outside the limits',async t=>{
 const table=await open(t,game=>{game.choice={title:'?',min:1,max:1,items:[{id:1,card:'k'},{id:2,card:'k'}]};});
 assert.equal(action(table).disabled,true);
 action(table).onclick();await settle();
 assert.deepEqual(table.sent,[]);
});

for(const [label,change] of [['Tura przeciw\u00adnika',game=>{game.myTurn=false;}],['Czekaj',game=>{game.waiting=true;}]])
 test('the round button shows „'+label+'” and does nothing',async t=>{
  const table=await open(t,change);
  assert.deepEqual([action(table).children[0],action(table).disabled],[label,true]);
  action(table).onclick();await settle();
  assert.deepEqual(table.sent,[]);
 });

const attacking=targets=>game=>{
 game.me.field=[{u:5,card:'k',tapped:false,power:1,keywords:[],under:0}];
 game.moves.attack=[{u:5,targets}];
};

test('the round button attacks the player with the selected warrior',async t=>{
 const table=await open(t,attacking(['player']));
 table.card(5).onclick();await settle();t.mock.timers.tick(500);
 assert.equal(action(table).children[0],'Atakuj');
 action(table).onclick();await settle();
 assert.deepEqual(table.sent.map(input=>input.move),[{type:'attack',attacker:5,target:'player'}]);
});

test('a warrior waiting for its target cannot be mistaken for ending the turn',async t=>{
 const table=await open(t,attacking([9]));
 table.card(5).onclick();t.mock.timers.tick(500);
 assert.equal(action(table).disabled,true);
});

test('a finger dragging up a card that cannot be played moves nothing',async t=>{
 const table=await open(t,game=>{game.moves.charge=[1];});
 table.card(2).onpointerdown({button:0,pointerId:1,pointerType:'touch',clientX:0,clientY:200});
 table.emit('pointermove',{pointerId:1,clientX:0,clientY:100});
 assert.ok(!table.battle().children.some(n=>n.className?.includes('card-ghost')));
 table.emit('pointerup',{pointerId:1});
 assert.deepEqual(table.sent,[]);
});

test('the pulled-out card goes back when the mouse leaves upwards or the focus leaves the hand',async t=>{
 const table=await openTable(t),hand=table.play.querySelector('.card-hand');
 hand.getBoundingClientRect=()=>({x:0,y:500,width:60,height:80});
 table.card(1).onfocus();
 assert.equal(table.card(1).toggled['is-raised'],true);
 hand.onpointermove({pointerType:'mouse',clientX:0,clientY:400});
 assert.equal(table.card(1).toggled['is-raised'],false);
 table.card(1).onfocus();
 hand.onfocusout({relatedTarget:{closest:()=>null}});
 assert.equal(table.card(1).toggled['is-raised'],false);
});

test('a new state of the same game keeps the card under the finger pulled out',async t=>{
 let version=0;
 const table=await openTable(t,{cardGame:async()=>state(++version)});
 table.card(1).onfocus();
 t.mock.timers.tick(1500);await settle();
 assert.ok(table.card(1).className.includes('is-raised'));
});

test('the round button is off when more cards are picked than allowed',async t=>{
 const table=await open(t,game=>{game.choice={title:'?',min:0,max:0,items:[{id:1,card:'k'}]};});
 table.play.all().find(n=>n.className==='card-choice').all().find(n=>n.onclick&&n.className.startsWith('card-piece')).onclick();
 assert.equal(action(table).disabled,true);
});

// [57i] Ręczne płacenie.
const paying=game=>{
 game.moves.charge=[];
 game.moves.play=[{u:1,pay:true}];
 game.me.mana=[{u:11,card:'k',tapped:false},{u:12,card:'k',tapped:false},{u:13,card:'k',tapped:true}];
};
const playIt=async(t,table)=>{table.card(1).onclick();t.mock.timers.tick(500);action(table).onclick();await settle();};

test('the clicked mana goes with the play in the order of clicking',async t=>{
 const table=await open(t,paying);
 // Zapłacona karta tylko pokazuje opis, nie da się jej wybrać.
 table.card(13).onclick();
 table.card(12).onclick();table.card(11).onclick();
 await playIt(t,table);
 assert.deepEqual(table.sent.map(input=>input.move),[{type:'play',card:1,mana:[12,11]}]);
});

test('a second click takes a mana card back',async t=>{
 const table=await open(t,paying);
 table.card(12).onclick();table.card(11).onclick();table.card(12).onclick();
 await playIt(t,table);
 assert.deepEqual(table.sent[0].move.mana,[11]);
});

test('a refused payment shows the reason for three seconds and keeps the chosen mana',async t=>{
 const view=state(1);paying(view.game);
 const sent=[];
 const table=await openTable(t,{cardGame:async()=>view,playCards:async(id,input)=>{sent.push(input);return {...view,rejected:'mana_short'};}});
 table.card(11).onclick();
 await playIt(t,table);
 const warning=table.battle().children.find(n=>n.textContent==='Za mało many');
 assert.equal(warning.hidden,false);
 t.mock.timers.tick(3000);
 assert.equal(warning.hidden,true);
 await playIt(t,table);
 assert.deepEqual(sent[1].move.mana,[11]);
});

test('the round button cannot end the turn while an evolution waits for its warrior',async t=>{
 const table=await open(t,game=>{game.moves.charge=[];game.moves.play=[{u:1,targets:[9],pay:true}];});
 table.card(1).onclick();t.mock.timers.tick(500);
 assert.equal(action(table).children[0],'Ewoluuj');
 action(table).onclick();t.mock.timers.tick(500);
 assert.deepEqual([action(table).children[0],action(table).disabled],['Koniec tury',true]);
});

// Po zaznaczeniu many 11 i 12 przychodzi nowy stan; co z niej jedzie z następnym zagraniem?
async function afterNewState(t,change){
 let version=1;const views=[state(1)];paying(views[0].game);
 const table=await openTable(t,{cardGame:async()=>views.at(-1)});
 table.card(11).onclick();table.card(12).onclick();
 const push=async edit=>{const next=state(++version);paying(next.game);edit?.(next.game);views.push(next);t.mock.timers.tick(1500);await settle();};
 await change(push);
 await playIt(t,table);
 return table.sent.at(-1).move.mana;
}
for(const [name,change,kept] of [
 ['another state of my turn keeps the chosen mana',push=>push(),[11,12]],
 ['after paying, the mana left untapped is deselected too',async push=>{await push(game=>{game.me.mana[0].tapped=true;});},[]],
 ['mana chosen before the opponent turn is forgotten',async push=>{await push(game=>{game.myTurn=false;});await push();},[]],
 ['a chosen card that left the mana zone is dropped',async push=>{await push(game=>{game.me.mana.shift();});await push();},[12]],
 ['a new game starts with nothing chosen',push=>push(game=>{game.id='h';}),[]],
])test(name,async t=>{
 assert.deepEqual(await afterNewState(t,change),kept);
});

for(const [name,leave] of [
 ['switching to a character without a game',async(table)=>{table.who.id='other';}],
 ['cards switched off and on again',async(table,t,set)=>{set({enabled:false});t.mock.timers.tick(8000);await settle();}],
])test('chosen mana does not break the lobby after '+name,async t=>{
 const view=state(1);paying(view.game);
 let answer=view;
 const lobby={enabled:true,game:null,queued:false,invites:[],sent:null};
 const table=await openTable(t,{cardGame:async id=>id==='c'?answer:lobby});
 table.card(11).onclick();
 await leave(table,t,next=>{answer=next;});
 t.mock.timers.tick(1500);await settle();
 answer=lobby;t.mock.timers.tick(8000);await settle();
 assert.ok(table.text('Gra rankingowa'));
});

for(const [name,change] of [
 ['on the opponent turn',game=>{game.myTurn=false;}],
 ['while the opponent is choosing',game=>{game.waiting=true;}],
 ['during a choice',game=>{game.choice={title:'?',min:0,max:1,items:[{id:1,card:'k'}]};}],
 ['during the mulligan',game=>{game.mulligan={done:false,opponentDone:false};}],
 ['after the game',game=>{game.winner='me';}],
])test('mana cannot be chosen '+name,async t=>{
 const table=await open(t,game=>{paying(game);change(game);});
 table.card(11).onclick();
 assert.ok(!table.card(11).className.includes('is-selected'));
});

test('a card dropped on the stack of chosen mana stays in hand',async t=>{
 const table=await openTable(t);
 globalThis.document.elementFromPoint=()=>({closest:s=>s==='.card-stack'?{}:s==='[data-zone]'?{dataset:{zone:'me:mana'}}:null});
 table.card(1).onpointerdown({button:0,pointerId:1,clientX:0,clientY:0});
 table.emit('pointermove',{pointerId:1,clientY:-50});
 table.emit('pointerup',{pointerId:1});
 assert.deepEqual(table.sent,[]);
});

test('an unknown refusal from the server still says something',async t=>{
 const table=await openTable(t,{playCards:async()=>({...state(1),rejected:'brand_new_code'})});
 action(table).onclick();await settle();
 assert.ok(table.text('Ten ruch jest teraz niedozwolony.'));
});

test('the opponent mana cannot be chosen to pay with',async t=>{
 const table=await open(t,game=>{paying(game);game.opponent.mana=[{u:21,card:'k',tapped:false}];});
 table.card(21).onclick();
 await playIt(t,table);
 assert.deepEqual(table.sent[0].move.mana,[]);
});

test('my mana lies upside down, the opponent mana faces me upright',async t=>{
 const table=await openTable(t);
 const turn=zone=>table.play.all().find(n=>n.dataset.zone===zone).dataset.turn;
 assert.deepEqual([turn('me:mana'),turn('opp:mana')],['180','0']);
});

test('a card dropped on the action button stays in hand',async t=>{
 const table=await open(t,game=>{game.moves.play=[{u:1}];});
 globalThis.document.elementFromPoint=()=>({closest:s=>s==='.card-action'?{}:s==='[data-zone]'?{dataset:{zone:'me:field'}}:null});
 table.card(1).onpointerdown({button:0,pointerId:1,clientX:0,clientY:0});
 table.emit('pointermove',{pointerId:1,clientY:-50});
 table.emit('pointerup',{pointerId:1});
 assert.deepEqual(table.sent,[]);
});

test('the table scrolls to my mana once the mulligan is over, and only once',async t=>{
 let view=state(1);view.game.mulligan={done:false,opponentDone:false};
 const table=await openTable(t,{cardGame:async()=>view});
 const next=async version=>{view=state(version);t.mock.timers.tick(1500);await settle();};
 assert.equal(table.battle().scrollTop,0);
 await next(2);
 assert.equal(table.battle().scrollTop,80);
 await next(3);
 assert.equal(table.battle().scrollTop,80);
});

// Udawana karta ma 100 px, a jej widoczna część w ręce 60 px.
test('the name of an overlapped hand card is narrowed to the visible part',async t=>{
 const table=await openTable(t);
 const name=()=>table.card(1).all().find(n=>n.className==='dbo-card-name').style.cssText;
 assert.equal(name(),'--cut:41px');
 table.card(1).getBoundingClientRect=()=>({x:0,y:0,width:100,height:80,bottom:80});
 table.emit('resize');
 assert.equal(name(),'--cut:1px');
});

test('reopening the folded window narrows the hand names again',async t=>{
 let view=state(1);
 const table=await openTable(t,{cardGame:async()=>view});
 table.battle().oncancel({preventDefault(){}});
 view=state(2);t.mock.timers.tick(1500);await settle();
 const card=table.card(1);
 card.getBoundingClientRect=()=>({x:0,y:0,width:30,height:80,bottom:80});
 table.text('Wróć do walki').onclick();
 assert.equal(card.all().find(n=>n.className==='dbo-card-name').style.cssText,'--cut:71px');
});

// [57j] Strzałki, blok i Shield Trigger.
const shields=[{u:31},{u:32},{u:33}];
const atShields=(breaks=1)=>game=>{attacking(['player',9])(game);game.moves.attack[0].breaks=breaks;game.opponent.shields=structuredClone(shields);game.opponent.field=[{u:9,card:'k',tapped:true,power:1,keywords:[],under:0}];};
const press=async(t,table)=>{await settle();t.mock.timers.tick(500);action(table).onclick();await settle();};

test('a target is only pointed at until the button says „Atakuj”',async t=>{
 const table=await open(t,atShields());
 table.card(5).onclick();
 assert.deepEqual([action(table).children[0],action(table).disabled],['Atakuj',true]);
 table.card(9).onclick();await settle();
 assert.deepEqual(table.sent,[]);
 assert.ok(table.card(9).marks.has('is-aimed'));
 assert.match(table.arrows(),/<line /);
 assert.deepEqual(table.aims,[{type:'aim',attacker:5,target:9,shields:[]}]);
 await press(t,table);
 assert.deepEqual(table.sent.map(input=>input.move),[{type:'attack',attacker:5,target:9}]);
});

for(const [breaks,clicks,chosen] of [[1,[31,33],[33]],[2,[31,33],[31,33]],[2,[31,32,33],[32,33]],[3,[31,32,31],[32]]])
 test('shield arrows: a '+breaks+'-shield breaker clicking '+clicks.join(', ')+' keeps '+chosen.join(', '),async t=>{
  const table=await open(t,atShields(breaks));
  table.card(5).onclick();
  for(const u of clicks)table.card(u).onclick();
  assert.equal(table.arrows().split('<line ').length-1,chosen.length);
  await press(t,table);
  assert.deepEqual(table.sent.map(input=>input.move),[{type:'attack',attacker:5,target:'player',shields:chosen}]);
 });

test('taking the only arrow back turns the attack button off and tells the opponent',async t=>{
 const table=await open(t,atShields());
 table.card(5).onclick();table.card(31).onclick();table.card(31).onclick();await settle();
 assert.equal(action(table).disabled,true);
 assert.deepEqual(table.aims.at(-1),{type:'aim'});
});

test('dragging an arrow onto a shield points at it without attacking',async t=>{
 const table=await open(t,atShields());
 globalThis.document.elementFromPoint=()=>({closest:s=>s==='[data-u]'?{dataset:{u:'32'}}:null});
 table.card(5).onpointerdown({button:0,pointerId:1,clientX:0,clientY:0});
 table.emit('pointermove',{pointerId:1,clientY:-50});
 table.emit('pointerup',{pointerId:1});await settle();
 assert.deepEqual(table.sent,[]);
 assert.deepEqual(table.aims.at(-1),{type:'aim',attacker:5,target:'player',shields:[32]});
 assert.ok(table.card(32).marks.has('is-aimed'));
});

test('the arrow of an attacker follows the mouse until a target is picked',async t=>{
 const table=await open(t,atShields());
 table.card(5).onclick();
 assert.equal(table.arrows(),'');
 table.emit('pointermove',{pointerType:'mouse',clientX:100,clientY:120});
 assert.match(table.arrows(),/x2="100" y2="120"/);
});

test('the opponent aim is drawn live, and drawn again after the folded window opens',async t=>{
 let aim=null,version=1;
 const view=()=>{const next=state(version);next.game.myTurn=false;next.game.aim=aim;next.game.me.shields=structuredClone(shields);next.game.opponent.field=[{u:9,card:'k',tapped:false,power:1,keywords:[],under:0}];return next;};
 const table=await openTable(t,{cardGame:async()=>view()});
 const shown=table.battle().children;
 table.battle().oncancel({preventDefault(){}});
 aim={u:9,target:'player',shields:[32]};t.mock.timers.tick(1000);await settle();
 // Samo celowanie nie przebudowuje stołu.
 assert.equal(table.battle().children,shown);
 assert.equal(table.arrows(),'');
 table.text('Wróć do walki').onclick();
 assert.match(table.arrows(),/<line /);
 assert.ok(table.card(32).marks.has('is-aimed'));
});

const blocking=game=>{game.myTurn=false;game.attack={u:9,target:'player',shields:[]};game.me.shields=[{u:31}];
 game.me.field=[{u:5,card:'k',tapped:false,power:1,keywords:['B'],under:0}];game.opponent.field=[{u:9,card:'k',tapped:true,power:1,keywords:[],under:0}];
 game.choice={kind:'block',question:7,title:'K atakuje. Blokujesz?',min:0,max:1,items:[{id:5,card:'k'}]};};
test('the blocker is picked on the field and the button counts down to „Blokuj”',async t=>{
 const table=await open(t,blocking);
 assert.ok(table.text('K atakuje. Blokujesz?'));
 assert.match(table.arrows(),/<line /);
 assert.equal(action(table).children[0],'Nie blokuj');
 assert.equal(action(table).querySelector('.card-clock').textContent,'1 s');
 table.card(5).onclick();
 assert.equal(action(table).children[0],'Blokuj');
 await press(t,table);
 assert.deepEqual(table.sent.map(input=>input.move),[{type:'pick',ids:[5],question:7}]);
});

test('a shield trigger stands above the table, not in the hand, and is used only after clicking it',async t=>{
 const table=await open(t,game=>{game.myTurn=false;game.triggers=[1];game.choice={kind:'use',question:7,title:'?',min:0,max:1,items:[{id:1,card:'k'}]};});
 const trigger=()=>table.battle().children.find(n=>n.className==='card-trigger');
 assert.ok(trigger());
 assert.deepEqual(table.play.querySelector('.card-hand').children.map(n=>n.dataset.u),[2]);
 assert.equal(action(table).children[0],'Nie używaj');
 trigger().all().find(n=>n.dataset.u===1).onclick();
 assert.equal(action(table).children[0],'Użyj');
 await press(t,table);
 assert.deepEqual(table.sent.map(input=>input.move),[{type:'pick',ids:[1],question:7}]);
});

test('the attack waits for the last aim to reach the server, so it cannot overtake it',async t=>{
 const order=[];let release;
 const view=state(1);atShields()(view.game);
 const table=await openTable(t,{cardGame:async()=>view,playCards:async(id,input)=>{if(input.move.type==='aim')await new Promise(resolve=>{release=resolve;});order.push(input.move.type);return view;}});
 table.card(5).onclick();table.card(9).onclick();
 await press(t,table);
 assert.deepEqual(order,[]);
 release();await settle();
 assert.deepEqual(order,['aim','attack']);
});

test('„Atakuj” that has just come alive ignores the second click of a double click',async t=>{
 const table=await open(t,atShields());
 table.card(5).onclick();await settle();t.mock.timers.tick(600);
 table.card(9).onclick();await settle();
 action(table).onclick();await settle();
 assert.deepEqual(table.sent,[]);
});

test('the current power of a warrior is written in the power field of its card',async t=>{
 const table=await open(t,game=>{game.me.field=[{u:5,card:'k',tapped:false,power:15000,keywords:[],under:1}];});
 assert.equal(table.card(5).all().find(n=>n.className==='dbo-card-power').textContent,'15000');
 assert.ok(table.card(5).all().some(n=>n.className==='card-evolved'));
});

test('dropping an arrow again onto the same shield keeps it',async t=>{
 const table=await open(t,atShields());
 globalThis.document.elementFromPoint=()=>({closest:s=>s==='[data-u]'?{dataset:{u:'32'}}:null});
 for(const pointerId of [1,2]){
  table.card(5).onpointerdown({button:0,pointerId,clientX:0,clientY:0});
  table.emit('pointermove',{pointerId,clientY:-50});
  table.emit('pointerup',{pointerId});await settle();t.mock.timers.tick(1);
 }
 assert.deepEqual(table.aims.at(-1),{type:'aim',attacker:5,target:'player',shields:[32]});
});

test('a player without shields can be picked again after pointing at a warrior',async t=>{
 const table=await open(t,game=>{atShields()(game);game.opponent.shields=[];});
 table.card(5).onclick();
 table.card(9).onclick();
 table.text('Gracz').onclick();await press(t,table);
 assert.deepEqual(table.sent.map(input=>input.move),[{type:'attack',attacker:5,target:'player'}]);
});

test('the table is polled every second only while a game is on',async t=>{
 for(const [view,expected] of [[state(1),3],[{enabled:true,game:null,queued:true,invites:[],sent:null},2]]){
  await t.test(String(expected),async t=>{
   let polls=0;
   await openTable(t,{cardGame:async()=>{polls++;return view;}});
   polls=0;
   for(let i=0;i<6;i++){t.mock.timers.tick(500);await settle();}
   assert.equal(polls,expected);
  });
 }
});

test('the round button lights up for an attack only once it has a target',async t=>{
 const table=await open(t,attacking(['player']));
 table.card(5).onclick();await settle();
 assert.equal(action(table).dataset.art,'atak');
 t.mock.timers.reset();
 const aiming=await open(t,attacking([9]));
 aiming.card(5).onclick();await settle();
 assert.deepEqual([action(aiming).children[0],action(aiming).dataset.art],['Atakuj','przygaszony']);
});

test('the round button picks its picture by what it says',async t=>{
 const art=async change=>action(await open(t,change)).dataset.art;
 assert.equal(await art(()=>{}),'przygaszony');
 t.mock.timers.reset();
 assert.equal(await art(game=>{game.moves.charge=[];}),'gotowy');
 t.mock.timers.reset();
 assert.equal(await art(game=>{game.myTurn=false;}),'przygaszony');
 t.mock.timers.reset();
 assert.equal(await art(game=>{game.myTurn=false;game.choice={kind:'block',title:'?',min:0,max:1,items:[]};}),'blok');
 t.mock.timers.reset();
 assert.equal(await art(game=>{game.myTurn=false;game.choice={kind:'use',title:'?',min:0,max:1,items:[{id:1,card:'k'}]};}),'uzycie');
 // Wybór obowiązkowy przed wskazaniem: guzik nie działa, więc nie świeci.
 for(const kind of ['block','use',undefined]){
  t.mock.timers.reset();
  assert.equal(await art(game=>{game.choice={kind,title:'?',min:1,max:1,items:[{id:1,card:'k'}]};}),'przygaszony');
 }
});
