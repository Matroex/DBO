// [57c] Silnik gry karcianej: czysty stan w JSON-ie, bez bazy i bez sieci.
// Wszystko, co trzeba wykonać, leży w kolejce `queue`; zadanie, które potrzebuje decyzji gracza,
// wraca na jej początek i czeka w `pending`. Zadanie pyta o wszystko, zanim cokolwiek zmieni.
import {compileCard} from './abilities.mjs';

export const turnMs=90000,reactionMs=20000,mulliganMs=30000;
const shieldCount=5,handSize=5,logLimit=80,eventLimit=80;
const compiled=new WeakMap();
const def=(state,u)=>cardDef(state,state.cards[u]);
// Czyja jest karta w stosie: ewolucja na przejętym wojowniku należy do przejmującego.
const ownerOf=(creature,u)=>creature.foreign?.[u]??creature.owner;
/** @returns {any} */
function cardDef(state,cardId){
 let cache=compiled.get(state);
 if(!cache)compiled.set(state,cache=new Map());
 if(!cache.has(cardId))cache.set(cardId,compileCard(state.defs[cardId],Object.values(state.defs)));
 return cache.get(cardId);
}
const other=p=>1-p;
const name=(state,u)=>def(state,u).name;
const note=(state,text,only)=>{state.log.push({n:++state.seq,text,...only!==undefined&&{only}});if(state.log.length>logLimit)state.log.shift();};
// [57f] Zdarzenia partii jako dane, dla animacji. Pola z `secret` widzi tylko gracz `p`.
const emit=(state,type,data={},secret)=>{const events=state.events??=[];events.push({n:++state.seq,type,...data,...secret&&{secret}});if(events.length>eventLimit)events.shift();};
const drop=(list,value)=>{const index=list.indexOf(value);if(index>=0)list.splice(index,1);return index>=0;};
const shuffle=(list,rnd)=>{for(let i=list.length-1;i>0;i--){const j=rnd(i+1);[list[i],list[j]]=[list[j],list[i]];}return list;};
/** @returns {any} */
const find=(state,u)=>{for(const p of [0,1]){const creature=state.players[p].field.find(c=>c.u===u);if(creature)return {p,creature};}return null;};

// Dla testów: gotowa definicja karty, bo opisy prawdziwych kart nie trafiają do repozytorium.
export const presetCard=(state,cardId,compiledCard)=>{cardDef(state,cardId);compiled.get(state).set(cardId,compiledCard);};

export function createGame({players,defs,rnd,now}){
 const state=/** @type {any} */({v:1,defs,cards:{},holo:[],players:[],turn:rnd(2),turnNo:1,queue:[],pending:null,attack:null,charged:false,attacked:false,expired:false,winner:null,log:[],events:[],seq:0,mulligan:{done:[false,false]},clock:{left:turnMs,since:now,wait:'mulligan'}});
 const total=players.reduce((sum,player)=>sum+player.deck.length,0);
 // Numer egzemplarza nie może zdradzać ani karty, ani miejsca w talii.
 const ids=shuffle(Array.from({length:total},(_,i)=>i+1),rnd);
 for(const {id,name:nick,deck,holo=[]} of players){
  const pile=shuffle(deck.map(cardId=>{if(!compileCard(defs[cardId],Object.values(defs)))throw Error('card_unsupported');const u=ids.pop();state.cards[u]=cardId;if(holo.includes(cardId))state.holo.push(u);return u;}),rnd);
  state.players.push({id,name:nick,shields:pile.splice(0,shieldCount),hand:pile.splice(0,handSize),deck:pile,mana:[],grave:[],field:[],
   brokenShields:0,protected:false,noAttackTurn:0,discount:{evolution:0,next:0},gameDiscount:{},raceBoost:{},seen:[]});
 }
 note(state,'Zaczyna '+state.players[state.turn].name+'.');
 emit(state,'deal');
 return state;
}

// ---------- Zdolności i siła ----------
const absorbedDefs=(state,creature)=>(creature.absorbed??[]).map(cardId=>cardDef(state,cardId));
const staticsOf=(state,creature)=>[def(state,creature.u),...absorbedDefs(state,creature)].flatMap(d=>d.statics);
const hasNamed=(state,p,wanted,except)=>state.players[p].field.some(c=>c.u!==except&&[def(state,c.u).character,def(state,c.u).name].includes(wanted));
const matches=(d,{race,character})=>race?d.race===race:d.character===character;

export function stats(state,p,creature,{attacking=false,versus=/** @type {any} */(null)}={}){
 const player=state.players[p],card=def(state,creature.u);
 const keywords=new Set([...card.keywords,...absorbedDefs(state,creature).flatMap(d=>d.keywords)]);
 const swap=creature.mods.findLast(m=>m.setPower!==undefined);
 let power=swap?swap.setPower:card.power;
 for(const s of staticsOf(state,creature)){
  if(s.type==='pa'&&attacking)power+=s.value;
  if(s.type==='perOther')power+=s.value*player.field.filter(c=>c.u!==creature.u&&def(state,c.u).race===s.race).length;
  if(s.type==='perBrokenShield')power+=s.value*player.brokenShields;
  if(s.type==='perGraveColor'&&attacking)power+=s.value*player.grave.filter(u=>def(state,u).color===s.color).length;
  if(s.type==='ifShieldBroken'&&player.brokenShields)power+=s.value;
  if(s.type==='ifOwn'&&hasNamed(state,p,s.name,creature.u)){power+=s.power??0;if(s.keyword)keywords.add(s.keyword);}
  if(s.type==='versus'&&versus&&def(state,versus.u).race===s.race)power+=s.value;
  if(s.type==='hunter')keywords.add('hunter');
 }
 for(const source of player.field)for(const s of staticsOf(state,source))if(s.type==='aura'&&matches(card,s)){power+=s.power??0;if(s.keyword)keywords.add(s.keyword);}
 power+=player.raceBoost[card.race]??0;
 for(const mod of creature.mods){
  power+=mod.power??0;
  if(attacking)power+=mod.attackPower??0;
  for(const keyword of mod.keywords??[])keywords.add(keyword);
 }
 return {power,keywords};
}

