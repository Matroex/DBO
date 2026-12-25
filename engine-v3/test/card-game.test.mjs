// [57c] Silnik gry karcianej: każdy rodzaj zdolności i zaklęcia na kartach testowych (bez listy kart gry).
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {compileCard} from '../src/cards/abilities.mjs';
import {createGame,presetCard,act,tick,view,moves,stats,cost,fillShields,turnMs,reactionMs,mulliganMs} from '../src/cards/game.mjs';
import {cardPlayInput} from '../src/character/cards-http.mjs';

const rnd=()=>0;
// `fx` to gotowe zdolności: opisów prawdziwych kart nie ma w repozytorium.
const warrior=(id,fx={},extra={})=>({id,name:id,kind:'warrior',color:'red',cost:2,power:3000,rarity:'common',text:'',character:id,race:'Demon',...extra,fx});
const spell=(id,fx,extra={})=>({id,name:id,kind:'spell',color:'red',cost:2,rarity:'common',text:'',...extra,fx});
const compiled=card=>({...compileCard(card),...card.fx});

// Plansza testowa: `a` i `b` to strefy gracza na ruchu i przeciwnika, podane listami id kart.
function board(cards,a={},b={}){
 const defs=Object.fromEntries([warrior('mana'),warrior('blank'),...cards].map(c=>[c.id,c]));
 const deck=Array(40).fill('blank');
 const state=createGame({players:[{id:'a',name:'A',deck},{id:'b',name:'B',deck}],defs,rnd,now:0});
 for(const card of Object.values(defs))presetCard(state,card.id,compiled(card));
 state.turn=0;state.turnNo=3;state.mulligan=null;state.clock.wait='turn';
 let next=1000;
 const make=cardId=>{const u=next++;state.cards[u]=cardId;return u;};
 [a,b].forEach((setup,p)=>{
  const player=state.players[p];
  player.hand=(setup.hand??[]).map(make);
  player.mana=(setup.mana??Array(10).fill('mana')).map(id=>({u:make(id),tapped:false}));
  player.grave=(setup.grave??[]).map(make);
  player.shields=(setup.shields??Array(5).fill('blank')).map(make);
  player.deck=(setup.deck??Array(10).fill('blank')).map(make);
  player.field=(setup.field??[]).map(entry=>{const {id,...rest}=typeof entry==='string'?{id:entry}:entry;return {u:make(id),under:[],owner:p,tapped:false,entered:1,mods:[],absorbed:[],...rest};});
 });
 const ids=(p,zone)=>state.players[p][zone].map(x=>state.cards[typeof x==='number'?x:x.u]);
 const u=(p,zone,cardId)=>{const found=state.players[p][zone].find(x=>state.cards[typeof x==='number'?x:x.u]===cardId);return typeof found==='number'?found:found?.u;};
 const game={state,ids,u,
  // Cała wolna mana: serwer sam odrzuci nadmiar od końca.
  play:(cardId,target)=>act(state,state.turn,{type:'play',card:u(state.turn,'hand',cardId),target,mana:state.players[state.turn].mana.filter(m=>!m.tapped).map(m=>m.u)},rnd,0),
  attack:(cardId,target='player')=>act(state,0,{type:'attack',attacker:u(0,'field',cardId),target:target==='player'?target:u(1,'field',target)},rnd,0),
  // Wybór po nazwach kart albo po identyfikatorach z `choice`.
  pick:(...wanted)=>{
   const {p,items}=state.pending,left=[...items];
   const chosen=wanted.map(w=>typeof w==='number'?w:left.splice(left.findIndex(i=>state.cards[i.id]===w),1)[0].id);
   act(state,p,{type:'pick',ids:chosen,question:state.pending.question},rnd,0);
  },
  // Dokończ wszystkie wybory, biorąc pierwsze możliwości.
  settle:(most='max')=>{while(state.pending)game.pick(...state.pending.items.slice(0,state.pending[most]).map(i=>i.id));},
  end:()=>act(state,state.turn,{type:'end'},rnd,0),
  field:p=>ids(p,'field'),hand:p=>ids(p,'hand'),grave:p=>ids(p,'grave')};
 return game;
}
const creature=(g,p,cardId)=>g.state.players[p].field.find(c=>g.state.cards[c.u]===cardId);
const power=(g,p,cardId,opts)=>stats(g.state,p,creature(g,p,cardId),opts).power;
const has=(g,p,cardId,keyword)=>stats(g.state,p,creature(g,p,cardId)).keywords.has(keyword);

test('a new game deals five shields and five cards and hides the opponent and the deck order',()=>{
 const deck=Array(40).fill('blank');
 let n=0;
 const state=createGame({players:[{id:'a',name:'A',deck},{id:'b',name:'B',deck}],defs:{blank:warrior('blank')},rnd:max=>(n+=7)%max,now:0});
 for(const p of [0,1]){
  const shown=view(state,p);
  assert.equal(shown.me.shields.length,5);assert.equal(shown.me.hand.length,5);assert.equal(shown.me.deck,30);
  assert.equal(shown.opponent.hand,5);assert.equal(shown.opponent.deck,30);
  const visible=new Set([...shown.me.hand,...shown.me.shields,...shown.opponent.shields].map(c=>c.u));
  const text=JSON.stringify(shown),enemy=state.players[1-p];
  for(const u of [...enemy.hand,...enemy.deck,...state.players[p].deck]){assert.ok(!visible.has(u));assert.ok(!text.includes('"u":'+u+','),'hidden instance leaked');}
  assert.ok([...shown.me.shields,...shown.opponent.shields].every(s=>!s.card));
 }
});

test('mana: one card a turn, the card colour is required and discounts never go below one',()=>{
 const g=board([warrior('blue1',{},{color:'blue'}),warrior('cheap',{statics:[{type:'cheaper',race:'Demon',value:9}]},{race:'Android'}),warrior('demon',{},{cost:5})],
  {hand:['blue1','demon','cheap','blank','blank'],mana:['mana','mana']});
 assert.throws(()=>g.play('blue1'),/mana_color/);
 act(g.state,0,{type:'charge',card:g.u(0,'hand','blank')},rnd,0);
 assert.throws(()=>act(g.state,0,{type:'charge',card:g.u(0,'hand','blank')},rnd,0),/invalid_move/);
 g.play('cheap');
 assert.equal(cost(g.state,0,compiled(warrior('demon',{},{cost:5}))),1);
 g.play('demon');
 assert.deepEqual(g.field(0),['cheap','demon']);
 assert.equal(g.state.players[0].mana.filter(m=>!m.tapped).length,0);
});

test('Żołnierz Freezera is a race: the discount reaches its warriors and every race wording reads',()=>{
 const raw=text=>compileCard({id:'x',name:'x',kind:'warrior',color:'red',cost:2,power:3000,rarity:'common',text});
 const g=board([warrior('captain',raw('wejście: zamień się siłą z wojownikiem; Żołnierze Freezera kosztują 1 mniej')),warrior('soldier',{},{cost:3,race:'Żołnierz Freezera'}),warrior('demon',{},{cost:3})],{field:['captain']});
 assert.equal(cost(g.state,0,compiled(warrior('soldier',{},{cost:3,race:'Żołnierz Freezera'}))),2);
 assert.equal(cost(g.state,0,compiled(warrior('demon',{},{cost:3}))),3);
 const race='Żołnierz Freezera';
 for(const [text,found] of [
  ['Twoje Żołnierze Freezera kosztują 1 mniej',{type:'cheaper',race,value:1}],
  ['Twoi Żołnierze Freezera mają +1000',{type:'aura',race,power:1000}],
  ['Twoje Żołnierze Freezera mają SA',{type:'aura',race,keyword:'SA'}],
  ['+1000 za każdego innego Żołnierza Freezera',{type:'perOther',value:1000,race}],
 ])assert.deepEqual(raw(text)?.statics,[found],text);
 assert.deepEqual(raw('wejście: Twoje Żołnierze Freezera mają +1000 do końca gry').enter,[{op:'raceBoost',race,power:1000}]);
 assert.deepEqual(raw('wejście: poszukaj Żołnierza Freezera').enter,[{op:'search',filter:{race}}]);
});

test('summoning sickness, SA, NG, hunting untapped warriors and breaking one, two or three shields',()=>{
 const g=board([warrior('plain'),warrior('fast',{keywords:['SA','DB']}),warrior('huge',{keywords:['SA','TB']}),warrior('noface',{keywords:['NG','SA']}),warrior('hunter',{keywords:['SA'],statics:[{type:'hunter'}]}),warrior('prey')],
  {hand:['plain','fast','huge','noface','hunter'],mana:Array(12).fill('mana')},{field:['prey']});
 for(const id of ['plain','fast','huge','noface','hunter'])g.play(id);
 const can=id=>moves(g.state,0).attack.find(m=>g.state.cards[m.u]===id)?.targets;
 assert.equal(can('plain'),undefined);
 assert.equal(can('noface'),undefined);
 assert.deepEqual(can('hunter'),['player',g.u(1,'field','prey')]);
 g.attack('fast');g.settle('min');
 assert.equal(g.state.players[1].shields.length,3);assert.equal(g.state.players[1].hand.length,2);
 assert.throws(()=>g.play('blank'),/invalid_move/);
 g.attack('huge');
 assert.equal(g.state.players[1].shields.length,0);
 g.attack('hunter');
 assert.equal(g.state.winner,0);
});

