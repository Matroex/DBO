// [57c] Silnik gry karcianej: każdy rodzaj zdolności i zaklęcia na kartach testowych (bez listy kart gry).
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {compileCard} from '../src/cards/abilities.mjs';
import {createGame,act,tick,view,moves,stats,cost,turnMs,reactionMs} from '../src/cards/game.mjs';

const rnd=()=>0;
const warrior=(id,text='',extra={})=>({id,name:id,kind:'warrior',color:'red',cost:2,power:3000,rarity:'common',text,character:id,race:'Demon',...extra});
const spell=(id,text,extra={})=>({id,name:id,kind:'spell',color:'red',cost:2,rarity:'common',text,...extra});

// Plansza testowa: `a` i `b` to strefy gracza na ruchu i przeciwnika, podane listami id kart.
function board(cards,a={},b={}){
 const defs=Object.fromEntries([warrior('mana'),warrior('blank'),...cards].map(c=>[c.id,c]));
 const deck=Array(40).fill('blank');
 const state=createGame({players:[{id:'a',name:'A',deck},{id:'b',name:'B',deck}],defs,rnd,now:0});
 state.turn=0;state.turnNo=3;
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
  play:(cardId,target)=>act(state,state.turn,{type:'play',card:u(state.turn,'hand',cardId),target},rnd,0),
  attack:(cardId,target='player')=>act(state,0,{type:'attack',attacker:u(0,'field',cardId),target:target==='player'?target:u(1,'field',target)},rnd,0),
  // Wybór po nazwach kart albo po identyfikatorach z `choice`.
  pick:(...wanted)=>{
   const {p,items}=state.pending,left=[...items];
   const chosen=wanted.map(w=>typeof w==='number'?w:left.splice(left.findIndex(i=>state.cards[i.id]===w),1)[0].id);
   act(state,p,{type:'pick',ids:chosen},rnd,0);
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
 const g=board([warrior('blue1','',{color:'blue'}),warrior('cheap','Twoje Demony kosztują 9 mniej',{race:'Android'}),warrior('demon','',{cost:5})],
  {hand:['blue1','demon','cheap','blank','blank'],mana:['mana','mana']});
 assert.throws(()=>g.play('blue1'),/invalid_move/);
 act(g.state,0,{type:'charge',card:g.u(0,'hand','blank')},rnd,0);
 assert.throws(()=>act(g.state,0,{type:'charge',card:g.u(0,'hand','blank')},rnd,0),/invalid_move/);
 g.play('cheap');
 assert.equal(cost(g.state,0,compileCard(warrior('demon','',{cost:5}))),1);
 g.play('demon');
 assert.deepEqual(g.field(0),['cheap','demon']);
 assert.equal(g.state.players[0].mana.filter(m=>!m.tapped).length,0);
});