export function cost(state,p,card){
 const player=state.players[p];
 let value=card.cost;
 for(const source of player.field)for(const s of staticsOf(state,source)){
  if(s.type!=='cheaper')continue;
  if(s.kind?card.kind===s.kind:card.kind==='warrior'&&matches(card,s))value-=s.value;
 }
 value-=player.gameDiscount[card.character]??0;
 if(card.evolves)value-=player.discount.evolution;
 if(card.kind==='warrior')value-=player.discount.next;
 return Math.max(1,value);
}
const canPay=(state,p,card,price=cost(state,p,card))=>{
 const open=state.players[p].mana.filter(m=>!m.tapped);
 return open.length>=price&&open.some(m=>def(state,m.u).color===card.color);
};
// [57i] Zagranie z ręki płaci gracz: `ids` to wybrana mana w kolejności zaznaczania, serwer ją sprawdza.
function payChosen(state,p,card,price,ids){
 if(!Array.isArray(ids)||new Set(ids).size!==ids.length)throw Error('invalid_move');
 const chosen=ids.map(id=>state.players[p].mana.find(m=>m.u===id&&!m.tapped));
 if(!chosen.every(Boolean))throw Error('invalid_move');
 if(chosen.length<price)throw Error('mana_short');
 const own=m=>def(state,m.u).color===card.color;
 if(!chosen.some(own))throw Error('mana_color');
 // Nadmiar odpada od ostatnio dodanej, ale nigdy jedyna w kolorze karty.
 while(chosen.length>price){
  const last=chosen.length-1;
  chosen.splice(own(chosen[last])&&chosen.filter(own).length===1?last-1:last,1);
 }
 for(const m of chosen)m.tapped=true;
}
// Ewolucja z efektu karty (quickEvolve) płaci się sama: jedną w kolorze karty, resztę z kolorów, których zostaje najwięcej.
function pay(state,p,card,price){
 if(!canPay(state,p,card,price))throw Error('invalid_move');
 const open=state.players[p].mana.filter(m=>!m.tapped),color=m=>def(state,m.u).color;
 open.find(m=>color(m)===card.color).tapped=true;
 for(let i=1;i<price;i++){
  const rest=open.filter(m=>!m.tapped),count=c=>rest.filter(m=>color(m)===c).length+(c===card.color?0:100);
  rest.sort((a,b)=>count(color(b))-count(color(a)))[0].tapped=true;
 }
}
const spellLocked=(state,p,card)=>state.players[other(p)].field.some(c=>staticsOf(state,c).some(s=>s.type==='spellLock'&&s.color!==card.color));
const evolutionTargets=(state,p,card)=>state.players[p].field.filter(c=>card.evolves.includes(def(state,c.u).character)).map(c=>c.u);

// ---------- Ruchy kart ----------
function summon(ctx,p,u,target){
 const {state}=ctx,player=state.players[p],card=def(state,u);
 if(card.evolves){
  const base=player.field.find(c=>c.u===target);
  if(!base||!card.evolves.includes(def(state,base.u).character))throw Error('invalid_move');
  if(base.owner!==p)(base.foreign??={})[u]=p;
  base.under.push(base.u);base.u=u;base.absorbed=[];base.evolved=state.turnNo;
  note(state,player.name+': '+card.name+' (ewolucja).');
  emit(state,'evolve',{p,u,card:state.cards[u]});
 }else{
  player.field.push({u,under:[],owner:p,tapped:false,entered:state.turnNo,mods:[],absorbed:[]});
  note(state,player.name+' wystawia: '+card.name+'.');
  emit(state,'summon',{p,u,card:state.cards[u]});
 }
 const creature=player.field.find(c=>c.u===u||c.under.includes(u));
 creature.destroyAtTurn=card.endOfTurn==='destroyNext'?state.turnNo+(state.turn===p?2:1):undefined;
 ctx.next.push(...card.enter.map(op=>({t:'fx',p,src:u,...op})));
 for(const s of card.statics)if(s.type==='enterIfOwn'&&hasNamed(state,p,s.name,u))ctx.next.push({t:'fx',p,src:u,op:'draw',count:1});
}
function cast(ctx,p,u){
 const card=def(ctx.state,u);
 note(ctx.state,ctx.state.players[p].name+' rzuca: '+card.name+'.');
 emit(ctx.state,'spell',{p,u,card:ctx.state.cards[u]});
 ctx.next.push(...card.spell.map(op=>({t:'fx',p,src:u,...op})),{t:'spent',p,u,charger:card.charger});
}
// Zdejmuje wojownika ze stołu i kładzie cały stos w strefie właściciela. Zwraca false, gdy jest chroniony.
function leave(ctx,creature,zone,{battleWith}=/** @type {any} */({})){
 const {state}=ctx,found=find(state,creature.u);
 if(!found)return false;
 const {p}=found,destroyed=zone==='destroy';
 if(destroyed&&state.players[p].protected)return false;
 const card=def(state,creature.u),death=destroyed?[card,...absorbedDefs(state,creature)].flatMap(d=>d.death):[];
 let to=zone;
 if(destroyed)to=card.deathZone??'grave';
 drop(state.players[p].field,creature);
 for(const u of [creature.u,...creature.under]){
  const owner=state.players[ownerOf(creature,u)];
  if(to==='mana')owner.mana.push({u,tapped:false});
  else if(to!=='exile')owner[to].push(u);
 }
 emit(state,'leave',{p,u:creature.u,card:state.cards[creature.u],to});
 note(state,card.name+({grave:' zostaje zniszczony.',hand:' wraca na rękę.',mana:' trafia do many.',exile:' znika z gry.'})[to]);
 // Efekty, które trwały tylko, póki ta karta była na stole.
 for(const player of state.players)for(const c of player.field)c.mods=c.mods.filter(m=>m.src!==creature.u);
 for(const holder of [0,1])for(const stolen of state.players[holder].field.filter(c=>c.stolenBy===creature.u)){
  drop(state.players[holder].field,stolen);state.players[stolen.owner].field.push(stolen);delete stolen.stolenBy;
 }
 ctx.next.push(...death.map(op=>({t:'fx',p,src:creature.u,other:battleWith,...op})));
 return true;
}
function draw(state,p,count=1){
 const player=state.players[p];
 for(let i=0;i<count&&player.deck.length;i++){const u=player.deck.shift();player.hand.push(u);emit(state,'draw',{p,u,card:state.cards[u]},['u','card']);}
}
const discard=(state,p,u)=>{const player=state.players[p];drop(player.hand,u);player.grave.push(u);emit(state,'discard',{p,u,card:state.cards[u]});};
function breakShields(ctx,p,shields,burn){
 const {state}=ctx,player=state.players[p];
 for(const u of shields){
  if(!drop(player.shields,u))continue;
  player.brokenShields++;
  // Numer tarczy był jawny; kartę zna tylko właściciel, chyba że spłonęła.
  emit(state,'shield',{p,u,burn:!!burn,card:state.cards[u]},burn?undefined:['card']);
  if(burn){player.grave.push(u);note(state,'Tarcza gracza '+player.name+' idzie na cmentarz: '+name(state,u)+'.');continue;}
  player.hand.push(u);note(state,player.name+' traci tarczę.');
  if(def(state,u).keywords.includes('ST'))ctx.next.push({t:'st',p,u});
 }
}