test('blockers, battles, Slayer, Power Attacker and block limits',()=>{
 const g=board([warrior('attacker',{statics:[{type:'pa',value:2000}]}),warrior('wall',{keywords:['B']},{power:4000}),warrior('slayer',{keywords:['SL']},{power:1000}),warrior('big',{},{power:9000})],
  {field:['attacker','slayer']},{field:['wall',{id:'big',tapped:true}]});
 assert.equal(power(g,0,'attacker'),3000);assert.equal(power(g,0,'attacker',{attacking:true}),5000);
 g.attack('attacker');
 assert.equal(g.state.pending.p,1);
 g.pick('wall');
 assert.deepEqual(g.field(1),['big']);assert.deepEqual(g.field(0),['attacker','slayer']);
 g.attack('slayer','big');
 assert.deepEqual(g.field(0),['attacker']);assert.deepEqual(g.field(1),[]);

 const tie=board([warrior('twin')],{field:['twin']},{field:[{id:'twin',tapped:true}]});
 tie.attack('twin','twin');assert.deepEqual([tie.field(0),tie.field(1)],[[],[]]);

 const limits=board([warrior('a',{statics:[{type:'blockLimit',maxPower:5000}]}),warrior('b',{statics:[{type:'blockLimit',maxCost:4}]}),warrior('c',{keywords:['NB']}),
  warrior('d',{statics:[{type:'blockLimit',maxPower:5999}]}),warrior('wall',{keywords:['B']},{power:5000,cost:4})],{field:['a','b','c','d']},{field:['wall']});
 for(const id of ['a','b','c','d']){limits.attack(id);assert.notEqual(limits.state.pending?.p,1,id);limits.settle('min');}

 const beats=board([warrior('breaker',{statics:[{type:'beatsBlockers'}]},{power:100}),warrior('wall',{keywords:['B']},{power:9000}),warrior('passive',{keywords:['B','noBlock']})],
  {field:['breaker']},{field:['wall','passive']});
 beats.attack('breaker');
 assert.deepEqual(beats.state.pending.items.map(i=>beats.state.cards[i.id]),['wall']);
 beats.pick('wall');
 assert.deepEqual(beats.grave(1),['wall']);assert.deepEqual(beats.field(0),['breaker']);
});

test('evolution sits on a matching character, attacks at once and leaves as a whole stack',()=>{
 const g=board([warrior('hero',{},{character:'Hero'}),warrior('evolved',{keywords:['DB'],evolves:['Hero','Rival']},{character:'Hero',power:7000}),spell('back',{spell:[{op:'unevolve'}]}),spell('kill',{spell:[{op:'destroy',side:'opp',count:1}]})],
  {hand:['evolved','back','kill'],field:['hero'],mana:Array(20).fill('mana')});
 assert.throws(()=>g.play('evolved'),/invalid_move/);
 g.play('evolved',g.u(0,'field','hero'));
 assert.deepEqual(g.field(0),['evolved']);assert.ok(moves(g.state,0).attack.length);
 g.play('back');
 assert.deepEqual(g.field(0),['hero']);assert.ok(g.hand(0).includes('evolved'));
 g.play('evolved',g.u(0,'field','hero'));
 g.state.players[1].field.push({...g.state.players[0].field.pop(),owner:1});
 g.play('kill');
 assert.deepEqual(g.grave(1).sort(),['evolved','hero']);
});

test('entry: up to three enemy warriors to mana, and a warrior that attacks only warriors on the turn it enters',()=>{
 const g=board([warrior('keeper',{enter:[{op:'toMana',count:3,upTo:true}]}),warrior('rush',{keywords:['NGentry']}),warrior('a'),warrior('b'),warrior('c'),warrior('d')],
  {hand:['keeper','rush']},{field:['a','b','c',{id:'d',tapped:true}]});
 g.play('keeper');g.pick('a','b');
 assert.deepEqual(g.field(1),['c','d']);assert.equal(g.state.players[1].mana.length,12);
 g.play('rush');
 const targets=()=>moves(g.state,0).attack.find(m=>g.state.cards[m.u]==='rush').targets;
 assert.deepEqual(targets(),[g.u(1,'field','d')]);
 g.end();g.end();
 assert.ok(targets().includes('player'));
});

test('evolving a taken warrior never hands the evolution card to the opponent',()=>{
 const g=board([warrior('victim',{},{character:'Hero'}),warrior('form',{evolves:['Hero']}),spell('kill',{spell:[{op:'destroy',side:'opp',count:1}]})],
  {hand:['form'],field:['victim']},{hand:['kill']});
 creature(g,0,'victim').owner=1;
 g.play('form',g.u(0,'field','victim'));
 g.end();g.play('kill');g.settle();
 assert.deepEqual(g.grave(0),['form']);
 assert.ok(g.grave(1).includes('victim')&&!g.grave(1).includes('form'));
});

test('static power: conditions, auras, per-card bonuses and whole-game boosts',()=>{
 const g=board([
  warrior('a',{statics:[{type:'perOther',value:1000,race:'Saiyanin'}]},{race:'Saiyanin'}),warrior('b',{statics:[{type:'aura',race:'Saiyanin',power:1000}]},{race:'Saiyanin'}),
  warrior('c',{statics:[{type:'ifOwn',power:4000,keyword:'DB',name:'friend'}]}),warrior('friend',{statics:[{type:'enterIfOwn',name:'a'}]}),warrior('d',{statics:[{type:'ifOwn',keyword:'SA',name:'friend'}]}),
  warrior('e',{statics:[{type:'ifShieldBroken',value:4000}]}),warrior('f',{statics:[{type:'perBrokenShield',value:1000}]}),
  warrior('h',{statics:[{type:'perGraveColor',value:1000,color:'red'}]}),warrior('v',{statics:[{type:'versus',value:6000,race:'Majin'}]}),warrior('other',{},{race:'Majin'}),
  warrior('s',{statics:[{type:'aura',character:'hero',power:3000}]}),warrior('hero'),warrior('boost',{enter:[{op:'raceBoost',race:'Nameczanin',power:3000}]}),warrior('green',{},{race:'Nameczanin'}),
  warrior('k',{statics:[{type:'aura',race:'Demon',keyword:'SA'}]}),warrior('metal',{statics:[{type:'aura',race:'Android',power:2000}]}),warrior('iron',{},{race:'Android'}),warrior('plus',{statics:[{type:'ifOwn',power:3000,name:'a'}]})],
  {field:['a','b','c','friend','d','e','f','h','v','s','hero','green','k','metal','iron','plus'],grave:['blank','blank'],hand:['boost','friend']},{field:['other']});
 assert.equal(power(g,0,'a'),5000,'no other Saiyan counts itself; its own race aura applies');
 assert.equal(power(g,0,'c'),7000);assert.ok(has(g,0,'c','DB'));assert.ok(has(g,0,'d','SA'));
 assert.equal(power(g,0,'plus'),6000);
 assert.equal(power(g,0,'e'),3000);
 g.state.players[0].brokenShields=2;
 assert.equal(power(g,0,'e'),7000);assert.equal(power(g,0,'f'),5000);
 assert.equal(power(g,0,'h',{attacking:true}),5000);
 assert.equal(power(g,0,'v',{versus:creature(g,1,'other')}),9000);
 assert.equal(power(g,0,'hero'),6000);
 assert.equal(power(g,0,'iron'),5000);
 assert.ok(has(g,0,'c','SA'),'Demons get SA from the aura');
 g.play('boost');
 assert.equal(power(g,0,'green'),6000);
 const before=g.state.players[0].hand.length;
 g.play('friend');
 assert.equal(g.state.players[0].hand.length,before,'the enter draw replaces the card played');
});