test('summoning sickness, SA, NG, hunting untapped warriors and breaking one, two or three shields',()=>{
 const g=board([warrior('plain'),warrior('fast','SA, DB'),warrior('huge','SA, TB'),warrior('noface','NG, SA'),warrior('hunter','SA, może atakować odkręconych wojowników'),warrior('prey')],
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
 const g=board([warrior('attacker','PA+2000'),warrior('wall','B',{power:4000}),warrior('slayer','SL',{power:1000}),warrior('big','',{power:9000})],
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

 const limits=board([warrior('a','nie blokują go wojownicy do 5000'),warrior('b','nie blokują go wojownicy o koszcie do 4'),warrior('c','NB'),
  warrior('d','nie blokują go wojownicy słabsi niż 6000'),warrior('wall','B',{power:5000,cost:4})],{field:['a','b','c','d']},{field:['wall']});
 for(const id of ['a','b','c','d']){limits.attack(id);assert.notEqual(limits.state.pending?.p,1,id);limits.settle('min');}

 const beats=board([warrior('ackman','wygrywa walkę z wojownikami z B',{power:100}),warrior('wall','B',{power:9000}),warrior('passive','B, nie blokuje')],
  {field:['ackman']},{field:['wall','passive']});
 beats.attack('ackman');
 assert.deepEqual(beats.state.pending.items.map(i=>beats.state.cards[i.id]),['wall']);
 beats.pick('wall');
 assert.deepEqual(beats.grave(1),['wall']);assert.deepEqual(beats.field(0),['ackman']);
});

test('evolution sits on a matching character, attacks at once and leaves as a whole stack',()=>{
 const g=board([warrior('goku','',{character:'Goku'}),warrior('ssj','EW: Goku albo Vegeta; DB',{character:'Goku',power:7000}),spell('back','cofnij ewolucję: zdejmij górną kartę z wojownika na rękę właściciela'),spell('kill','zniszcz 1 wojownika')],
  {hand:['ssj','back','kill'],field:['goku'],mana:Array(20).fill('mana')});
 assert.throws(()=>g.play('ssj'),/invalid_move/);
 g.play('ssj',g.u(0,'field','goku'));
 assert.deepEqual(g.field(0),['ssj']);assert.ok(moves(g.state,0).attack.length);
 g.play('back');
 assert.deepEqual(g.field(0),['goku']);assert.ok(g.hand(0).includes('ssj'));
 g.play('ssj',g.u(0,'field','goku'));
 g.state.players[1].field.push({...g.state.players[0].field.pop(),owner:1});
 g.play('kill');
 assert.deepEqual(g.grave(1).sort(),['goku','ssj']);
});

test('static power: conditions, auras, per-card bonuses and whole-game boosts',()=>{
 const g=board([
  warrior('a','+1000 za każdego innego Saiyana',{race:'Saiyanin'}),warrior('b','Twoi Saiyanie mają +1000',{race:'Saiyanin'}),
  warrior('c','+4000 i DB, gdy masz friend'),warrior('friend','dobierz kartę, gdy masz a'),warrior('d','SA, gdy masz friend'),
  warrior('e','+4000, gdy Twoja tarcza została rozbita w tej grze'),warrior('f','+1000 za każdą rozbitą swoją tarczę'),
  warrior('h','przy ataku +1000 za każdą czerwoną kartę na Twoim cmentarzu'),warrior('v','+6000 przeciw Majinom'),warrior('maj','',{race:'Majin'}),
  warrior('s','Twój goku ma +3000'),warrior('goku'),warrior('boost','wejście: Twoi Nameczanie mają +3000 do końca gry'),warrior('nam','',{race:'Nameczanin'}),
  warrior('k','Twoje Demony mają SA'),warrior('andek','Twoje Androidy mają +2000'),warrior('and','',{race:'Android'}),warrior('plus','+3000, gdy masz a')],
  {field:['a','b','c','friend','d','e','f','h','v','s','goku','nam','k','andek','and','plus'],grave:['blank','blank'],hand:['boost','friend']},{field:['maj']});
 assert.equal(power(g,0,'a'),5000,'no other Saiyan counts itself; its own race aura applies');
 assert.equal(power(g,0,'c'),7000);assert.ok(has(g,0,'c','DB'));assert.ok(has(g,0,'d','SA'));
 assert.equal(power(g,0,'plus'),6000);
 assert.equal(power(g,0,'e'),3000);
 g.state.players[0].brokenShields=2;
 assert.equal(power(g,0,'e'),7000);assert.equal(power(g,0,'f'),5000);
 assert.equal(power(g,0,'h',{attacking:true}),5000);
 assert.equal(power(g,0,'v',{versus:creature(g,1,'maj')}),9000);
 assert.equal(power(g,0,'goku'),6000);
 assert.equal(power(g,0,'and'),5000);
 assert.ok(has(g,0,'c','SA'),'Demons get SA from the aura');
 g.play('boost');
 assert.equal(power(g,0,'nam'),6000);
 const before=g.state.players[0].hand.length;
 g.play('friend');
 assert.equal(g.state.players[0].hand.length,before,'the enter draw replaces the card played');
});

test('enter effects: draw, discard, search, mana, peek and recovering cards',()=>{
 const g=board([warrior('d','wejście: dobierz 2, odrzuć 1'),warrior('one','wejście: dobierz kartę'),warrior('s','wejście: poszukaj w talii Trunks Z'),warrior('tz','',{name:'Trunks Z'}),
  warrior('r','wejście: poszukaj Majina w talii'),warrior('maj','',{race:'Majin'}),warrior('m','wejście: 2 karty z talii do many'),
  warrior('h','wejście: karta z many na rękę'),warrior('g','wejście: karta z cmentarza na rękę'),warrior('v','wejście: obejrzyj 3 karty z talii, weź 1'),warrior('z','wejście: odzyskaj zaklęcie z cmentarza'),spell('old','dobierz 2')],
  {hand:['d','one','s','r','m','h','g','v','z'],mana:Array(30).fill('mana'),deck:['blank','blank','blank','maj','tz','blank','blank','blank','blank','blank','blank','blank'],grave:['old']});
 const size=()=>g.state.players[0].hand.length,mana=()=>g.state.players[0].mana.length;
 let before=size();g.play('d');g.pick('blank');assert.equal(size(),before);
 before=size();g.play('one');assert.equal(size(),before);
 g.play('s');g.pick('tz');assert.ok(g.hand(0).includes('tz'));
 g.play('r');g.settle();assert.ok(g.hand(0).includes('maj'));
 let cards=mana();g.play('m');assert.equal(mana(),cards+2);
 cards=mana();g.play('h');g.pick(g.state.pending.items[0].id);assert.equal(mana(),cards-1);
 g.play('z');assert.ok(g.hand(0).includes('old'));
 before=size();g.play('v');g.pick(g.state.pending.items[0].id);assert.equal(size(),before);
 g.state.players[0].grave=[g.state.players[0].hand.pop()];
 g.play('g');assert.equal(g.state.players[0].grave.length,0);
});

test('enter effects: tap, bounce, destroy, send to mana, sacrifices and discards',()=>{
 const g=board([warrior('t','wejście: zakręć 2 wojowników przeciwnika'),warrior('ta','wejście: zakręć wszystkich wojowników o sile do 3000'),warrior('t1','wejście: zakręć wojownika'),
  warrior('k','wejście: zniszcz wojownika o sile do 6000'),warrior('kb','wejście: zniszcz wojownika z B'),warrior('kbp','wejście: zniszcz wojownika z B o sile do 3000'),
  warrior('r','wejście: cofnij wojownika do ręki właściciela'),warrior('r2','wejście: cofnij do rąk 2 wojowników'),warrior('tm','wejście: wojownik przeciwnika idzie do jego many'),
  warrior('beerus','wejście: przeciwnik niszczy 2 swoich wojowników'),warrior('disc','wejście: przeciwnik odrzuca kartę'),warrior('disc2','wejście: przeciwnik odrzuca 2 karty'),
  warrior('own','wejście: rozbij 1 swoją tarczę'),warrior('eye','wejście: podejrzyj 1 tarczę'),warrior('others','wejście: cofnij wszystkich innych wojowników do rąk'),
  warrior('wall','B',{power:2000}),warrior('p1'),warrior('p2'),warrior('p3')],
  {hand:['t','ta','t1','k','kb','kbp','r','r2','tm','beerus','disc','disc2','own','eye','others'],mana:Array(40).fill('mana')},
  {field:['wall','p1','p2','p3','p1','p2'],hand:['blank','p1','p2','p3']});
 const enemy=g.state.players[1],tapped=()=>enemy.field.filter(c=>c.tapped).length;
 g.play('t');g.pick('p1','p2');assert.equal(tapped(),2);
 g.play('t1');g.pick('p3');assert.equal(tapped(),3);
 g.play('ta');assert.equal(tapped(),6);
 g.play('kbp');assert.deepEqual(g.grave(1),['wall']);
 enemy.field.push({u:enemy.grave.pop(),under:[],owner:1,tapped:false,entered:1,mods:[],absorbed:[]});
 g.play('kb');assert.deepEqual(g.grave(1),['wall']);
 g.play('k');g.pick('p1');assert.equal(enemy.field.length,4);
 g.play('r');assert.ok(g.state.pending.items.every(i=>g.state.cards[i.id]!=='r'),'the source never bounces itself');g.pick('p3');
 assert.equal(enemy.field.length,3);
 let mana=enemy.mana.length;g.play('tm');g.pick('p2');assert.equal(enemy.mana.length,mana+1);
 let hand=enemy.hand.length;g.play('disc');assert.equal(g.state.pending.p,1);g.settle('min');assert.equal(enemy.hand.length,hand-1);
 hand=enemy.hand.length;g.play('disc2');assert.equal(g.state.pending.p,1);g.settle('min');assert.equal(enemy.hand.length,hand-2);
 const all=g.field(0).length+g.field(1).length;
 g.play('r2');g.settle();assert.equal(g.field(0).length+g.field(1).length,all-1);
 g.play('beerus');assert.equal(g.field(1).length,0);
 const shields=g.state.players[0].shields.length;g.play('own');g.settle();assert.equal(g.state.players[0].shields.length,shields-1);assert.equal(g.state.players[0].brokenShields,1);
 g.play('eye');g.settle();assert.equal(g.state.players[0].seen.length,1);
 assert.equal(view(g.state,1).log.some(entry=>entry.text.startsWith('Pod tarczą')),false,'a peek stays private');
 g.play('others');assert.deepEqual(g.field(0),['others']);
});

test('enter effects that wipe the board',()=>{
 const g=board([warrior('black','wejście: zniszcz wszystkich nieczarnych wojowników',{color:'black'}),warrior('small','wejście: zniszcz wszystkich wojowników do 2000'),warrior('tiny','',{power:2000}),warrior('dark','',{color:'black'}),warrior('red')],
  {hand:['small','black'],field:['tiny','red']},{field:['tiny','dark','red']});
 g.play('small');assert.deepEqual(g.field(0),['red','small']);assert.deepEqual(g.field(1),['dark','red']);
 g.state.players[0].mana.push({u:9999,tapped:false});g.state.cards[9999]='dark';
 g.play('black');assert.deepEqual(g.field(0),['black']);assert.deepEqual(g.field(1),['dark']);
});

test('special enters: absorb, swap strength, steal and give back',()=>{
 const g=board([warrior('cell','wejście: zniszcz swojego Androida, Cell dostaje jego zdolności',{race:'Android'}),warrior('a16','B, NG',{race:'Android'}),
  warrior('ginyu','wejście: zamień się siłą z wojownikiem; Ginyu Force kosztują 1 mniej',{power:4000}),warrior('giant','',{power:9000}),
  warrior('bebi','wejście: przejmij wojownika o sile do 3000, póki Bebi żyje'),warrior('loot'),spell('kill','zniszcz 1 wojownika')],
  {hand:['cell','ginyu','bebi','kill'],field:['a16'],mana:Array(20).fill('mana')},{field:['giant','loot']});
 g.play('cell');
 assert.deepEqual(g.field(0),['cell']);assert.ok(has(g,0,'cell','B'));assert.ok(has(g,0,'cell','NG'));
 g.play('ginyu');g.pick('giant');
 assert.equal(power(g,0,'ginyu'),9000);assert.equal(power(g,1,'giant'),4000);
 g.play('bebi');
 assert.ok(g.field(0).includes('loot'));assert.ok(!moves(g.state,0).attack.some(m=>g.state.cards[m.u]==='loot'));
 g.state.players[1].field.push(...g.state.players[0].field.splice(g.state.players[0].field.indexOf(creature(g,0,'bebi')),1));
 g.play('kill');g.pick('bebi');
 assert.ok(g.field(1).includes('loot'),'the stolen warrior returns when Bebi leaves');
});

test('special enters: hand-mana swap, quick evolution, choose one or two and summon from the deck',()=>{
 const g=board([warrior('j','wejście: zamień do 2 kart między ręką a maną'),warrior('ro','wejście: Twój wojownik może od razu ewoluować za 2 mniej'),
  warrior('base','',{character:'Buu'}),warrior('evo','EW: Buu; DB',{character:'Buu',cost:4,power:8000}),warrior('x'),warrior('y'),
  warrior('smok','wejście: wybierz jedno: dobierz 3, 2 karty z cmentarza na rękę albo 2 karty z talii do many',{name:'Smok Ziemi'}),
  warrior('big','wejście: dwa z efektów Smoka Ziemi'),warrior('daimao','wejście: wystaw z talii wojownika o koszcie do 3')],
  {hand:['j','ro','evo','x','y','smok','big','daimao'],field:['base'],mana:Array(30).fill('mana')});
 const me=g.state.players[0];
 g.play('j');g.pick('x');g.pick(g.state.pending.items[0].id);
 assert.ok(!g.hand(0).includes('x'));assert.ok(g.ids(0,'mana').includes('x'));
 g.play('ro');g.pick('evo');assert.ok(g.field(0).includes('evo'));
 let size=me.hand.length;g.play('smok');g.pick(0);assert.equal(me.hand.length,size+2);
 let mana=me.mana.length;size=me.hand.length;g.play('big');g.pick(0,2);assert.equal(me.mana.length,mana+2);assert.equal(me.hand.length,size+2);
 const field=me.field.length;g.play('daimao');g.pick(g.state.pending.items[0].id);assert.equal(me.field.length,field+2);
});

test('death effects and where destroyed cards go',()=>{
 const g=board([warrior('v','zgon: zniszcz wojownika o sile do 4000'),warrior('cz','zgon: dobierz 2'),warrior('cp','zgon: wraca na rękę'),warrior('dg','zgon: idzie do many'),warrior('mb','zgon: wraca do many odkręcony'),
  warrior('kiwi','zgon: przeciwnik odrzuca kartę'),warrior('bardock','zgon: Twój goku kosztuje 3 mniej do końca gry'),spell('boom','zniszcz wszystkich wojowników z siłą do 5000, obu graczy'),warrior('mine')],
  {hand:['boom','blank'],field:['mine']},{field:['v','cz','cp','dg','mb','kiwi','bardock']});
 const before=g.state.players[1].hand.length;
 g.play('boom');g.settle('min');
 assert.ok(g.hand(1).includes('cp'));
 assert.deepEqual(g.ids(1,'mana').slice(-2).sort(),['dg','mb']);
 assert.ok(g.state.players[1].hand.length>=before+2);
 assert.equal(cost(g.state,1,compileCard(warrior('goku','',{cost:5}))),2);
 assert.equal(g.state.winner,null);

 const chaotzu=board([warrior('ch','zgon: zniszcz też atakującego o koszcie do 4',{power:100}),warrior('hit','',{power:9000,cost:3})],{field:['hit']},{field:[{id:'ch',tapped:true}]});
 chaotzu.attack('hit','ch');assert.deepEqual(chaotzu.field(0),[]);

 const enma=board([warrior('enma','zniszczeni wojownicy przeciwnika idą do many'),warrior('mine'),spell('kill','zniszcz 1 wojownika')],{hand:['kill'],field:['enma']},{field:['mine']});
 enma.play('kill');assert.equal(enma.ids(1,'mana').at(-1),'mine');
});

test('attack triggers, shield triggers, burnt shields and the spell lock',()=>{
 const g=board([warrior('goku','przy ataku: dobierz kartę'),warrior('tr','przy ataku: zakręć wojownika'),warrior('gg','przy ataku: zniszcz wojownika z B'),warrior('wall','B'),warrior('idle')],
  {field:['goku','tr','gg']},{field:['wall','idle']});
 g.attack('gg');assert.deepEqual(g.grave(1),['wall']);g.settle('min');
 g.attack('tr');assert.ok(creature(g,1,'idle').tapped);g.settle('min');
 const hand=g.state.players[0].hand.length;g.attack('goku');assert.equal(g.state.players[0].hand.length,hand+1);

 const discard=board([warrior('frost','przy ataku: gdy przeciwnik ma 4+ kart, odrzuca losową'),warrior('gold','przy ataku: przeciwnik odrzuca kartę')],
  {field:['frost','gold']},{hand:['blank','blank','blank','blank']});
 discard.attack('frost');discard.settle('min');assert.equal(discard.state.players[1].hand.length,4,'three left after the discard, plus the shield');
 discard.attack('gold');assert.equal(discard.state.pending.p,1);discard.settle('min');assert.equal(discard.state.players[1].hand.length,4);

 const shields=board([spell('st','ST. zniszcz 1 wojownika'),warrior('gine','ST, B'),warrior('a'),warrior('b')],
  {field:['a','b']},{shields:['st','gine','blank','blank','blank']});
 shields.attack('a');shields.pick('st');
 assert.equal(shields.state.pending.p,1,'the trigger is offered to the defender');
 shields.pick('st');assert.equal(shields.state.pending.p,1);shields.pick('a');
 assert.deepEqual(shields.field(0),['b']);assert.deepEqual(shields.grave(1),['st']);
 shields.attack('b');shields.pick('gine');shields.pick('gine');assert.ok(shields.field(1).includes('gine'));

 const burn=board([warrior('gohan','rozbite tarcze idą na cmentarz'),warrior('gine','ST, B')],{field:['gohan']},{shields:['gine','gine']});
 burn.attack('gohan');burn.settle('min');
 assert.deepEqual(burn.grave(1),['gine']);assert.equal(burn.state.players[1].hand.length,0);assert.equal(burn.state.pending,null);

 const lock=board([warrior('ui','przeciwnik rzuca tylko żółte zaklęcia'),spell('red','dobierz 2'),spell('yellow','dobierz 2',{color:'yellow'})],
  {hand:['red','yellow'],mana:['mana','mana','yellow','mana']},{field:['ui']});
 assert.throws(()=>lock.play('red'),/invalid_move/);
 lock.play('yellow');
});

test('spells: tapping, bouncing, destroying, mana and hand attack',()=>{
 const spells={
  tapAll:'zakręć wszystkich wojowników przeciwnika',tap2:'zakręć do 2 wojowników przeciwnika',tapCost:'zakręć wojownika o koszcie do 3',
  kill4:'zniszcz wojownika o sile do 4000',kill2:'zniszcz do 2 wojowników o sile do 4000',killTapped:'zniszcz 1 zakręconego wojownika',killAttacked:'zniszcz wojownika, który zaatakował w tej turze',
  exile:'usuń z gry 1 wojownika (nie trafia na cmentarz)',absorb:'zniszcz swojego wojownika i wojownika przeciwnika',sac:'zniszcz swojego wojownika i dobierz 3',pact:'zniszcz swojego wojownika: następny kosztuje 3 mniej',
  bounce:'wojownik o koszcie do 6 wraca na rękę właściciela',bounceP:'cofnij na rękę wojownika o sile do 4000',bounce2:'cofnij na rękę do 2 wojowników',
  tele:'cofnij na rękę zakręconego wojownika i dobierz kartę',kai:'cofnij swojego wojownika na rękę i dobierz kartę',wave:'cofnij na rękę wszystkich wojowników o sile do 3000',
  seal:'wojownik przeciwnika o sile do 5000 idzie do jego many',burnMana:'zniszcz 1 kartę z many przeciwnika',planet:'przeciwnik niszczy 1 kartę ze swojej many i 1 wojownika',
  limit:'obaj gracze zostawiają w manie po 5 kart, resztę na cmentarz',rand:'przeciwnik odrzuca 1 losową kartę',rand2:'przeciwnik odrzuca 2 losowe karty',all:'przeciwnik odrzuca całą rękę',
  look:'Charger; przeciwnik odrzuca 1 kartę',scout:'obejrzyj rękę przeciwnika i wybierz 1 kartę do odrzucenia',thief:'przenieś 1 tarczę przeciwnika na jego cmentarz',
  copy:'przeciwnik pokazuje rękę; skopiuj jedno jego zaklęcie i użyj',nova:'zniszcz wszystkich wojowników o sile do 6000',rubber:'wojownik z cmentarza na rękę i zniszcz wojownika z B o sile do 3000',loot:'dobierz 2',
 };
 const cards=[...Object.entries(spells).map(([id,text])=>spell(id,text)),warrior('mine'),warrior('a'),warrior('b'),warrior('c'),warrior('wall','B')];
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
  wall:'połóż kartę z wierzchu talii na swoje tarcze i zakręć 1 wojownika',ring:'połóż 2 karty z wierzchu talii na swoje tarcze',radar:'obejrzyj 1 tarczę przeciwnika albo swoją',
  ramp:'1 karta z talii do many',ramp2:'2 karty z talii do many',unlock:'1 karta z talii do many, a 1 z many na rękę',gift:'karta z cmentarza do many',regen:'karta z many albo cmentarza na rękę',
  pod:'2 wojowników z cmentarza na rękę',revive:'wojownik o koszcie do 5 z cmentarza wraca na stół',wish:'wojownik o koszcie do 6 z many na stół',zen:'wojownik z cmentarza wraca na rękę i odkręć swoich wojowników',
  findSpell:'poszukaj w talii zaklęcia i weź na rękę',porunga:'poszukaj w talii dowolnego wojownika i weź na rękę',cheap:'poszukaj w talii karty o koszcie do 3 i weź na rękę',
  lab:'obejrzyj 5 kart z talii, weź 2',elders:'weź na rękę do 2 ewolucji z wierzchnich 5 kart talii',roots:'za każdego Twojego wojownika z siłą 5000+ dobierz kartę',
  train:'Twoi wojownicy mają +3000 do końca tury',honor:'Twoi wojownicy mogą w tej turze atakować odkręconych wojowników',buu:'Twoi wojownicy mają SA w tej turze i wracają na rękę na końcu tury',
  nimbus:'Twój wojownik nie może być zablokowany w tej turze',trick:'Twój wojownik nie może być atakowany do Twojej następnej tury',dark:'Twój wojownik ma SL i jest niszczony na końcu tury',
  maka:'Twój wojownik ma +4000 i SL do końca tury',sword:'Twój wojownik ma DB i +2000 do końca tury',giga:'Twój wojownik ma +6000 i DB, gdy atakuje, do końca tury',
  wrath:'Twój wojownik ma PA+4000 w tej turze',sign:'Twój wojownik ma SA i +2000',senzu:'odkręć wszystkich swoich wojowników; mają B do Twojej następnej tury',
  curse:'wojownicy przeciwnika do końca jego tury nie mogą atakować',bond:'ewolucja w tej turze kosztuje 3 mniej',ginyu:'2 wojowników do końca tury zamienia się siłą',
  more:'Charger; dobierz kartę',ki:'Twoi wojownicy nie mogą być niszczeni do Twojej następnej tury',kill:'zniszcz wszystkich wojowników o sile do 6000',
 };
 const cards=[...Object.entries(spells).map(([id,text])=>spell(id,text)),warrior('mine'),warrior('evo','EW: mine',{character:'mine'}),warrior('foe','',{power:9000})];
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
 const swapped=cast('ginyu');assert.equal(power(swapped,0,'mine'),9000);assert.equal(power(swapped,1,'foe'),3000);
 assert.equal(me('more').mana.length,11);assert.equal(me('more').hand.length,1);
 const barrier=cast('ki',{hand:['ki','kill']});barrier.play('kill');assert.deepEqual(barrier.field(0),['mine']);
});

test('end of turn: return, destroy now or on the next turn, untap',()=>{
 const g=board([warrior('ret','SA, wraca na rękę na końcu tury'),warrior('die','niszczony na końcu tury'),warrior('later','niszczony na końcu Twojej następnej tury'),warrior('my','odkręca się na końcu tury')],
  {hand:['later'],field:['ret','die',{id:'my',tapped:true}]});
 g.play('later');g.end();
 assert.deepEqual(g.field(0),['my','later']);assert.equal(creature(g,0,'my').tapped,false);assert.ok(g.hand(0).includes('ret'));
 assert.equal(g.state.turn,1);g.end();g.end();
 assert.deepEqual(g.field(0),['my']);
});

test('winning fights: untap once, untap always, grow, die; a taunt and forced attacks',()=>{
 const g=board([warrior('tf','po ataku zostaje odkręcony raz na turę'),warrior('a19','po wygranej walce odkręca się',{power:5000}),warrior('ego','+3000 po każdej wygranej walce',{power:5000}),
  warrior('yamu','niszczony po wygranej walce',{power:5000}),warrior('weak','',{power:100})],
  {field:['tf','a19','ego','yamu']},{field:[{id:'weak',tapped:true},{id:'weak',tapped:true},{id:'weak',tapped:true}]});
 g.attack('tf');g.settle('min');assert.equal(creature(g,0,'tf').tapped,false);g.attack('tf');g.settle('min');assert.equal(creature(g,0,'tf').tapped,true);
 g.attack('a19','weak');assert.equal(creature(g,0,'a19').tapped,false);
 g.attack('ego','weak');assert.equal(power(g,0,'ego'),8000);
 g.attack('yamu','weak');assert.ok(!g.field(0).includes('yamu'));

 const satan=board([warrior('satan','gdy zakręcony, przeciwnik musi atakować jego'),warrior('mad','atakuje w każdej turze, jeśli może')],
  {field:['mad']},{field:[{id:'satan',tapped:true}]});
 assert.deepEqual(moves(satan.state,0).attack[0].targets,[satan.u(1,'field','satan')]);
 assert.throws(()=>satan.end(),/must_attack/);
 satan.attack('mad','satan');satan.end();

 const provoke=board([warrior('bab','wejście: wojownik przeciwnika musi atakować w jego turze'),warrior('foe')],{hand:['bab']},{field:['foe']});
 provoke.play('bab');provoke.end();
 assert.throws(()=>provoke.end(),/must_attack/);
});

test('untargetable and untappable warriors: single effects skip them, mass effects do not',()=>{
 const g=board([warrior('god','nie można go wybrać zaklęciem ani efektem'),warrior('jiren','nie można go wybrać ani zakręcić'),spell('kill','zniszcz 1 wojownika'),spell('tapAll','zakręć wszystkich wojowników przeciwnika'),spell('nova','zniszcz wszystkich wojowników o sile do 6000')],
  {hand:['kill','tapAll','nova']},{field:['god','jiren']});
 g.play('kill');assert.equal(g.field(1).length,2);
 g.play('tapAll');assert.deepEqual(g.state.players[1].field.map(c=>c.tapped),[true,false]);
 g.play('nova');assert.deepEqual(g.field(1),[]);
});

test('clocks: a turn lasts 90 s, a reaction 20 s, and a timeout forfeits only the move',()=>{
 const g=board([warrior('a'),warrior('wall','B',{power:9000})],{field:['a']},{field:['wall']});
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
 const late=board([warrior('d','wejście: dobierz 2, odrzuć 1')],{hand:['d']});
 late.play('d');
 tick(late.state,rnd,turnMs);
 assert.equal(late.state.pending,null);assert.equal(late.state.turn,1);assert.equal(late.state.players[0].grave.length,1);

 // Nieodpowiedziany Shield Trigger przepada.
 const trigger=board([warrior('a'),spell('st','ST. dobierz 2')],{field:['a']},{shields:['st']});
 trigger.attack('a');tick(trigger.state,rnd,reactionMs);
 assert.ok(trigger.hand(1).includes('st'));assert.equal(trigger.state.players[1].hand.length,1);
});

test('a choice belongs to its player, surrender ends the game and an empty deck loses',()=>{
 const g=board([warrior('d','wejście: przeciwnik odrzuca kartę')],{hand:['d']},{hand:['blank','blank']});
 g.play('d');
 const ids=[g.state.pending.items[0].id];
 assert.throws(()=>act(g.state,0,{type:'pick',ids},rnd,0),/invalid_move/);
 assert.throws(()=>act(g.state,1,{type:'pick',ids:[1]},rnd,0),/invalid_move/);
 assert.throws(()=>act(g.state,0,{type:'end'},rnd,0),/invalid_move/);
 assert.equal(view(g.state,0).choice,null);assert.equal(view(g.state,0).waiting,true);
 act(g.state,1,{type:'surrender'},rnd,0);
 assert.equal(g.state.winner,0);
 assert.throws(()=>act(g.state,0,{type:'end'},rnd,0),/game_over/);
 const empty=board([],{},{deck:['blank']});
 empty.end();assert.equal(empty.state.winner,0);
});

test('a description outside the grammar keeps the card out of the game',()=>{
 assert.equal(compileCard(warrior('x','lata i strzela laserem')),null);
 assert.equal(compileCard(warrior('x','wejście: wysadź planetę')),null);
 assert.equal(compileCard(spell('x','zrób coś miłego')),null);
});

// Prawdziwa lista kart nie jest w repozytorium; ten test działa tylko tam, gdzie leży lokalnie (CARD_LIST=ścieżka).
const listPath=process.env.CARD_LIST;
test('every card of the local list compiles and random games with them finish',{skip:!listPath||!existsSync(listPath)},()=>{
 const list=JSON.parse(readFileSync(listPath,'utf8')),defs=Object.fromEntries(list.map(c=>[c.id,c]));
 assert.deepEqual(list.filter(c=>!compileCard(c,list)).map(c=>c.id),[]);
 let seed=1;
 const random=n=>(seed=(seed*48271)%2147483647)%n;
 const played=new Set();
 for(let game=0;game<600;game++){
  const color=list[random(list.length)].color;
  const deck=()=>{const pool=list.filter(c=>c.color===color||random(4)===0),out=[];while(out.length<40){const c=pool[random(pool.length)];if(out.filter(id=>id===c.id).length<4)out.push(c.id);}return out;};
  const state=createGame({players:[{id:'a',name:'A',deck:deck()},{id:'b',name:'B',deck:deck()}],defs,rnd:random,now:0});
  let now=0;
  for(let step=0;step<3000&&state.winner===null;step++){
   now+=1000;
   if(state.pending){
    const {p,items,min,max}=state.pending,pool=items.map(i=>i.id),count=min+random(max-min+1),ids=[];
    while(ids.length<count)ids.push(...pool.splice(random(pool.length),1));
    act(state,p,{type:'pick',ids},random,now);continue;
   }
   const options=moves(state,state.turn),all=[
    ...options.play.map(m=>({type:'play',card:m.u,target:m.targets?.[random(m.targets.length)]})),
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