// ---------- Wybory ----------
class Pause{constructor(pending){this.pending=pending;}}
const cardItems=(state,list)=>list.map(u=>({id:u,card:state.cards[u]}));
const shieldItems=(state,p,viewer)=>state.players[p].shields.map((u,i)=>({id:u,label:'Tarcza '+(i+1)+(p===viewer?'':' przeciwnika'),...state.players[viewer].seen.includes(u)&&{card:state.cards[u]}}));
// `min` to liczba wymagana: gdy kandydatów jest nie więcej, wybór jest przesądzony i nikogo nie pytamy.
function choose(ctx,{p,title,items,min=1,max=min,kind=/** @type {string|undefined} */(undefined)}){
 const {task}=ctx;
 task.answers??=[];
 if(ctx.asked<task.answers.length)return task.answers[ctx.asked++];
 const need=Math.min(min,items.length),limit=Math.min(max,items.length);
 if(items.length<=need||!limit){const all=items.slice(0,need).map(i=>i.id);task.answers.push(all);ctx.asked++;return all;}
 throw new Pause({p,title,items,min:need,max:limit,...kind&&{kind}});
}
// Wojownicy, których efekt gracza `p` może wskazać; `source` nie celuje w siebie.
/** @param {any} state @param {number} p @param {any} filter @param {any} [source] */
function targets(state,p,{side,maxPower,maxCost,blocker,tapped,attacked,notColor},source){
 return [0,1].filter(i=>side==='any'||(side==='own')===(i===p)).flatMap(i=>state.players[i].field.filter(c=>{
  const card=def(state,c.u),s=stats(state,i,c);
  return c.u!==source&&!(i!==p&&s.keywords.has('untargetable'))&&!(maxPower!==undefined&&s.power>maxPower)&&!(maxCost!==undefined&&card.cost>maxCost)
   &&!(blocker&&!s.keywords.has('B'))&&!(tapped&&!c.tapped)&&!(attacked&&c.attackedTurn!==state.turnNo)&&!(notColor&&card.color===notColor);
 }));
}
const creatureItems=(state,list)=>list.map(c=>({id:c.u,card:state.cards[c.u],own:find(state,c.u).p}));
const pickCreatures=(ctx,title,list,{count=1,upTo=false,p=ctx.task.p}={})=>{
 const picked=choose(ctx,{p,title,items:creatureItems(ctx.state,list),min:upTo?0:count,max:count});
 return picked.map(u=>list.find(c=>c.u===u));
};