test('enter effects: draw, discard, search, mana, peek and recovering cards',()=>{
 const g=board([warrior('d',{enter:[{op:'draw',count:2},{op:'discardOwn',count:1}]}),warrior('one',{enter:[{op:'draw',count:1}]}),warrior('s',{enter:[{op:'search',filter:{named:'Wanted'}}]}),warrior('wanted',{},{name:'Wanted'}),
  warrior('r',{enter:[{op:'search',filter:{race:'Majin'}}]}),warrior('other',{},{race:'Majin'}),warrior('m',{enter:[{op:'deckToMana',count:2}]}),
  warrior('h',{enter:[{op:'manaToHand',count:1}]}),warrior('g',{enter:[{op:'recover',from:['grave'],count:1}]}),warrior('v',{enter:[{op:'peekDeck',look:3,take:1}]}),warrior('z',{enter:[{op:'recover',from:['grave'],count:1,kind:'spell'}]}),spell('old',{spell:[{op:'draw',count:2}]})],
  {hand:['d','one','s','r','m','h','g','v','z'],mana:Array(30).fill('mana'),deck:['blank','blank','blank','other','wanted','blank','blank','blank','blank','blank','blank','blank'],grave:['old']});
 const size=()=>g.state.players[0].hand.length,mana=()=>g.state.players[0].mana.length;
 let before=size();g.play('d');g.pick('blank');assert.equal(size(),before);
 before=size();g.play('one');assert.equal(size(),before);
 g.play('s');g.pick('wanted');assert.ok(g.hand(0).includes('wanted'));
 g.play('r');g.settle();assert.ok(g.hand(0).includes('other'));
 let cards=mana();g.play('m');assert.equal(mana(),cards+2);
 cards=mana();g.play('h');g.pick(g.state.pending.items[0].id);assert.equal(mana(),cards-1);
 g.play('z');assert.ok(g.hand(0).includes('old'));
 before=size();g.play('v');g.pick(g.state.pending.items[0].id);assert.equal(size(),before);
 g.state.players[0].grave=[g.state.players[0].hand.pop()];
 g.play('g');assert.equal(g.state.players[0].grave.length,0);
});

test('enter effects: tap, bounce, destroy, send to mana, sacrifices and discards',()=>{
 const g=board([warrior('t',{enter:[{op:'tap',count:2}]}),warrior('ta',{enter:[{op:'tapAll',maxPower:3000}]}),warrior('t1',{enter:[{op:'tap',count:1}]}),
  warrior('k',{enter:[{op:'destroy',side:'opp',count:1,maxPower:6000}]}),warrior('kb',{enter:[{op:'destroy',side:'opp',count:1,blocker:true}]}),warrior('kbp',{enter:[{op:'destroy',side:'opp',count:1,blocker:true,maxPower:3000}]}),
  warrior('r',{enter:[{op:'bounce',side:'any',count:1}]}),warrior('r2',{enter:[{op:'bounce',side:'any',count:2}]}),warrior('tm',{enter:[{op:'toMana',count:1}]}),
  warrior('ruin',{enter:[{op:'oppSacrifice',count:2}]}),warrior('disc',{enter:[{op:'oppDiscard',count:1,by:'owner'}]}),warrior('disc2',{enter:[{op:'oppDiscard',count:2,by:'owner'}]}),
  warrior('own',{enter:[{op:'breakOwn',count:1}]}),warrior('eye',{enter:[{op:'peekShield'}]}),warrior('others',{enter:[{op:'bounceAll',others:true}]}),
  warrior('wall',{keywords:['B']},{power:2000}),warrior('p1'),warrior('p2'),warrior('p3')],
  {hand:['t','ta','t1','k','kb','kbp','r','r2','tm','ruin','disc','disc2','own','eye','others'],mana:Array(40).fill('mana')},
  {field:['wall','p1','p2','p3','p1','p2'],hand:['blank','p1','p2','p3']});
 const enemy=g.state.players[1],tapped=()=>enemy.field.filter(c=>c.tapped).length;
 g.play('t');g.pick('p1','p2');assert.equal(tapped(),2);
 g.play('t1');g.pick('p3');assert.equal(tapped(),3);
 g.play('ta');assert.equal(tapped(),6);
 g.play('kbp');assert.deepEqual(g.grave(1),['wall']);
 enemy.field.push({u:enemy.grave.pop(),under:[],owner:1,tapped:false,entered:1,mods:[],absorbed:[]});
 g.play('kb');assert.deepEqual(g.grave(1),['wall']);
 g.play('k');g.pick('p1');assert.equal(enemy.field.length,4);
 g.play('r');assert.ok(g.state.pending.items.some(i=>g.state.cards[i.id]==='r'),'an unqualified bounce may also pick its source');g.pick('p3');
 assert.equal(enemy.field.length,3);
 let mana=enemy.mana.length;g.play('tm');g.pick('p2');assert.equal(enemy.mana.length,mana+1);
 let hand=enemy.hand.length;g.play('disc');assert.equal(g.state.pending.p,1);g.settle('min');assert.equal(enemy.hand.length,hand-1);
 hand=enemy.hand.length;g.play('disc2');assert.equal(g.state.pending.p,1);g.settle('min');assert.equal(enemy.hand.length,hand-2);
 const all=g.field(0).length+g.field(1).length;
 g.play('r2');g.settle();assert.equal(g.field(0).length+g.field(1).length,all-1);
 g.play('ruin');assert.equal(g.field(1).length,0);
 const shields=g.state.players[0].shields.length;g.play('own');g.settle();assert.equal(g.state.players[0].shields.length,shields-1);assert.equal(g.state.players[0].brokenShields,1);
 g.play('eye');g.settle();assert.equal(g.state.players[0].seen.length,1);
 assert.equal(view(g.state,1).log.some(entry=>entry.text.startsWith('Pod tarczą')),false,'a peek stays private');
 g.play('others');assert.deepEqual(g.field(0),['others']);
});

test('enter effects that wipe the board',()=>{
 const g=board([warrior('black',{enter:[{op:'destroyAll',side:'any',notColor:'black'}]},{color:'black'}),warrior('small',{enter:[{op:'destroyAll',side:'any',maxPower:2000}]}),warrior('tiny',{},{power:2000}),warrior('dark',{},{color:'black'}),warrior('red')],
  {hand:['small','black'],field:['tiny','red']},{field:['tiny','dark','red']});
 g.play('small');assert.deepEqual(g.field(0),['red','small']);assert.deepEqual(g.field(1),['dark','red']);
 g.state.players[0].mana.push({u:9999,tapped:false});g.state.cards[9999]='dark';
 g.play('black');assert.deepEqual(g.field(0),['black']);assert.deepEqual(g.field(1),['dark']);
});

test('special enters: absorb, swap strength, steal and give back',()=>{
 const g=board([warrior('eater',{enter:[{op:'absorb',race:'Android'}]},{race:'Android'}),warrior('part',{keywords:['B','NG']},{race:'Android'}),
  warrior('trader',{statics:[{type:'cheaper',race:'Demon',value:1}],enter:[{op:'swapSelf'}]},{power:4000}),warrior('giant',{},{power:9000}),
  warrior('taker',{enter:[{op:'steal',maxPower:3000}]}),warrior('loot'),spell('kill',{spell:[{op:'destroy',side:'opp',count:1}]})],
  {hand:['eater','trader','taker','kill'],field:['part'],mana:Array(20).fill('mana')},{field:['giant','loot']});
 g.play('eater');
 assert.deepEqual(g.field(0),['eater']);assert.ok(has(g,0,'eater','B'));assert.ok(has(g,0,'eater','NG'));
 g.play('trader');g.pick('giant');
 assert.equal(power(g,0,'trader'),9000);assert.equal(power(g,1,'giant'),4000);
 g.play('taker');
 assert.ok(g.field(0).includes('loot'));assert.ok(!moves(g.state,0).attack.some(m=>g.state.cards[m.u]==='loot'));
 g.state.players[1].field.push(...g.state.players[0].field.splice(g.state.players[0].field.indexOf(creature(g,0,'taker')),1));
 g.play('kill');g.pick('taker');
 assert.ok(g.field(1).includes('loot'),'the stolen warrior returns when Bebi leaves');
});

test('special enters: hand-mana swap, quick evolution, choose one or two and summon from the deck',()=>{
 const g=board([warrior('j',{enter:[{op:'handManaSwap',count:2}]}),warrior('ro',{enter:[{op:'quickEvolve',discount:2}]}),
  warrior('base',{},{character:'Blob'}),warrior('evo',{keywords:['DB'],evolves:['Blob']},{character:'Blob',cost:4,power:8000}),warrior('x'),warrior('y'),
  warrior('giver',{enter:[{op:'modes',count:1,options:[[{op:'draw',count:3}],[{op:'recover',from:['grave'],count:2}],[{op:'deckToMana',count:2}]],labels:['efekt 1','efekt 2','efekt 3']}]},{name:'Dawca'}),
  warrior('big',{enter:[{op:'modes',count:2,options:[[{op:'draw',count:3}],[{op:'recover',from:['grave'],count:2}],[{op:'deckToMana',count:2}]],labels:['efekt 1','efekt 2','efekt 3']}]}),warrior('caller',{enter:[{op:'summonFrom',from:'deck',maxCost:3}]})],
  {hand:['j','ro','evo','x','y','giver','big','caller'],field:['base'],mana:Array(30).fill('mana')});
 const me=g.state.players[0];
 g.play('j');g.pick('x');g.pick(g.state.pending.items[0].id);
 assert.ok(!g.hand(0).includes('x'));assert.ok(g.ids(0,'mana').includes('x'));
 g.play('ro');g.pick('evo');assert.ok(g.field(0).includes('evo'));
 let size=me.hand.length;g.play('giver');g.pick(0);assert.equal(me.hand.length,size+2);
 let mana=me.mana.length;size=me.hand.length;g.play('big');g.pick(0,2);assert.equal(me.mana.length,mana+2);assert.equal(me.hand.length,size+2);
 const field=me.field.length;g.play('caller');g.pick(g.state.pending.items[0].id);assert.equal(me.field.length,field+2);
});