// ---------- Efekty kart ----------
const effects={
 draw:({state,task})=>draw(state,task.p,task.count),
 discardOwn(ctx){
  const {state,task}=ctx,player=state.players[task.p];
  const picked=choose(ctx,{p:task.p,title:'Odrzuć kartę',items:cardItems(state,player.hand),min:task.count});
  for(const u of picked)discard(state,task.p,u);
 },
 search(ctx){
  const {state,task,rnd}=ctx,player=state.players[task.p],{kind,race,named,maxCost}=task.filter;
  const found=player.deck.filter(u=>{const d=def(state,u);return (!kind||d.kind===kind)&&(!race||d.race===race)&&(!named||d.character===named||d.name===named)&&(maxCost===undefined||d.cost<=maxCost);})
   .sort((a,b)=>state.cards[a].localeCompare(state.cards[b]));
  const [u]=choose(ctx,{p:task.p,title:'Poszukaj w talii',items:cardItems(state,found),min:0,max:1});
  if(u){drop(player.deck,u);player.hand.push(u);note(state,player.name+' bierze z talii: '+name(state,u)+'.');}
  shuffle(player.deck,rnd);
 },
 tapAll({state,task}){
  for(const c of state.players[other(task.p)].field){const s=stats(state,other(task.p),c);if(!s.keywords.has('untappable')&&(task.maxPower===undefined||s.power<=task.maxPower))c.tapped=true;}
 },
 tap(ctx){
  const {state,task}=ctx,list=targets(state,task.p,{side:'opp',maxCost:task.maxCost}).filter(c=>!c.tapped&&!stats(state,other(task.p),c).keywords.has('untappable'));
  for(const c of pickCreatures(ctx,'Zakręć wojownika',list,task))c.tapped=true;
 },
 destroyAll(ctx){
  const {state,task}=ctx;
  // Masowy efekt obejmuje też „nie można go wybrać” i tego, kto go wywołał.
  const list=[0,1].filter(i=>task.side==='any'||i!==task.p).flatMap(i=>state.players[i].field.filter(c=>{
   const d=def(state,c.u);
   return c.u!==task.src&&!(task.notColor&&d.color===task.notColor)&&!(task.maxPower!==undefined&&stats(state,i,c).power>task.maxPower);
  }));
  for(const c of list)leave(ctx,c,'destroy');
 },
 destroy(ctx){
  const {state,task}=ctx;
  for(const c of pickCreatures(ctx,'Zniszcz wojownika',targets(state,task.p,task,task.src),task))leave(ctx,c,'destroy');
 },
 sacrifice(ctx){
  const {state,task}=ctx,[c]=pickCreatures(ctx,'Zniszcz swojego wojownika',targets(state,task.p,{side:'own'},task.src));
  if(c&&leave(ctx,c,'destroy'))ctx.next.push(...task.then.map(op=>({t:'fx',p:task.p,src:task.src,...op})));
 },
 discount({state,task}){
  const {discount}=state.players[task.p];
  discount.evolution+=task.evolution??0;discount.next+=task.next??0;
 },
 gameDiscount({state,task}){const {gameDiscount}=state.players[task.p];gameDiscount[task.character]=(gameDiscount[task.character]??0)+task.value;},
 absorb(ctx){
  const {state,task}=ctx,self=find(state,task.src);
  if(!self)return;
  const list=targets(state,task.p,{side:'own'},task.src).filter(c=>def(state,c.u).race===task.race);
  const [victim]=pickCreatures(ctx,'Wchłoń Androida',list);
  if(!victim)return;
  const cardId=state.cards[victim.u];
  if(leave(ctx,victim,'destroy'))self.creature.absorbed.push(cardId);
 },
 takeAlong(ctx){
  const found=find(ctx.state,ctx.task.other);
  if(found&&def(ctx.state,found.creature.u).cost<=ctx.task.maxCost)leave(ctx,found.creature,'destroy');
 },
 bounce(ctx){
  const {state,task}=ctx;
  for(const c of pickCreatures(ctx,'Cofnij wojownika na rękę',targets(state,task.p,task),task))leave(ctx,c,'hand');
 },
 bounceAll(ctx){
  const {state,task}=ctx;
  const list=[0,1].flatMap(i=>state.players[i].field.filter(c=>task.others?c.u!==task.src:stats(state,i,c).power<=task.maxPower));
  for(const c of list)leave(ctx,c,'hand');
 },
 unevolve(ctx){
  const {state,task}=ctx,[c]=pickCreatures(ctx,'Cofnij ewolucję',targets(state,task.p,{side:'any'}).filter(c=>c.under.length));
  if(!c)return;
  note(state,name(state,c.u)+' traci ewolucję.');
  state.players[ownerOf(c,c.u)].hand.push(c.u);c.u=c.under.pop();c.absorbed=[];
 },
 toMana(ctx){
  const {state,task}=ctx;
  for(const c of pickCreatures(ctx,'Wyślij wojownika do many',targets(state,task.p,{side:'opp',maxPower:task.maxPower}),task))leave(ctx,c,'mana');
 },
 exile(ctx){
  const {state,task}=ctx;
  for(const c of pickCreatures(ctx,'Usuń wojownika z gry',targets(state,task.p,{side:'opp'}),task))leave(ctx,c,'exile');
 },
 oppDiscard(ctx){
  const {state,task,rnd}=ctx,q=other(task.p),victim=state.players[q];
  if(task.minHand&&victim.hand.length<task.minHand)return;
  const picked=task.by==='random'?shuffle([...victim.hand],rnd).slice(0,task.count)
   :choose(ctx,{p:task.by==='owner'?q:task.p,title:task.by==='owner'?'Odrzuć kartę':'Ręka przeciwnika: wybierz kartę do odrzucenia',items:cardItems(state,victim.hand),min:task.count});
  for(const u of picked){discard(state,q,u);note(state,victim.name+' odrzuca: '+name(state,u)+'.');}
 },
 oppSacrifice(ctx){
  const {state,task}=ctx,q=other(task.p);
  for(const c of pickCreatures(ctx,'Zniszcz swojego wojownika',[...state.players[q].field],{count:task.count,p:q}))leave(ctx,c,'destroy');
 },
 oppManaBurn(ctx){
  const {state,task}=ctx,victim=state.players[other(task.p)];
  const picked=choose(ctx,{p:task.by==='owner'?other(task.p):task.p,title:'Zniszcz kartę many',items:cardItems(state,victim.mana.map(m=>m.u)),min:task.count});
  for(const u of picked){victim.mana=victim.mana.filter(m=>m.u!==u);victim.grave.push(u);}
 },
 manaLimit(ctx){
  const {state,task}=ctx;
  const kept=[task.p,other(task.p)].map(i=>[i,choose(ctx,{p:i,title:'Zostaw w manie '+task.keep+' kart',items:cardItems(state,state.players[i].mana.map(m=>m.u)),min:task.keep})]);
  for(const [i,keep] of kept){
   const player=state.players[i];
   player.grave.push(...player.mana.filter(m=>!keep.includes(m.u)).map(m=>m.u));
   player.mana=player.mana.filter(m=>keep.includes(m.u));
  }
 },
 burnShield(ctx){
  const {state,task}=ctx,q=other(task.p);
  breakShields(ctx,q,choose(ctx,{p:task.p,title:'Wybierz tarczę przeciwnika',items:shieldItems(state,q,task.p),min:task.count}),true);
 },
 copySpell(ctx){
  const {state,task}=ctx,hand=state.players[other(task.p)].hand;
  const [u]=choose(ctx,{p:task.p,title:'Ręka przeciwnika: skopiuj zaklęcie',items:cardItems(state,hand.filter(u=>def(state,u).kind==='spell')),min:0,max:1});
  if(u&&!spellLocked(state,task.p,def(state,u)))ctx.next.push(...def(state,u).spell.filter(op=>op.op!=='copySpell').map(op=>({t:'fx',p:task.p,src:task.src,...op})));
 },
 deckToMana({state,task}){
  const player=state.players[task.p];
  for(let i=0;i<task.count&&player.deck.length;i++)player.mana.push({u:player.deck.shift(),tapped:false});
 },
 manaToHand(ctx){
  const {state,task}=ctx,player=state.players[task.p];
  const picked=choose(ctx,{p:task.p,title:'Weź kartę z many',items:cardItems(state,player.mana.map(m=>m.u)),min:task.count});
  for(const u of picked){player.mana=player.mana.filter(m=>m.u!==u);player.hand.push(u);}
 },
 recover(ctx){
  const {state,task}=ctx,player=state.players[task.p];
  const pool=task.from.flatMap(zone=>zone==='mana'?player.mana.map(m=>m.u):player.grave).filter(u=>!task.kind||def(state,u).kind===task.kind);
  for(const u of choose(ctx,{p:task.p,title:'Weź kartę na rękę',items:cardItems(state,pool),min:task.count})){
   drop(player.grave,u);player.mana=player.mana.filter(m=>m.u!==u);player.hand.push(u);
  }
 },
 graveToMana(ctx){
  const {state,task}=ctx,player=state.players[task.p];
  for(const u of choose(ctx,{p:task.p,title:'Połóż kartę z cmentarza do many',items:cardItems(state,player.grave),min:task.count})){drop(player.grave,u);player.mana.push({u,tapped:false});}
 },
 untapAll({state,task}){for(const c of state.players[task.p].field)c.tapped=false;},
 summonFrom(ctx){
  const {state,task,rnd}=ctx,player=state.players[task.p];
  const pool=(task.from==='mana'?player.mana.map(m=>m.u):player[task.from]).filter(u=>{const d=def(state,u);return d.kind==='warrior'&&!d.evolves&&d.cost<=task.maxCost;});
  if(task.from==='deck')pool.sort((a,b)=>state.cards[a].localeCompare(state.cards[b]));
  const [u]=choose(ctx,{p:task.p,title:'Wystaw wojownika',items:cardItems(state,pool),min:task.from==='deck'?0:1,max:1});
  if(u){
   if(task.from==='mana')player.mana=player.mana.filter(m=>m.u!==u);else drop(player[task.from],u);
   summon(ctx,task.p,u);
  }
  if(task.from==='deck')shuffle(player.deck,rnd);
 },
 peekDeck(ctx){
  const {state,task}=ctx,player=state.players[task.p],top=player.deck.slice(0,task.look);
  const pool=top.filter(u=>!task.evolutionOnly||def(state,u).evolves);
  const picked=choose(ctx,{p:task.p,title:'Wierzch talii: weź na rękę',items:cardItems(state,pool),min:task.evolutionOnly?0:task.take,max:task.take});
  player.deck.splice(0,top.length);
  player.hand.push(...picked);player.deck.push(...top.filter(u=>!picked.includes(u)));
 },
 breakOwn(ctx){
  const {state,task}=ctx;
  breakShields(ctx,task.p,choose(ctx,{p:task.p,title:'Rozbij swoją tarczę',items:shieldItems(state,task.p,task.p),min:task.count}),false);
 },
 peekShield(ctx){
  const {state,task}=ctx,q=other(task.p);
  const [u]=choose(ctx,{p:task.p,title:'Podejrzyj tarczę',items:[...shieldItems(state,task.p,task.p),...shieldItems(state,q,task.p)],min:1});
  if(!u)return;
  state.players[task.p].seen.push(u);
  note(state,'Pod tarczą leży: '+name(state,u)+'.',task.p);
 },
 shieldFromDeck({state,task}){
  const player=state.players[task.p];
  for(let i=0;i<task.count&&player.deck.length;i++)player.shields.push(player.deck.shift());
 },
 grantAll({state,task}){
  for(const c of state.players[task.p].field)c.mods.push({power:task.power,keywords:task.keywords,until:task.until,by:task.p});
 },
 grant(ctx){
  const {state,task}=ctx,[c]=pickCreatures(ctx,'Wybierz swojego wojownika',targets(state,task.p,{side:'own'}));
  c?.mods.push({power:task.power,attackPower:task.attackPower,keywords:task.keywords,until:task.until,by:task.p});
 },
 protect({state,task}){state.players[task.p].protected=true;},
 raceBoost({state,task}){const {raceBoost}=state.players[task.p];raceBoost[task.race]=(raceBoost[task.race]??0)+task.power;},
 curse({state,task}){const q=other(task.p);state.players[q].noAttackTurn=state.turn===q?state.turnNo:state.turnNo+1;},
 provoke(ctx){
  const {state,task}=ctx,[c]=pickCreatures(ctx,'Ten wojownik musi atakować',targets(state,task.p,{side:'opp'}));
  c?.mods.push({mustAttackTurn:state.turn===task.p?state.turnNo+1:state.turnNo});
 },
 drawPerStrong({state,task}){draw(state,task.p,state.players[task.p].field.filter(c=>stats(state,task.p,c).power>=task.power).length);},
 swapPower(ctx){
  const {state,task}=ctx,list=targets(state,task.p,{side:'any'});
  if(list.length<2)return;
  const [a,b]=pickCreatures(ctx,'Zamień siłę dwóch wojowników',list,{count:2});
  const power=c=>stats(state,find(state,c.u).p,c).power,[pa,pb]=[power(a),power(b)];
  // Zamiana dotyczy siły z chwili rzucenia: kolejne premie już się do niej nie doliczają drugi raz.
  for(const [c,from,to] of [[a,pa,pb],[b,pb,pa]])c.mods.push({power:to-from,until:'turnEnd'});
 },
 swapSelf(ctx){
  const {state,task}=ctx,self=find(state,task.src);
  if(!self)return;
  const [c]=pickCreatures(ctx,'Zamień się siłą',targets(state,task.p,{side:'any'},task.src));
  if(!c)return;
  const mine=stats(state,self.p,self.creature).power,theirs=stats(state,find(state,c.u).p,c).power;
  self.creature.mods.push({power:theirs-mine,src:task.src});c.mods.push({power:mine-theirs,src:task.src});
 },
 steal(ctx){
  const {state,task}=ctx;
  if(!find(state,task.src))return;
  const [c]=pickCreatures(ctx,'Przejmij wojownika',targets(state,task.p,{side:'opp',maxPower:task.maxPower}));
  if(!c)return;
  drop(state.players[other(task.p)].field,c);
  c.stolenBy=task.src;c.entered=state.turnNo;delete c.evolved;
  state.players[task.p].field.push(c);
  note(state,state.players[task.p].name+' przejmuje: '+name(state,c.u)+'.');
 },
 handManaSwap(ctx){
  const {state,task}=ctx,player=state.players[task.p];
  const fromHand=choose(ctx,{p:task.p,title:'Karty z ręki do many',items:cardItems(state,player.hand),min:0,max:Math.min(task.count,player.mana.length)});
  if(!fromHand.length)return;
  const fromMana=choose(ctx,{p:task.p,title:'Tyle samo kart z many na rękę',items:cardItems(state,player.mana.map(m=>m.u)),min:fromHand.length});
  fromMana.forEach((u,i)=>{
   const slot=player.mana.find(m=>m.u===u);
   drop(player.hand,fromHand[i]);slot.u=fromHand[i];player.hand.push(u);
  });
 },
 quickEvolve(ctx){
  const {state,task}=ctx,player=state.players[task.p],price=u=>Math.max(1,cost(state,task.p,def(state,u))-task.discount);
  const ready=player.hand.filter(u=>{const d=def(state,u);return d.evolves&&evolutionTargets(state,task.p,d).length&&canPay(state,task.p,d,price(u));});
  const [u]=choose(ctx,{p:task.p,title:'Ewoluuj od razu',items:cardItems(state,ready),min:0,max:1});
  if(!u)return;
  const bases=evolutionTargets(state,task.p,def(state,u)).map(id=>player.field.find(c=>c.u===id));
  const [base]=pickCreatures(ctx,'Na którego wojownika?',bases);
  pay(state,task.p,def(state,u),price(u));drop(player.hand,u);player.discount.evolution=0;summon(ctx,task.p,u,base.u);
 },
 modes(ctx){
  const {task}=ctx;
  const picked=choose(ctx,{p:task.p,title:'Wybierz efekt',items:task.labels.map((label,i)=>({id:i,label})),min:task.count});
  for(const i of picked)ctx.next.push(...task.options[i].map(op=>({t:'fx',p:task.p,src:task.src,...op})));
 },
};

// ---------- Walka i tura ----------
const breakCount=keywords=>keywords.has('TB')?3:keywords.has('DB')?2:1;
// [57j] Tarcze wskazane strzałkami, a resztę biorą najbliższe z pozostałych; przy remisie prawa.
export function fillShields(shields,marked,count){
 const at=marked.map(u=>shields.indexOf(u)),gap=i=>Math.min(...at.map(a=>Math.abs(a-i)));
 const rest=shields.map((_,i)=>i).filter(i=>!at.includes(i)).sort((a,b)=>gap(a)-gap(b)||b-a);
 return [...marked,...rest.map(i=>shields[i])].slice(0,count);
}
// Atak i samo celowanie sprawdzają to samo: atakującego, cel i wskazane tarcze.
function aimed(state,p,{attacker,target,shields=[]}){
 const creature=state.players[p].field.find(c=>c.u===attacker);
 if(!creature||!attackTargets(state,p,creature).includes(target))throw Error('invalid_move');
 const all=state.players[other(p)].shields;
 if(!Array.isArray(shields)||new Set(shields).size!==shields.length||!shields.every(u=>all.includes(u))
  ||shields.length&&(target!=='player'||shields.length>breakCount(stats(state,p,creature,{attacking:true}).keywords)))throw Error('invalid_move');
 return {creature,shields};
}
// Świeżo wystawiony wojownik jeszcze nie atakuje („zzz”), chyba że ewoluował albo ma atak od razu.
const asleep=(state,c,keywords)=>c.entered>=state.turnNo&&c.evolved!==state.turnNo&&!keywords.has('SA')&&!keywords.has('NGentry');
const readyToAttack=(state,p,c)=>!c.tapped&&state.players[p].noAttackTurn!==state.turnNo&&!asleep(state,c,stats(state,p,c).keywords);
export function attackTargets(state,p,creature){
 if(!readyToAttack(state,p,creature))return [];
 const mine=stats(state,p,creature,{attacking:true}),q=other(p);
 const list=state.players[q].field.filter(c=>(c.tapped||mine.keywords.has('hunter'))&&!stats(state,q,c).keywords.has('unattackable'));
 const taunts=list.filter(c=>c.tapped&&staticsOf(state,c).some(s=>s.type==='taunt'));
 if(taunts.length)return taunts.map(c=>c.u);
 // „NG przy wejściu”: w turze wejścia atakuje od razu, ale tylko wojowników.
 const noFace=mine.keywords.has('NG')||mine.keywords.has('NGentry')&&creature.entered===state.turnNo&&creature.evolved!==state.turnNo;
 return [...noFace?[]:['player'],...list.map(c=>c.u)];
}
const forced=(state,p)=>state.players[p].field.some(c=>(staticsOf(state,c).some(s=>s.type==='mustAttack')||c.mods.some(m=>m.mustAttackTurn===state.turnNo))&&attackTargets(state,p,c).length);