test('death effects and where destroyed cards go',()=>{
 const g=board([warrior('v',{death:[{op:'destroy',side:'opp',count:1,maxPower:4000}]}),warrior('reader',{death:[{op:'draw',count:2}]}),warrior('back',{deathZone:'hand'}),warrior('seed',{deathZone:'mana'}),warrior('bud',{deathZone:'mana'}),
  warrior('spite',{death:[{op:'oppDiscard',count:1,by:'owner'}]}),warrior('legacy',{death:[{op:'gameDiscount',character:'hero',value:3}]}),spell('boom',{spell:[{op:'destroyAll',side:'any',maxPower:5000}]}),warrior('mine')],
  {hand:['boom','blank'],field:['mine']},{field:['v','reader','back','seed','bud','spite','legacy']});
 const before=g.state.players[1].hand.length;
 g.play('boom');g.settle('min');
 assert.ok(g.hand(1).includes('back'));
 assert.deepEqual(g.ids(1,'mana').slice(-2).sort(),['bud','seed']);
 assert.ok(g.state.players[1].hand.length>=before+2);
 assert.equal(cost(g.state,1,compiled(warrior('hero',{},{cost:5}))),2);
 assert.equal(g.state.winner,null);

 const chaotzu=board([warrior('ch',{death:[{op:'takeAlong',maxCost:4}]},{power:100}),warrior('hit',{},{power:9000,cost:3})],{field:['hit']},{field:[{id:'ch',tapped:true}]});
 chaotzu.attack('hit','ch');assert.deepEqual(chaotzu.field(0),[]);

 });

test('attack triggers, shield triggers, burnt shields and the spell lock',()=>{
 const g=board([warrior('hero',{attack:[{op:'draw',count:1}]}),warrior('tr',{attack:[{op:'tap',count:1}]}),warrior('gg',{attack:[{op:'destroy',side:'opp',count:1,blocker:true}]}),warrior('wall',{keywords:['B']}),warrior('idle')],
  {field:['hero','tr','gg']},{field:['wall','idle']});
 g.attack('gg');assert.deepEqual(g.grave(1),['wall']);g.settle('min');
 g.attack('tr');assert.ok(creature(g,1,'idle').tapped);g.settle('min');
 const hand=g.state.players[0].hand.length;g.attack('hero');assert.equal(g.state.players[0].hand.length,hand+1);

 const discard=board([warrior('cold',{attack:[{op:'oppDiscard',count:1,by:'random',minHand:4}]}),warrior('gilt',{attack:[{op:'oppDiscard',count:1,by:'owner'}]})],
  {field:['cold','gilt']},{hand:['blank','blank','blank','blank']});
 discard.attack('cold');discard.settle('min');assert.equal(discard.state.players[1].hand.length,4,'three left after the discard, plus the shield');
 discard.attack('gilt');assert.equal(discard.state.pending.p,1);discard.settle('min');assert.equal(discard.state.players[1].hand.length,4);

 const shields=board([spell('st',{keywords:['ST'],spell:[{op:'destroy',side:'opp',count:1}]}),warrior('guard',{keywords:['ST','B']}),warrior('a'),warrior('b')],
  {field:['a','b']},{shields:['st','guard','blank','blank','blank']});
 shields.attack('a');shields.pick('st');
 assert.equal(shields.state.pending.p,1,'the trigger is offered to the defender');
 shields.pick('st');assert.equal(shields.state.pending.p,1);shields.pick('a');
 assert.deepEqual(shields.field(0),['b']);assert.deepEqual(shields.grave(1),['st']);
 shields.attack('b');shields.pick('guard');shields.pick('guard');assert.ok(shields.field(1).includes('guard'));

 const burn=board([warrior('burner',{statics:[{type:'burnsShields'}]}),warrior('guard',{keywords:['ST','B']})],{field:['burner']},{shields:['guard','guard']});
 burn.attack('burner');burn.settle('min');
 assert.deepEqual(burn.grave(1),['guard']);assert.equal(burn.state.players[1].hand.length,0);assert.equal(burn.state.pending,null);

 const lock=board([warrior('ui',{statics:[{type:'spellLock',color:'yellow'}]}),spell('red',{spell:[{op:'draw',count:2}]}),spell('yellow',{spell:[{op:'draw',count:2}]},{color:'yellow'})],
  {hand:['red','yellow'],mana:['mana','mana','yellow','mana']},{field:['ui']});
 assert.throws(()=>lock.play('red'),/invalid_move/);
 lock.play('yellow');
});

test('spells: tapping, bouncing, destroying, mana and hand attack',()=>{
 const spells={
  tapAll:{spell:[{op:'tapAll'}]},tap2:{spell:[{op:'tap',count:2,upTo:true}]},tapCost:{spell:[{op:'tap',count:1,maxCost:3}]},
  kill4:{spell:[{op:'destroy',side:'opp',count:1,maxPower:4000}]},kill2:{spell:[{op:'destroy',side:'opp',count:2,upTo:true,maxPower:4000}]},killTapped:{spell:[{op:'destroy',side:'opp',count:1,tapped:true}]},killAttacked:{spell:[{op:'destroy',side:'opp',count:1,attacked:true}]},
  exile:{spell:[{op:'exile',count:1}]},absorb:{spell:[{op:'destroy',side:'own',count:1},{op:'destroy',side:'opp',count:1}]},sac:{spell:[{op:'sacrifice',then:[{op:'draw',count:3}]}]},pact:{spell:[{op:'sacrifice',then:[{op:'discount',next:3}]}]},
  bounce:{spell:[{op:'bounce',side:'any',count:1,maxCost:6}]},bounceP:{spell:[{op:'bounce',side:'any',count:1,maxPower:4000}]},bounce2:{spell:[{op:'bounce',side:'any',count:2,upTo:true}]},
  tele:{spell:[{op:'bounce',side:'any',count:1,tapped:true},{op:'draw',count:1}]},kai:{spell:[{op:'bounce',side:'own',count:1},{op:'draw',count:1}]},wave:{spell:[{op:'bounceAll',maxPower:3000}]},
  seal:{spell:[{op:'toMana',count:1,maxPower:5000}]},burnMana:{spell:[{op:'oppManaBurn',count:1,by:'caster'}]},planet:{spell:[{op:'oppManaBurn',count:1,by:'owner'},{op:'oppSacrifice',count:1}]},
  limit:{spell:[{op:'manaLimit',keep:5}]},rand:{spell:[{op:'oppDiscard',count:1,by:'random'}]},rand2:{spell:[{op:'oppDiscard',count:2,by:'random'}]},all:{spell:[{op:'oppDiscard',count:99,by:'random'}]},
  look:{spell:[{op:'oppDiscard',count:1,by:'owner'}],charger:true},scout:{spell:[{op:'oppDiscard',count:1,by:'caster'}]},thief:{spell:[{op:'burnShield',count:1}]},
  copy:{spell:[{op:'copySpell'}]},nova:{spell:[{op:'destroyAll',side:'opp',maxPower:6000}]},rubber:{spell:[{op:'recover',from:['grave'],count:1,kind:'warrior'},{op:'destroy',side:'opp',count:1,blocker:true,maxPower:3000}]},loot:{spell:[{op:'draw',count:2}]},
 };
 const cards=[...Object.entries(spells).map(([id,text])=>spell(id,text)),warrior('mine'),warrior('a'),warrior('b'),warrior('c'),warrior('wall',{keywords:['B']})];
 const cast=(id,a={},b={})=>{
  const g=board(cards,{hand:[id],field:['mine'],grave:['a'],...a},{field:['a','b','c','wall'],hand:['loot','blank','blank'],mana:Array(8).fill('mana'),...b});
  g.play(id);g.settle();
  return g;
 };
 const enemy=(id,a,b)=>cast(id,a,b).state.players[1],me=(id,a,b)=>cast(id,a,b).state.players[0];
 const tapped=player=>player.field.filter(c=>c.tapped).length;
 assert.equal(tapped(enemy('tapAll')),4);assert.equal(tapped(enemy('tap2')),2);assert.equal(tapped(enemy('tapCost')),1);
 assert.equal(enemy('kill4').field.length,3);assert.equal(enemy('kill2').field.length,2);
 assert.equal(enemy('killTapped',{},{field:['a',{id:'b',tapped:true}]}).field.length,1);
 assert.equal(enemy('killAttacked',{},{field:['a',{id:'b',attackedTurn:3}]}).field.length,1);
 const exiled=enemy('exile');assert.equal(exiled.field.length,3);assert.equal(exiled.grave.length,0);
 const both=cast('absorb');assert.equal(both.field(0).length,0);assert.equal(both.field(1).length,3);
 assert.equal(me('sac').hand.length,3);
 assert.equal(me('pact').discount.next,3);
 for(const id of ['bounce','bounceP']){const g=cast(id);assert.equal(g.field(0).length+g.field(1).length,4,id);}
 const two=cast('bounce2');assert.equal(two.field(0).length+two.field(1).length,3);
 assert.equal(enemy('tele',{},{field:[{id:'a',tapped:true}]}).field.length,0);
 assert.equal(me('kai').field.length,0);
 const wave=cast('wave');assert.deepEqual([wave.field(0),wave.field(1)],[[],[]]);
 assert.equal(enemy('seal').mana.length,9);
 assert.equal(enemy('burnMana').mana.length,7);
 const planet=enemy('planet');assert.equal(planet.mana.length,7);assert.equal(planet.field.length,3);
 const limit=cast('limit',{mana:Array(9).fill('mana')});assert.equal(limit.state.players[0].mana.length,5);assert.equal(limit.state.players[1].mana.length,5);
 assert.equal(enemy('rand').hand.length,2);assert.equal(enemy('rand2').hand.length,1);assert.equal(enemy('all').hand.length,0);
 assert.equal(enemy('look').hand.length,2);assert.equal(me('look').mana.length,11,'Charger goes to mana');
 assert.equal(enemy('scout').hand.length,2);
 assert.equal(enemy('thief').shields.length,4);
 assert.equal(me('copy').hand.length,2);
 const nova=cast('nova');assert.deepEqual([nova.field(0),nova.field(1)],[['mine'],[]]);
 assert.equal(enemy('rubber').field.length,3);
});

test('spells: shields, mana, searching and temporary effects',()=>{
 const spells={
  wall:{spell:[{op:'shieldFromDeck',count:1},{op:'tap',count:1}]},ring:{spell:[{op:'shieldFromDeck',count:2}]},radar:{spell:[{op:'peekShield'}]},
  ramp:{spell:[{op:'deckToMana',count:1}]},ramp2:{spell:[{op:'deckToMana',count:2}]},unlock:{spell:[{op:'deckToMana',count:1},{op:'manaToHand',count:1}]},gift:{spell:[{op:'graveToMana',count:1}]},regen:{spell:[{op:'recover',from:['grave','mana'],count:1}]},
  pod:{spell:[{op:'recover',from:['grave'],count:2,kind:'warrior'}]},revive:{spell:[{op:'summonFrom',from:'grave',maxCost:5}]},wish:{spell:[{op:'summonFrom',from:'mana',maxCost:6}]},zen:{spell:[{op:'recover',from:['grave'],count:1,kind:'warrior'},{op:'untapAll'}]},
  findSpell:{spell:[{op:'search',filter:{kind:'spell'}}]},porunga:{spell:[{op:'search',filter:{kind:'warrior'}}]},cheap:{spell:[{op:'search',filter:{maxCost:3}}]},
  lab:{spell:[{op:'peekDeck',look:5,take:2}]},elders:{spell:[{op:'peekDeck',look:5,take:2,evolutionOnly:true}]},roots:{spell:[{op:'drawPerStrong',power:5000}]},
  train:{spell:[{op:'grantAll',power:3000,until:'turnEnd'}]},honor:{spell:[{op:'grantAll',keywords:['hunter'],until:'turnEnd'}]},buu:{spell:[{op:'grantAll',keywords:['SA','returnAtEnd'],until:'turnEnd'}]},
  nimbus:{spell:[{op:'grant',keywords:['NB'],until:'turnEnd'}]},trick:{spell:[{op:'grant',keywords:['unattackable'],until:'ownTurn'}]},dark:{spell:[{op:'grant',keywords:['SL','destroyAtEnd'],until:'turnEnd'}]},
  maka:{spell:[{op:'grant',power:4000,keywords:['SL'],until:'turnEnd'}]},sword:{spell:[{op:'grant',power:2000,keywords:['DB'],until:'turnEnd'}]},giga:{spell:[{op:'grant',attackPower:6000,keywords:['DB'],until:'turnEnd'}]},
  wrath:{spell:[{op:'grant',attackPower:4000,until:'turnEnd'}]},sign:{spell:[{op:'grant',power:2000,keywords:['SA'],until:'turnEnd'}]},senzu:{spell:[{op:'untapAll'},{op:'grantAll',keywords:['B'],until:'ownTurn'}]},
  curse:{spell:[{op:'curse'}]},bond:{spell:[{op:'discount',evolution:3}]},trader:{spell:[{op:'swapPower'}]},
  more:{spell:[{op:'draw',count:1}],charger:true},ki:{spell:[{op:'protect'}]},kill:{spell:[{op:'destroyAll',side:'opp',maxPower:6000}]},
 };
 const cards=[...Object.entries(spells).map(([id,text])=>spell(id,text)),warrior('mine'),warrior('evo',{evolves:['mine']},{character:'mine'}),warrior('foe',{},{power:9000})];
 const cast=(id,a={},b={})=>{
  const g=board(cards,{hand:[id],field:['mine'],grave:['mine','mine','train'],deck:['evo','train','evo','blank','blank','blank','blank','blank'],...a},{field:['foe'],...b});
  g.play(id);g.settle();
  return g;
 };
 const me=(id,a,b)=>cast(id,a,b).state.players[0];
 assert.equal(me('wall').shields.length,6);assert.equal(me('ring').shields.length,7);
 assert.equal(me('radar').seen.length,1);
 assert.equal(me('ramp').mana.length,11);assert.equal(me('ramp2').mana.length,12);
 assert.equal(me('unlock').hand.length,1);assert.equal(me('gift').mana.length,11);assert.equal(me('regen').hand.length,1);
 assert.equal(me('pod').hand.length,2);assert.equal(cast('revive').field(0).length,2);assert.equal(cast('wish').field(0).length,2);assert.equal(me('zen').hand.length,1);
 for(const id of ['findSpell','porunga','cheap'])assert.equal(me(id).hand.length,1,id);
 assert.equal(me('lab').hand.length,2);assert.equal(me('elders').hand.length,2);
 assert.equal(me('roots',{field:['foe','foe','mine']}).hand.length,2);
 assert.equal(power(cast('train'),0,'mine'),6000);
 assert.ok(moves(cast('honor').state,0).attack[0].targets.length>1);
 const fury=cast('buu',{field:[{id:'mine',entered:3}]});assert.ok(moves(fury.state,0).attack.length);fury.end();assert.deepEqual(fury.field(0),[]);
 assert.ok(has(cast('nimbus'),0,'mine','NB'));assert.ok(has(cast('sword'),0,'mine','DB'));assert.ok(has(cast('sign'),0,'mine','SA'));assert.equal(power(cast('sign'),0,'mine'),5000);
 const hidden=cast('trick');hidden.end();assert.ok(has(hidden,0,'mine','unattackable'));
 const dark=cast('dark');assert.ok(has(dark,0,'mine','SL'));dark.end();assert.deepEqual(dark.field(0),[]);
 assert.equal(power(cast('maka'),0,'mine'),7000);
 assert.equal(power(cast('giga'),0,'mine',{attacking:true}),9000);assert.equal(power(cast('wrath'),0,'mine',{attacking:true}),7000);
 const rested=cast('senzu',{field:[{id:'mine',tapped:true}]});assert.ok(has(rested,0,'mine','B')&&!creature(rested,0,'mine').tapped);rested.end();assert.ok(has(rested,0,'mine','B'));rested.end();assert.ok(!has(rested,0,'mine','B'));
 const cursed=cast('curse',{},{field:[{id:'foe'}]});cursed.end();assert.equal(moves(cursed.state,1).attack.length,0);
 assert.equal(me('bond').discount.evolution,3);
 const swapped=cast('trader');assert.equal(power(swapped,0,'mine'),9000);assert.equal(power(swapped,1,'foe'),3000);
 assert.equal(me('more').mana.length,11);assert.equal(me('more').hand.length,1);
 const barrier=cast('ki',{hand:['ki','kill']});barrier.play('kill');assert.deepEqual(barrier.field(0),['mine']);
});

test('end of turn: return, destroy now or on the next turn, untap',()=>{
 const g=board([warrior('ret',{keywords:['SA'],endOfTurn:'return'}),warrior('die',{endOfTurn:'destroy'}),warrior('later',{endOfTurn:'destroyNext'}),warrior('my',{endOfTurn:'untap'})],
  {hand:['later'],field:['ret','die',{id:'my',tapped:true}]});
 g.play('later');g.end();
 assert.deepEqual(g.field(0),['my','later']);assert.equal(creature(g,0,'my').tapped,false);assert.ok(g.hand(0).includes('ret'));
 assert.equal(g.state.turn,1);g.end();g.end();
 assert.deepEqual(g.field(0),['my']);
});