function battle(ctx,a,d){
 const {state}=ctx,A=find(state,a.u).p,D=find(state,d.u).p;
 const mine=stats(state,A,a,{attacking:true,versus:d}),theirs=stats(state,D,d,{versus:a});
 const beats=(c,enemy)=>enemy.keywords.has('B')&&staticsOf(state,c).some(s=>s.type==='beatsBlockers');
 const aWins=beats(a,theirs),dWins=beats(d,mine);
 let loseA=!aWins&&(dWins||mine.power<=theirs.power),loseD=!dWins&&(aWins||theirs.power<=mine.power);
 // Slayer: kto pokona Slayera, ginie razem z nim.
 if(loseA&&mine.keywords.has('SL'))loseD=true;
 if(loseD&&theirs.keywords.has('SL'))loseA=true;
 note(state,'Walka: '+name(state,a.u)+' ('+mine.power+') z '+name(state,d.u)+' ('+theirs.power+').');
 const winner=loseA===loseD?null:loseA?d:a;
 if(loseA)leave(ctx,a,'destroy',{battleWith:d.u});
 if(loseD)leave(ctx,d,'destroy',{battleWith:a.u});
 if(!winner||!find(state,winner.u))return;
 for(const s of staticsOf(state,winner)){
  if(s.type!=='onWin')continue;
  if(s.power)winner.mods.push({power:s.power});
  if(s.untap)winner.tapped=false;
  if(s.destroy)leave(ctx,winner,'destroy');
 }
}

const steps={
 fx(ctx){
  const {state,task}=ctx,before=state.seq;
  ctx.asked=0;
  effects[task.op](ctx);
  // Efekt zapowiadamy przed jego skutkami; gdy czeka na wybór, Pause przerywa wcześniej.
  const card=state.cards[task.src];
  emit(state,'effect',{p:task.p,u:task.src,card,op:task.op});
  const events=state.events,announce=events.pop(),at=events.findIndex(e=>e.n>before);
  events.splice(at<0?events.length:at,0,announce);
 },
 spent({state,task}){
  const player=state.players[task.p];
  if(task.charger)player.mana.push({u:task.u,tapped:false});else player.grave.push(task.u);
 },
 block(ctx){
  const {state,task}=ctx,found=state.attack&&find(state,state.attack.a);
  if(!found)return;
  const mine=stats(state,found.p,found.creature,{attacking:true}),q=other(found.p);
  if(mine.keywords.has('NB'))return;
  const limits=staticsOf(state,found.creature).filter(s=>s.type==='blockLimit');
  const blockers=state.players[q].field.filter(c=>{
   const s=stats(state,q,c);
   return !c.tapped&&c.u!==state.attack.t&&s.keywords.has('B')&&!s.keywords.has('noBlock')
    &&!limits.some(l=>l.maxPower!==undefined?s.power<=l.maxPower:def(state,c.u).cost<=l.maxCost);
  });
  ctx.asked=0;
  const [u]=choose(ctx,{p:task.p,kind:'block',title:name(state,found.creature.u)+' atakuje. Blokujesz?',items:creatureItems(state,blockers),min:0,max:1});
  if(u===undefined)return;
  blockers.find(c=>c.u===u).tapped=true;state.attack.t=u;
  emit(state,'block',{p:task.p,u});
  note(state,name(state,u)+' blokuje.');
 },
 strike(ctx){
  const {state}=ctx,found=state.attack&&find(state,state.attack.a);
  if(!found)return;
  const {p,creature}=found,q=other(p),defender=state.players[q];
  if(state.attack.t!=='player'){
   const target=find(state,state.attack.t);
   if(target)battle(ctx,creature,target.creature);
   return;
  }
  if(!defender.shields.length){state.winner=p;note(state,state.players[p].name+' wygrywa: atak przeszedł bez tarcz.');return;}
  const {keywords}=stats(state,p,creature,{attacking:true});
  const count=breakCount(keywords);
  // Gdy żadna wskazana tarcza nie została (albo atak przyszedł bez strzałek), pytamy po staremu.
  const marked=(state.attack.shields??[]).filter(u=>defender.shields.includes(u)).slice(0,count);
  ctx.asked=0;
  const picked=marked.length?fillShields(defender.shields,marked,count):choose(ctx,{p,title:'Które tarcze rozbijasz?',items:shieldItems(state,q,p),min:count});
  // Tarcze pękły: strzałka znika, zanim pojawi się Shield Trigger.
  state.attack.struck=true;
  breakShields(ctx,q,picked,staticsOf(state,creature).some(s=>s.type==='burnsShields'));
 },
 st(ctx){
  const {state,task}=ctx,player=state.players[task.p],card=def(state,task.u);
  if(!player.hand.includes(task.u)||(card.kind==='spell'?spellLocked(state,task.p,card):card.evolves))return;
  ctx.asked=0;
  const [u]=choose(ctx,{p:task.p,kind:'use',title:'Shield Trigger: zagrać za darmo?',items:cardItems(state,[task.u]),min:0,max:1});
  // Odrzucony trigger zostaje w ręce; przeciwnik nie dowiaduje się, jaka to karta.
  if(u===undefined){emit(state,'keep',{p:task.p,u:task.u},['u']);return;}
  drop(player.hand,u);
  emit(state,'st',{p:task.p,u,card:state.cards[u]});
  if(card.kind==='spell')cast(ctx,task.p,u);else summon(ctx,task.p,u);
 },
 attackEnd({state}){
  const found=state.attack&&find(state,state.attack.a);
  state.attack=null;
  if(!found)return;
  const {creature}=found;
  if(creature.untapUsed!==state.turnNo&&staticsOf(state,creature).some(s=>s.type==='untapAfterAttack')){creature.tapped=false;creature.untapUsed=state.turnNo;}
 },
 endTurn(ctx){
  const {state}=ctx,p=state.turn;
  for(const c of [...state.players[p].field]){
   const kind=def(state,c.u).endOfTurn,keywords=new Set(c.mods.flatMap(m=>m.keywords??[]));
   if(kind==='destroy'||keywords.has('destroyAtEnd')||c.destroyAtTurn===state.turnNo)leave(ctx,c,'destroy');
   else if(kind==='return'||keywords.has('returnAtEnd'))leave(ctx,c,'hand');
   else if(kind==='untap')c.tapped=false;
  }
  ctx.next.push({t:'startTurn'});
 },
 startTurn({state}){
  const p=other(state.turn),player=state.players[p];
  for(const each of state.players)for(const c of each.field)c.mods=c.mods.filter(m=>m.until!=='turnEnd'&&!(m.until==='ownTurn'&&m.by===p)&&!(m.mustAttackTurn<=state.turnNo));
  for(const each of state.players)each.discount={evolution:0,next:0};
  Object.assign(state,{turn:p,turnNo:state.turnNo+1,charged:false,attacked:false,expired:false,attack:null,aim:null});
  state.clock.left=turnMs;state.clock.fresh=true;
  player.protected=false;
  for(const m of player.mana)m.tapped=false;
  for(const c of player.field)c.tapped=false;
  draw(state,p);
  note(state,'Tura gracza '+player.name+'.');
  emit(state,'turn',{p});
 },
};