test('winning fights: untap once, untap always, grow, die; a taunt and forced attacks',()=>{
 const g=board([warrior('tf',{statics:[{type:'untapAfterAttack'}]}),warrior('a19',{statics:[{type:'onWin',untap:true}]},{power:5000}),warrior('ego',{statics:[{type:'onWin',power:3000}]},{power:5000}),
  warrior('fragile',{statics:[{type:'onWin',destroy:true}]},{power:5000}),warrior('weak',{},{power:100})],
  {field:['tf','a19','ego','fragile']},{field:[{id:'weak',tapped:true},{id:'weak',tapped:true},{id:'weak',tapped:true}]});
 g.attack('tf');g.settle('min');assert.equal(creature(g,0,'tf').tapped,false);g.attack('tf');g.settle('min');assert.equal(creature(g,0,'tf').tapped,true);
 g.attack('a19','weak');assert.equal(creature(g,0,'a19').tapped,false);
 g.attack('ego','weak');assert.equal(power(g,0,'ego'),8000);
 g.attack('fragile','weak');assert.ok(!g.field(0).includes('fragile'));

 const satan=board([warrior('taunter',{statics:[{type:'taunt'}]}),warrior('mad',{statics:[{type:'mustAttack'}]})],
  {field:['mad']},{field:[{id:'taunter',tapped:true}]});
 assert.deepEqual(moves(satan.state,0).attack[0].targets,[satan.u(1,'field','taunter')]);
 assert.throws(()=>satan.end(),/must_attack/);
 satan.attack('mad','taunter');satan.end();

 const provoke=board([warrior('goad',{enter:[{op:'provoke'}]}),warrior('foe')],{hand:['goad']},{field:['foe']});
 provoke.play('goad');provoke.end();
 assert.throws(()=>provoke.end(),/must_attack/);
});

test('untargetable and untappable warriors: single effects skip them, mass effects do not',()=>{
 const g=board([warrior('god',{keywords:['untargetable']}),warrior('still',{keywords:['untargetable','untappable']}),spell('kill',{spell:[{op:'destroy',side:'opp',count:1}]}),spell('tapAll',{spell:[{op:'tapAll'}]}),spell('nova',{spell:[{op:'destroyAll',side:'opp',maxPower:6000}]})],
  {hand:['kill','tapAll','nova']},{field:['god','still']});
 g.play('kill');assert.equal(g.field(1).length,2);
 g.play('tapAll');assert.deepEqual(g.state.players[1].field.map(c=>c.tapped),[true,false]);
 g.play('nova');assert.deepEqual(g.field(1),[]);
});

test('clocks: a turn lasts 90 s, a reaction 20 s, and a timeout forfeits only the move',()=>{
 const g=board([warrior('a'),warrior('wall',{keywords:['B']},{power:9000})],{field:['a']},{field:['wall']});
 act(g.state,0,{type:'attack',attacker:g.u(0,'field','a'),target:'player'},rnd,30000);
 assert.equal(view(g.state,1).deadline,30000+reactionMs);
 assert.equal(tick(g.state,rnd,30000+reactionMs-1),false);
 tick(g.state,rnd,30000+reactionMs);
 assert.deepEqual(g.field(0),['a'],'no block: the attacker survived');
 g.pick(g.state.pending.items[0].id);
 assert.equal(g.state.players[1].shields.length,4);
 assert.equal(view(g.state,0).deadline,30000+reactionMs+turnMs-30000,'the reaction did not eat the turn');
 tick(g.state,rnd,30000+reactionMs+turnMs-30000);
 assert.equal(g.state.turn,1);

 // Wybór obowiązkowy po czasie robi serwer losowo, a tura się kończy.
 const late=board([warrior('d',{enter:[{op:'draw',count:2},{op:'discardOwn',count:1}]})],{hand:['d']});
 late.play('d');
 tick(late.state,rnd,turnMs);
 assert.equal(late.state.pending,null);assert.equal(late.state.turn,1);assert.equal(late.state.players[0].grave.length,1);

 // Nieodpowiedziany Shield Trigger przepada.
 const trigger=board([warrior('a'),spell('st',{keywords:['ST'],spell:[{op:'draw',count:2}]})],{field:['a']},{shields:['st']});
 trigger.attack('a');tick(trigger.state,rnd,reactionMs);
 assert.ok(trigger.hand(1).includes('st'));assert.equal(trigger.state.players[1].hand.length,1);
});

test('a choice belongs to its player, surrender ends the game and an empty deck loses',()=>{
 const g=board([warrior('d',{enter:[{op:'oppDiscard',count:1,by:'owner'}]})],{hand:['d']},{hand:['blank','blank']});
 g.play('d');
 const ids=[g.state.pending.items[0].id];
 const {question}=g.state.pending;
 assert.throws(()=>act(g.state,0,{type:'pick',ids,question},rnd,0),/invalid_move/);
 assert.throws(()=>act(g.state,1,{type:'pick',ids:[1],question},rnd,0),/invalid_move/);
 assert.throws(()=>act(g.state,0,{type:'end'},rnd,0),/invalid_move/);
 assert.equal(view(g.state,0).choice,null);assert.equal(view(g.state,0).waiting,true);
 act(g.state,1,{type:'surrender'},rnd,0);
 assert.equal(g.state.winner,0);
 assert.throws(()=>act(g.state,0,{type:'end'},rnd,0),/game_over/);
 const empty=board([],{},{deck:['blank']});
 empty.end();assert.equal(empty.state.winner,0);
});

test('a description outside the grammar keeps the card out of the game',()=>{
 const raw=(text,kind='warrior')=>compileCard({id:'x',name:'x',kind,color:'red',cost:2,power:3000,rarity:'common',text});
 assert.deepEqual(raw('SA, DB; wejście: dobierz 7').enter,[{op:'draw',count:7}]);
 assert.equal(raw('lata i strzela laserem'),null);
 assert.equal(raw('wejście: wysadź planetę'),null);
 assert.equal(raw('zrób coś miłego','spell'),null);
});

// Prawdziwa lista kart nie jest w repozytorium; ten test działa tylko tam, gdzie leży lokalnie (CARD_LIST=ścieżka).
const listPath=process.env.CARD_LIST;
test('every card of the local list compiles and random games with them finish',{skip:!listPath||!existsSync(listPath)},()=>{
 const list=JSON.parse(readFileSync(listPath,'utf8')),defs=Object.fromEntries(list.map(c=>[c.id,c]));
 assert.deepEqual(list.filter(c=>!compileCard(c,list)).map(c=>c.id),[]);
 let seed=1;
 const random=n=>(seed=(seed*48271)%2147483647)%n;
 const played=new Set();
 for(let game=0;game<900;game++){
  const color=list[random(list.length)].color;
  const deck=()=>{const pool=list.filter(c=>c.color===color||random(4)===0),out=[];while(out.length<40){const c=pool[random(pool.length)];if(out.filter(id=>id===c.id).length<4)out.push(c.id);}return out;};
  const state=createGame({players:[{id:'a',name:'A',deck:deck()},{id:'b',name:'B',deck:deck()}],defs,rnd:random,now:0});
  let now=0;
  for(let step=0;step<3000&&state.winner===null;step++){
   now+=1000;
   if(state.pending){
    const {p,items,min,max}=state.pending,pool=items.map(i=>i.id),count=min+random(max-min+1),ids=[];
    while(ids.length<count)ids.push(...pool.splice(random(pool.length),1));
    act(state,p,{type:'pick',ids,question:state.pending.question},random,now);continue;
   }
   const options=moves(state,state.turn),all=[
    ...options.play.filter(m=>m.pay).map(m=>({type:'play',card:m.u,target:m.targets?.[random(m.targets.length)],mana:state.players[state.turn].mana.filter(x=>!x.tapped).map(x=>x.u)})),
    ...options.attack.map(m=>({type:'attack',attacker:m.u,target:m.targets[random(m.targets.length)]})),
   ];
   if(options.charge.length&&random(2))all.push({type:'charge',card:options.charge[random(options.charge.length)]});
   const action=all.length&&(random(4)||!options.end)?all[random(all.length)]:{type:'end'};
   assert.ok(action.type!=='end'||options.end||tick(state,random,now+turnMs),'stuck');
   if(state.winner!==null||(action.type==='end'&&!options.end))continue;
   if(action.type==='play')played.add(state.cards[action.card]);
   act(state,state.turn,action,random,now);
   view(state,0);view(state,1);
  }
  assert.ok(state.winner!==null,'game '+game+' did not finish');
 }
 assert.ok(played.size>list.length*0.9,'only '+played.size+' cards were played');
});

test('a Holo copy looks Holo only for the player who owns it',()=>{
 const ids=['a','b'],defs=Object.fromEntries(ids.map(id=>[id,{id,name:id,kind:'warrior',color:'red',cost:1,power:1000,rarity:'common',text:''}]));
 const deck=Array.from({length:40},(_,i)=>ids[i%2]);
 const state=createGame({players:[{id:'1',name:'A',deck,holo:ids},{id:'2',name:'B',deck}],defs,rnd:()=>0,now:0});
 const shown=view(state,0);
 assert.ok(shown.me.hand.every(entry=>shown.cards[entry.card].holo===true));
 const other=view(state,1);
 assert.ok(other.me.hand.every(entry=>!other.cards[entry.card].holo));
 // Zdarzenie dla animacji wskazuje tę samą kartę Holo co strefa.
 state.mulligan=null;
 const u=state.players[state.turn].hand[0];
 if(state.turn===0){
  act(state,0,{type:'charge',card:u},()=>0,1);
  const after=view(state,0),event=after.events.findLast(entry=>entry.type==='charge');
  assert.equal(after.cards[event.card].holo,true);
 }else assert.fail('the Holo owner should start');
});