function checkDecks(state){
 if(state.winner!==null)return;
 const empty=[state.turn,other(state.turn)].find(p=>!state.players[p].deck.length);
 if(empty===undefined)return;
 state.winner=other(empty);note(state,state.players[empty].name+' nie ma już kart w talii.');
}
function run(state,rnd){
 state.pending=null;
 for(let guard=0;state.queue.length&&state.winner===null;guard++){
  if(guard>500)throw Error('game_loop');
  const task=state.queue.shift(),ctx={state,task,rnd,next:[],asked:0};
  try{steps[task.t](ctx);}
  catch(e){
   if(!(e instanceof Pause))throw e;
   // Numer pytania: spóźniona odpowiedź nie może trafić w następne.
   state.queue.unshift(task);state.asks=(state.asks??0)+1;state.pending={...e.pending,question:state.asks};return;
  }
  state.queue.unshift(...ctx.next);
  checkDecks(state);
 }
}

// ---------- Zegar ----------
const waiting=state=>state.pending&&state.pending.p!==state.turn?'reaction':'turn';
export const deadline=state=>state.clock.since+(state.clock.wait==='turn'?state.clock.left:state.clock.wait==='mulligan'?mulliganMs:reactionMs);
// Czas reakcji przeciwnika nie zjada tury gracza.
function restart(state,at){
 if(!state.clock.fresh&&state.clock.wait==='turn')state.clock.left=Math.max(0,state.clock.left-(at-state.clock.since));
 delete state.clock.fresh;
 state.clock.since=at;state.clock.wait=waiting(state);
}
function answer(state,ids){
 const task=state.queue[0];
 task.answers.push(ids);
}
function timeoutAnswer(state,rnd){
 const {items,min}=state.pending;
 answer(state,shuffle(items.map(i=>i.id),rnd).slice(0,min));
}
// [57f] Wymiana kart startowych: obaj naraz, raz na partię; po niej rusza zegar pierwszej tury.
function mulligan(state,p,cards,rnd,now){
 const player=state.players[p];
 if(!state.mulligan||state.mulligan.done[p]||!Array.isArray(cards)||cards.length>handSize||new Set(cards).size!==cards.length||!cards.every(u=>player.hand.includes(u)))throw Error('invalid_move');
 state.mulligan.done[p]=true;
 emit(state,'mulligan',{p,count:cards.length});
 note(state,player.name+' wymienia karty: '+cards.length+'.');
 for(const u of cards)drop(player.hand,u);
 // Najpierw dobiera nowe, dopiero potem odrzucone wracają do talii.
 draw(state,p,cards.length);
 if(cards.length){player.deck.push(...cards);shuffle(player.deck,rnd);}
 if(state.mulligan.done.every(Boolean))endMulligan(state,now);
}
function endMulligan(state,now){
 state.mulligan=null;state.clock={left:turnMs,since:now,wait:'turn'};
 emit(state,'turn',{p:state.turn});
}
// Zastosowanie wszystkich upływów czasu do chwili `now`. Zwraca true, gdy stan się zmienił.
export function tick(state,rnd,now){
 let changed=false;
 for(let i=0;i<200&&state.winner===null&&deadline(state)<=now;i++){
  const at=deadline(state);
  changed=true;
  // Po czasie ręka zostaje.
  if(state.mulligan){endMulligan(state,at);continue;}
  if(state.clock.wait==='turn'){
   if(!state.expired)note(state,'Czas gracza '+state.players[state.turn].name+' minął.');
   state.expired=true;state.clock.left=0;
  }
  if(state.pending){timeoutAnswer(state,rnd);run(state,rnd);}
  // Po czasie tury nie pytamy już o nic, co należy do jej właściciela.
  while(state.expired&&state.pending?.p===state.turn&&state.winner===null){timeoutAnswer(state,rnd);run(state,rnd);}
  if(state.expired&&!state.pending&&!state.queue.length&&state.winner===null){state.queue.push({t:'endTurn'});run(state,rnd);}
  restart(state,at);
 }
 return changed;
}