// [57f]
const fresh=()=>{const deck=Array(40).fill('blank');let n=0;const random=max=>(n+=7)%max;return {state:createGame({players:[{id:'a',name:'A',deck},{id:'b',name:'B',deck}],defs:{blank:warrior('blank')},rnd:random,now:0}),random};};
const swap=(game,p,cards,now=1000)=>act(game.state,p,{type:'mulligan',cards},game.random,now);

test('mulligan swaps zero to five cards before they return to the deck, once, without touching shields',()=>{
 for(let count=0;count<=5;count++){
  const game=fresh(),{state}=game,player=state.players[0],hand=[...player.hand],shields=[...player.shields],top=player.deck.slice(0,count),chosen=hand.slice(0,count);
  assert.equal(moves(state,state.turn).end,false);
  assert.throws(()=>act(state,state.turn,{type:'end'},game.random,0),/invalid_move/);
  swap(game,0,chosen);
  assert.deepEqual(player.hand,[...hand.slice(count),...top]);
  assert.deepEqual(player.shields,shields);
  assert.equal(player.deck.length,30);
  assert.ok(chosen.every(u=>player.deck.includes(u)));
  assert.throws(()=>swap(game,0,[]),/invalid_move/);
  assert.deepEqual(view(state,1).mulligan,{done:false,opponentDone:true});
  assert.equal(view(state,1).events.find(e=>e.type==='mulligan').count,count);
  swap(game,1,[],2000);
  assert.equal(state.mulligan,null);
  assert.equal(view(state,0).deadline,2000+turnMs);
  assert.ok(moves(state,state.turn).end);
 }
});

test('mulligan refuses foreign, repeated or missing cards and keeps the hand after thirty seconds',()=>{
 const game=fresh(),{state}=game,hand=[...state.players[0].hand];
 for(const cards of [[state.players[1].hand[0]],[hand[0],hand[0]],[...hand,state.players[0].deck[0]],undefined])assert.throws(()=>swap(game,0,cards),/invalid_move/);
 swap(game,1,[state.players[1].hand[0]],10000);
 assert.equal(tick(state,game.random,mulliganMs-1),false);
 assert.equal(tick(state,game.random,mulliganMs),true);
 assert.equal(state.mulligan,null);
 assert.deepEqual(state.players[0].hand,hand);
 assert.equal(view(state,0).deadline,mulliganMs+turnMs);
 assert.throws(()=>swap(game,0,[]),/invalid_move/);
});

test('events carry the moves as data and never show the opponent a hidden card',()=>{
 const game=fresh(),{state,random}=game;
 swap(game,0,state.players[0].hand.slice(0,3));swap(game,1,[]);
 const mine=view(state,0).events.filter(e=>e.type==='draw'),theirs=view(state,1).events.filter(e=>e.type==='draw');
 assert.ok(mine.every(e=>e.mine&&e.u&&e.card));
 assert.ok(theirs.length===3&&theirs.every(e=>!e.mine&&!('u' in e)&&!('card' in e)));
 const p=state.turn,u=state.players[p].hand[0];
 act(state,p,{type:'charge',card:u},random,3000);
 assert.partialDeepStrictEqual(view(state,1-p).events.at(-1),{type:'charge',u,card:'blank',mine:false});

 const g=board([warrior('fast',{keywords:['SA']})],{field:['fast']});
 g.attack('fast');g.settle('min');
 const shield=view(g.state,0).events.find(e=>e.type==='shield');
 assert.ok(shield.u&&!('card' in shield));
 assert.equal(view(g.state,1).events.find(e=>e.type==='shield').card,'blank');
 assert.equal(view(g.state,0).events.find(e=>e.type==='attack').target,'player');
});

test('a fresh warrior is marked asleep unless it can attack at once, and choices say what they confirm',()=>{
 const g=board([warrior('plain'),warrior('fast',{keywords:['SA']}),warrior('wall',{keywords:['B']})],
  {hand:['plain','fast'],mana:Array(6).fill('mana')},{field:['wall']});
 g.play('plain');g.play('fast');
 assert.deepEqual(view(g.state,0).me.field.map(c=>c.asleep),[true,false]);
 assert.deepEqual(view(g.state,0).opponent.field.map(c=>c.asleep),[false]);
 g.attack('fast');
 assert.equal(view(g.state,1).choice.kind,'block');
});

test('a shield trigger asks with the „use” kind',()=>{
 const g=board([warrior('fast',{keywords:['SA']}),warrior('trap',{keywords:['ST']})],{field:['fast']},{shields:['trap']});
 g.attack('fast');
 while(g.state.pending&&!g.state.pending.title.startsWith('Shield Trigger'))g.pick(g.state.pending.items[0].id);
 assert.equal(view(g.state,1).choice.kind,'use');
});

// [57i] Płaci gracz: serwer sprawdza wybraną manę, nadmiar odznacza od ostatnio dodanej.
const paying=()=>{
 const g=board([warrior('card',{},{cost:3}),warrior('blue',{},{color:'blue'})],{hand:['card'],mana:['mana','mana','mana','blue','blue','blue','blue']},{});
 const mana=g.state.players[0].mana.map(m=>m.u),[r1,r2,r3,b1,b2,b3,b4]=mana;
 return {g,r1,r2,r3,b1,b2,b3,b4,
  play:(...chosen)=>act(g.state,0,{type:'play',card:g.u(0,'hand','card'),mana:chosen},rnd,0),
  tapped:()=>g.state.players[0].mana.filter(m=>m.tapped).map(m=>m.u)};
};

test('paying: too little, nothing, or no mana of the card colour keeps the card in hand',()=>{
 const t=paying();
 assert.throws(()=>t.play(),/mana_short/);
 assert.throws(()=>t.play(t.r1,t.r2),/mana_short/);
 assert.throws(()=>act(t.g.state,0,{type:'play',card:t.g.u(0,'hand','card'),mana:[]},rnd,0),/mana_short/);
 // Stara karta przeglądarki nie wysyła many: dostaje kod, który zna.
 assert.throws(()=>act(t.g.state,0,{type:'play',card:t.g.u(0,'hand','card')},rnd,0),/invalid_move/);
 assert.throws(()=>t.play(t.b1,t.b2,t.b3),/mana_color/);
 assert.throws(()=>t.play(t.b1,t.b2,t.b3,t.b4),/mana_color/);
 assert.deepEqual(t.tapped(),[]);assert.deepEqual(t.g.hand(0),['card']);
});

for(const [name,chosen,paid] of [
 ['the last added card is left untapped',['r1','b1','b2','b3'],['r1','b1','b2']],
 ['the only card of the colour stays even when added last',['b1','b2','b3','r1'],['r1','b1','b2']],
 ['one of two coloured cards can be dropped, then the other is protected',['b1','b2','r1','b3','r2'],['r1','b1','b2']],
 ['several extra cards, the only coloured one last',['b1','b2','b3','b4','r1'],['r1','b1','b2']],
])test('paying too much: '+name,()=>{
 const t=paying();
 t.play(...chosen.map(k=>t[k]));
 assert.deepEqual(t.tapped().sort(),paid.map(k=>t[k]).sort());
 assert.deepEqual(t.g.field(0),['card']);
});

test('paying with foreign, already tapped, repeated or malformed mana is rejected',()=>{
 const t=paying(),foreign=t.g.state.players[1].mana[0].u;
 assert.throws(()=>t.play(t.r1,t.r2,foreign),/invalid_move/);
 t.g.state.players[0].mana[2].tapped=true;
 assert.throws(()=>t.play(t.r1,t.r2,t.r3),/invalid_move/);
 assert.throws(()=>t.play(t.r1,t.r2,t.r2),/invalid_move/);
 assert.throws(()=>act(t.g.state,0,{type:'play',card:t.g.u(0,'hand','card'),mana:'x'},rnd,0),/invalid_move/);
 assert.deepEqual(t.tapped(),[t.r3]);assert.deepEqual(t.g.hand(0),['card']);
});

test('a card that cannot be afforded can still be tried, and is marked as such',()=>{
 const g=board([warrior('dear',{},{cost:9})],{hand:['dear','blank'],mana:['mana','mana']});
 assert.deepEqual(moves(g.state,0).play.map(m=>m.pay),[false,true]);
});

test('the server accepts the chosen mana in a play request',()=>{
 const body={action:'move',gameId:'00000000-0000-0000-0000-000000000000',move:{type:'play',card:1,mana:[2,3]}};
 assert.deepEqual(cardPlayInput(JSON.stringify(body)),body);
});

// [57j] Tabela z taska: 5 tarcz, jedna strzałka, numery od lewej.
for(const [marked,double,triple] of [[1,[1,2],[1,2,3]],[2,[2,3],[1,2,3]],[3,[3,4],[2,3,4]],[4,[4,5],[3,4,5]],[5,[5,4],[5,4,3]]])
 test('shield '+marked+' marked: a double and a triple breaker take the nearest ones, the right one first',()=>{
  const sorted=list=>[...list].sort();
  assert.deepEqual(sorted(fillShields([1,2,3,4,5],[marked],2)),sorted(double));
  assert.deepEqual(sorted(fillShields([1,2,3,4,5],[marked],3)),sorted(triple));
 });

test('shields with gaps, several arrows and too few shields',()=>{
 // Tarcze 3 już nie ma: sąsiadami 2 są 1 i 4.
 assert.deepEqual(fillShields([1,2,4,5],[2],2),[2,4]);
 assert.deepEqual(fillShields([1,2,4,5],[2],3),[2,4,1]);
 assert.deepEqual(fillShields([1,3,5],[5],2),[5,3]);
 assert.deepEqual(fillShields([1,2,3,4,5],[1,5],3),[1,5,4]);
 assert.deepEqual(fillShields([2,4],[4],3),[4,2]);
});

const aimBoard=(keywords=['SA'],b={})=>{
 const g=board([warrior('fast',{keywords}),warrior('wall',{keywords:['B']},{power:9000}),warrior('trap',{keywords:['ST']}),spell('st',{keywords:['ST'],spell:[{op:'draw',count:2}]})],{field:['fast']},b);
 const own=[...g.state.players[1].shields];
 return {g,own,go:(shields,type='attack',at=0)=>act(g.state,0,{type,attacker:g.u(0,'field','fast'),target:'player',shields},rnd,at)};
};

test('the shields pointed at by the arrows break, with the nearest ones for a breaker',()=>{
 for(const [keywords,marked,broken] of [[['SA'],[3],[3]],[['SA','DB'],[2],[2,3]],[['SA','TB'],[4],[2,3,4]]]){
  const {g,own,go}=aimBoard(keywords);
  go(marked.map(i=>own[i]));
  assert.equal(g.state.pending,null,'no question after the arrows');
  assert.deepEqual(own.filter(u=>!g.state.players[1].shields.includes(u)),broken.map(i=>own[i]));
 }
});

test('arrows on foreign, repeated or too many shields, or on a warrior attack, are refused',()=>{
 const {g,own,go}=aimBoard(['SA','DB'],{field:[{id:'wall',tapped:true}]});
 for(const shields of [[99999],[own[0],own[0]],own.slice(0,3),[g.state.players[0].shields[0]],'x'])
  for(const type of ['attack','aim'])assert.throws(()=>go(shields,type),/invalid_move/);
 assert.throws(()=>act(g.state,0,{type:'attack',attacker:g.u(0,'field','fast'),target:g.u(1,'field','wall'),shields:[own[0]]},rnd,0),/invalid_move/);
 assert.deepEqual(g.state.players[1].shields,own);assert.ok(!g.state.aim);
});

test('the opponent sees what the attacker points at, without the clock moving or cards leaking',()=>{
 const {g,own,go}=aimBoard(['SA']);
 const clock={...g.state.clock};
 go([own[2]],'aim',40000);
 assert.deepEqual(view(g.state,1).aim,{u:g.u(0,'field','fast'),target:'player',shields:[own[2]]});
 assert.equal(view(g.state,0).aim,null);
 assert.deepEqual(g.state.clock,clock);
 assert.ok(view(g.state,1).me.shields.every(s=>!s.card));
 assert.throws(()=>act(g.state,1,{type:'aim'},rnd,0),/invalid_move/);
 act(g.state,0,{type:'aim'},rnd,0);
 assert.equal(view(g.state,1).aim,null);
 go([own[2]],'aim');g.end();
 assert.equal(g.state.aim,null);
});

test('a blocker takes over the attack arrow, and after 20 seconds there is no block',()=>{
 for(const block of [true,false]){
  const {g,own,go}=aimBoard(['SA'],{field:['wall']});
  go([own[1]],'attack',1000);
  assert.deepEqual(view(g.state,1).attack,{u:g.u(0,'field','fast'),target:'player',shields:[own[1]]});
  assert.equal(view(g.state,1).deadline,1000+reactionMs);
  if(block){g.pick('wall');assert.deepEqual(g.field(0),[]);assert.equal(g.state.players[1].shields.length,5);continue;}
  assert.equal(tick(g.state,rnd,1000+reactionMs-1),false);
  tick(g.state,rnd,1000+reactionMs);
  assert.equal(g.state.pending,null);assert.equal(g.state.players[1].shields.length,4);assert.ok(!g.state.players[1].field[0].tapped);
 }
});

test('several shield triggers are asked one by one, 20 seconds each, and stay hidden unless used',()=>{
 const {g,own,go}=aimBoard(['SA','DB'],{shields:['trap','st','blank']});
 go([own[0],own[1]],'attack',0);
 const attacker=()=>JSON.stringify(view(g.state,0));
 assert.equal(view(g.state,1).choice.kind,'use');
 assert.equal(view(g.state,0).choice,null);
 assert.ok(!attacker().includes('trap')&&!attacker().includes('"st"'),'the attacker sees a hidden trigger');
 assert.equal(view(g.state,1).deadline,reactionMs);
 assert.equal(view(g.state,0).attack,null,'the arrow goes away once the shields break');
 assert.equal(view(g.state,1).triggers.length,2);assert.deepEqual(view(g.state,0).triggers,[]);
 // Pierwszy przepada po czasie, drugi dostaje nowe 20 s.
 tick(g.state,rnd,reactionMs);
 assert.equal(view(g.state,1).choice.kind,'use');
 assert.equal(view(g.state,1).deadline,2*reactionMs);
 assert.ok(!attacker().includes('trap'));
 assert.deepEqual(g.hand(1),['trap','st']);
 const kept=view(g.state,0).events.find(e=>e.type==='keep');
 assert.ok(!('u' in kept)&&!('card' in kept));
 g.pick('st');
 assert.equal(g.state.pending,null);assert.deepEqual(g.grave(1),['st']);
 assert.ok(attacker().includes('"st"'),'used cards are public');assert.ok(!attacker().includes('trap'));
});

test('the server takes aim and shield arrows in a move request',()=>{
 for(const type of ['aim','attack']){
  const body={action:'move',gameId:'00000000-0000-0000-0000-000000000000',move:{type,attacker:1,target:'player',shields:[2]}};
  assert.deepEqual(cardPlayInput(JSON.stringify(body)),body);
 }
});

test('an aim left when the turn runs out does not carry over to the next turn',()=>{
 const {g,own,go}=aimBoard(['SA']);
 go([own[0]],'aim');
 tick(g.state,rnd,turnMs);
 assert.equal(g.state.turn,1);assert.equal(view(g.state,0).aim,null);
});

test('a late answer does not fall into the next question',()=>{
 const {g,own,go}=aimBoard(['SA','DB'],{field:['wall'],shields:['trap','st','blank']});
 go([own[0],own[1]],'attack',0);
 const decline=question=>act(g.state,1,{type:'pick',ids:[],question},rnd,reactionMs);
 // „Nie blokuj” wysłane po limicie: tarcze już pękły i stoi pytanie o Shield Trigger.
 const block=view(g.state,1).choice.question;
 tick(g.state,rnd,reactionMs);
 assert.equal(view(g.state,1).choice.kind,'use');
 assert.throws(()=>decline(block),/invalid_move/);
 assert.throws(()=>decline(undefined),/invalid_move/);
 // To samo między kolejnymi Triggerami.
 const first=view(g.state,1).choice.question;
 decline(first);
 assert.equal(view(g.state,1).choice.kind,'use');
 assert.throws(()=>decline(first),/invalid_move/);
 assert.equal(g.state.pending.kind,'use');
 assert.deepEqual(cardPlayInput(JSON.stringify({action:'move',gameId:'00000000-0000-4000-8000-000000000000',move:{type:'pick',ids:[],question:1}})).move.question,1);
});

test('a marked shield that is gone before the strike is replaced, or asked about again',()=>{
 const gone=(keywords,marked,removed)=>{
  const {g,own,go}=aimBoard(keywords,{field:['wall']});
  go(marked.map(i=>own[i]),'attack',0);
  g.state.players[1].shields=g.state.players[1].shields.filter(u=>u!==own[removed]);
  g.pick();
  return {g,left:()=>own.map((u,i)=>g.state.players[1].shields.includes(u)?null:i).filter(i=>i!==null)};
 };
 assert.deepEqual(gone(['SA','DB'],[0,3],3).left(),[0,1,3]);
 const none=gone(['SA'],[2],2);
 assert.equal(none.g.state.pending.title,'Które tarcze rozbijasz?');
 assert.equal(none.g.state.players[1].shields.length,4);
});

test('another move takes the aim off the screen of the opponent',()=>{
 const g=board([warrior('fast',{keywords:['SA']})],{field:['fast'],hand:['blank']});
 act(g.state,0,{type:'aim',attacker:g.u(0,'field','fast'),target:'player'},rnd,0);
 assert.ok(view(g.state,1).aim);
 act(g.state,0,{type:'charge',card:g.u(0,'hand','blank')},rnd,0);
 assert.equal(view(g.state,1).aim,null);
});