// ---------- Ruchy gracza ----------
const integer=v=>Number.isSafeInteger(v)&&v>=0;
export function act(state,p,action,rnd,now){
 if(state.winner!==null)throw Error('game_over');
 const player=state.players[p];
 if(action.type==='surrender'){
  state.winner=other(p);state.pending=null;note(state,player.name+' poddaje grę.');
  return;
 }
 if(action.type==='mulligan')return mulligan(state,p,action.cards,rnd,now);
 if(state.mulligan)throw Error('invalid_move');
 // [57j] Celowanie to tylko podgląd dla przeciwnika: nie rusza gry ani zegara.
 if(action.type==='aim'){
  if(state.turn!==p||state.pending||state.queue.length)throw Error('invalid_move');
  state.aim=action.attacker===undefined?null:{u:action.attacker,target:action.target,shields:aimed(state,p,action).shields};
  return;
 }
 state.aim=null;
 if(action.type==='pick'){
  const {pending}=state,ids=action.ids;
  if(!pending||pending.p!==p||action.question!==pending.question||!Array.isArray(ids)||ids.length<pending.min||ids.length>pending.max||new Set(ids).size!==ids.length||!ids.every(id=>pending.items.some(i=>i.id===id)))throw Error('invalid_move');
  answer(state,ids);run(state,rnd);
 }else{
  if(state.turn!==p||state.pending||state.queue.length)throw Error('invalid_move');
  const inHand=integer(action.card)&&player.hand.includes(action.card);
  if(action.type==='charge'){
   if(state.charged||state.attacked||!inHand)throw Error('invalid_move');
   drop(player.hand,action.card);player.mana.push({u:action.card,tapped:false});state.charged=true;
   emit(state,'charge',{p,u:action.card,card:state.cards[action.card]});
   note(state,player.name+' kładzie do many: '+name(state,action.card)+'.');
  }else if(action.type==='play'){
   if(state.attacked||!inHand)throw Error('invalid_move');
   const card=def(state,action.card);
   if(card.kind==='spell'&&spellLocked(state,p,card))throw Error('invalid_move');
   if(card.evolves&&!evolutionTargets(state,p,card).includes(action.target))throw Error('invalid_move');
   payChosen(state,p,card,cost(state,p,card),action.mana);
   drop(player.hand,action.card);
   const ctx={state,next:[]};
   if(card.evolves)player.discount.evolution=0;
   if(card.kind==='warrior'){player.discount.next=0;summon(ctx,p,action.card,action.target);}
   else cast(ctx,p,action.card);
   state.queue.push(...ctx.next);run(state,rnd);
  }else if(action.type==='attack'){
   const {creature,shields}=aimed(state,p,action);
   creature.tapped=true;creature.attackedTurn=state.turnNo;state.attacked=true;
   state.attack={a:creature.u,t:action.target,shields};
   emit(state,'attack',{p,u:creature.u,target:action.target});
   note(state,name(state,creature.u)+' atakuje '+(action.target==='player'?'gracza '+state.players[other(p)].name:name(state,action.target))+'.');
   const triggered=[def(state,creature.u),...absorbedDefs(state,creature)].flatMap(d=>d.attack).map(op=>({t:'fx',p,src:creature.u,...op}));
   state.queue.push(...triggered,{t:'block',p:other(p)},{t:'strike'},{t:'attackEnd'});run(state,rnd);
  }else if(action.type==='end'){
   if(forced(state,p))throw Error('must_attack');
   state.queue.push({t:'endTurn'});run(state,rnd);
  }else throw Error('invalid_move');
 }
 restart(state,now);
}
export function forfeit(state,p,reason){
 if(state.winner!==null)return;
 // `p` puste: remis, obaj przegrywają.
 state.winner=p===null?-1:other(p);state.pending=null;note(state,(p===null?'Remis: obaj gracze':state.players[p].name)+reason);
}

// ---------- Widok gracza: bez ukrytych kart przeciwnika i bez kolejności talii ----------
export function moves(state,p){
 if(state.winner!==null||state.mulligan||state.turn!==p||state.pending||state.queue.length)return {charge:[],play:[],attack:[],end:false};
 const player=state.players[p];
 const play=state.attacked?[]:player.hand.flatMap(u=>{
  const card=def(state,u);
  if(card.kind==='spell'&&spellLocked(state,p,card))return [];
  const affordable=canPay(state,p,card);
  if(!card.evolves)return [{u,pay:affordable}];
  const bases=evolutionTargets(state,p,card);
  return bases.length?[{u,targets:bases,pay:affordable}]:[];
 });
 return {charge:state.charged||state.attacked?[]:[...player.hand],play,
  attack:player.field.flatMap(c=>{const list=attackTargets(state,p,c);return list.length?[{u:c.u,targets:list,breaks:breakCount(stats(state,p,c,{attacking:true}).keywords)}]:[];}),end:!forced(state,p)};
}
export function view(state,p){
 const shown=new Set();
 // Holo to osobny klucz w `cards`, bo tę samą kartę przeciwnik może mieć zwykłą.
 const key=u=>{const id=state.cards[u]+(state.holo?.includes(u)?'*':'');shown.add(id);return id;};
 const card=u=>({u,card:key(u)});
 const side=i=>{
  const player=state.players[i],own=i===p;
  return {name:player.name,deck:player.deck.length,
   hand:own?player.hand.map(u=>({...card(u),cost:cost(state,i,def(state,u))})):player.hand.length,
   shields:player.shields.map(u=>state.players[p].seen.includes(u)?card(u):{u}),
   mana:player.mana.map(m=>({...card(m.u),tapped:m.tapped})),
   grave:player.grave.map(card),
   field:player.field.map(c=>{const s=stats(state,i,c);return {...card(c.u),tapped:c.tapped,power:s.power,keywords:[...s.keywords],under:c.under.length,asleep:asleep(state,c,s.keywords)};})};
 };
 const me=side(p),enemy=side(other(p));
 const events=(state.events??[]).map(({secret,p:actor,...event})=>{
  if(secret&&actor!==p)for(const key of secret)delete event[key];
  // Animacja ma lecieć tą samą kartą co na stole, więc Holo dostaje swój klucz także tutaj.
  if(event.card&&event.card===state.cards[event.u])event.card=key(event.u);
  else if(event.card)shown.add(event.card);
  return {...event,...actor!==undefined&&{mine:actor===p}};
 });
 const mulligan=state.mulligan?{done:state.mulligan.done[p],opponentDone:state.mulligan.done[other(p)]}:null;
 const {pending}=state;
 const choice=pending&&pending.p===p?{question:pending.question,kind:pending.kind,title:pending.title,min:pending.min,max:pending.max,items:pending.items.map(({own,...i})=>{if(i.card)i.card=key(i.id);return {...i,...own!==undefined&&{mine:own===p}};})}:null;
 const {attack}=state,shot=attack&&!attack.struck?{u:attack.a,target:attack.t,shields:attack.t==='player'?(attack.shields??[]):[]}:null;
 // Triggery czekające w kolejce nie leżą jeszcze w ręce.
 const triggers=state.queue.flatMap(t=>t.t==='st'&&t.p===p?[t.u]:[]);
 return {attack:shot,triggers,aim:state.turn!==p&&state.aim||null,turnNo:state.turnNo,myTurn:state.turn===p,waiting:!!pending&&pending.p!==p,deadline:deadline(state),
  winner:state.winner===null?null:state.winner===-1?'draw':state.winner===p?'me':'opponent',me,opponent:enemy,choice,moves:moves(state,p),mulligan,events,
  log:state.log.filter(entry=>entry.only===undefined||entry.only===p).map(({n,text})=>({n,text})),
  cards:Object.fromEntries([...shown].map(id=>[id,id.endsWith('*')?{...state.defs[id.slice(0,-1)],holo:true}:state.defs[id]]))};
}
