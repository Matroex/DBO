// [57f] Animacje stołu: serwer mówi, co się stało (events), a tu tylko to pokazujemy na gotowym widoku.
// Nic nie blokuje sterowania: stół jest już w stanie końcowym, a kliknięcie gdziekolwiek pomija resztę.
import {cardTile} from '/card-view.mjs';

const still=matchMedia('(prefers-reduced-motion: reduce)');
const labels={draw:'Dobranie kart',discardOwn:'Odrzucenie',search:'Szukanie w talii',tapAll:'Zakręcenie',tap:'Zakręcenie',destroyAll:'Zniszczenie',destroy:'Zniszczenie',sacrifice:'Poświęcenie',
 discount:'Zniżka',gameDiscount:'Zniżka',absorb:'Wchłonięcie',takeAlong:'Zniszczenie',bounce:'Cofnięcie',bounceAll:'Cofnięcie',unevolve:'Koniec ewolucji',toMana:'Do many',exile:'Usunięcie z gry',
 oppDiscard:'Odrzucenie',oppSacrifice:'Poświęcenie',oppManaBurn:'Spalenie many',manaLimit:'Spalenie many',burnShield:'Spalenie tarczy',copySpell:'Kopia zaklęcia',deckToMana:'Mana z talii',
 manaToHand:'Z many na rękę',recover:'Odzyskanie',graveToMana:'Z cmentarza do many',untapAll:'Odkręcenie',summonFrom:'Przywołanie',peekDeck:'Wierzch talii',breakOwn:'Rozbicie tarczy',
 peekShield:'Podgląd tarczy',shieldFromDeck:'Nowa tarcza',grantAll:'Wzmocnienie',grant:'Wzmocnienie',protect:'Bariera',raceBoost:'Wzmocnienie rasy',curse:'Klątwa',provoke:'Prowokacja',
 drawPerStrong:'Dobranie kart',swapPower:'Zamiana siły',swapSelf:'Zamiana siły',steal:'Przejęcie',handManaSwap:'Wymiana z maną',quickEvolve:'Ewolucja',modes:'Wybór efektu'};
const moving=['draw','charge','summon','evolve'];

export function createCardFx(){
 let layer=null,token=0;
 const running=new Set(),hidden=new Set();
 function skip(){
  token++;
  for(const animation of running)animation.cancel();
  running.clear();
  for(const node of hidden)node.style.visibility='';
  hidden.clear();layer?.remove();layer=null;
  removeEventListener('pointerdown',skip,true);
 }
 // Położenia i wygląd kart sprzed przerysowania: stąd startują ruchy.
 // W ręce pudełkiem karty jest tylko jej widoczny pasek, więc ruch liczymy od samej karty.
 const box=node=>(node.closest('.card-hand')?node.firstElementChild:node).getBoundingClientRect();
 function snapshot(root){
  const cards=new Map(),zones=new Map();
  for(const node of root.querySelectorAll('[data-u]'))cards.set(node.dataset.u,{rect:box(node),node:node.cloneNode(true)});
  for(const node of root.querySelectorAll('[data-zone]'))zones.set(node.dataset.zone,node.getBoundingClientRect());
  return {cards,zones};
 }
 const animate=(node,frames,options)=>{
  const animation=node.animate(frames,{easing:'ease-out',fill:'both',...options});running.add(animation);
  return animation.finished.then(()=>{running.delete(animation);},()=>{});
 };
 // Prostokąt wielkości karty na środku strefy, gdy nie ma konkretnej karty.
 const spot=rect=>{if(!rect)return null;const width=Math.min(60,rect.width),height=width*1.4;return new DOMRect(rect.x+(rect.width-width)/2,rect.y+(rect.height-height)/2,width,height);};

 async function play({root,events,before,prev,next}){
  skip();
  if(still.matches)return;
  const run=token,speed=events.length>6?0.6:1;
  layer=document.createElement('div');layer.className='card-fx';layer.setAttribute('aria-hidden','true');root.append(layer);
  addEventListener('pointerdown',skip,true);
  const find=u=>u===undefined?null:root.querySelector('[data-u="'+u+'"]');
  const zone=name=>root.querySelector('[data-zone="'+name+'"]')?.getBoundingClientRect()??before.zones.get(name);
  const from=(u,fallback)=>before.cards.get(String(u))?.rect??spot(zone(fallback));
  const side=event=>event.mine?'me':'opp';
  const name=event=>next.cards[event.card]?.name??'';
  const face=event=>{
   const node=document.createElement('div');node.className='card-piece';
   const card=event.card&&next.cards[event.card];
   if(card)node.append(cardTile(card));else{const back=document.createElement('div');back.className='card-back';node.append(back);}
   return node;
  };
  const place=(node,rect)=>{
   node.classList.add('card-ghost');
   Object.assign(node.style,{left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',height:rect.height+'px'});
   layer?.append(node);return node;
  };
  const reveal=node=>{if(node){node.style.visibility='';hidden.delete(node);}};
  const hide=node=>{if(node){node.style.visibility='hidden';hidden.add(node);}};
  const move=(a,b)=>'translate('+(b.x-a.x)+'px,'+(b.y-a.y)+'px) scale('+b.width/a.width+','+b.height/a.height+')';
  // Lot karty z `a` do `b`; cel w gotowym widoku pokazuje się dopiero po wylądowaniu.
  async function fly(node,a,b,{ms=380,delay=0,target=null,via=[]}={}){
   if(!a||!b){reveal(target);return;}
   place(node,a);
   await animate(node,[{transform:'none'},...via,{transform:move(a,b)}],{duration:ms*speed,delay:delay*speed});
   node.remove();reveal(target);
  }
  const flash=(node,colour,ms=600)=>node?animate(node,[{boxShadow:'0 0 0 0 transparent'},{boxShadow:'0 0 0 4px '+colour+', 0 0 22px 10px '+colour,offset:.4},{boxShadow:'0 0 0 0 transparent'}],{duration:ms*speed,fill:'none'}):Promise.resolve();
  async function banner(text,kind='',ms=650){
   const node=document.createElement('div');node.className='card-banner '+kind;node.textContent=text;layer?.append(node);
   const at=(scale,opacity,offset)=>({opacity,transform:'translate(-50%,-50%) scale('+scale+')',...offset!==undefined&&{offset}});
   await animate(node,[at(.6,0),at(1,1,.25),at(1,1,.8),at(1.1,0)],{duration:ms*speed});
   node.remove();
  }

  const steps={
   async deal(){
    const moves=[];
    for(const who of ['me','opp']){
     const deck=spot(zone(who+':deck'));
     root.querySelectorAll('[data-zone="'+who+':shields"] .card-piece, [data-zone="'+who+':hand"] .card-piece').forEach((target,i)=>{
      const rect=box(target);hide(target);moves.push(fly(face({}),deck,rect,{ms:300,delay:i*60,target}));
     });
    }
    await Promise.all(moves);
   },
   async mulligan(event){
    if(!event.count)return;
    void banner((event.mine?'Wymieniasz':'Przeciwnik wymienia')+' karty: '+event.count,'',800);
    await Promise.all(Array.from({length:event.count},(_,i)=>fly(face({}),spot(zone(side(event)+':hand')),spot(zone(side(event)+':deck')),{delay:i*60})));
   },
   async draw(event){
    const target=find(event.u);
    await fly(face(event),spot(zone(side(event)+':deck')),(target&&box(target))??spot(zone(side(event)+':hand')),{target,ms:300});
   },
   async charge(event){
    const target=find(event.u);
    const card=face(event);
    // [57i] Moja karta obraca się w locie do góry nogami; przeciwnika leci prosto.
    if(event.mine&&card.firstChild)void animate(card.firstChild,[{rotate:'0deg'},{rotate:'180deg'}],{duration:450*speed});
    await fly(card,from(event.u,side(event)+':hand'),target?.getBoundingClientRect(),{target,ms:450});
    await flash(target,'#9fe6eacc',350);
   },
   async summon(event){
    const target=find(event.u),a=from(event.u,side(event)+':hand');
    if(!target||!a){reveal(target);return;}
    const b=target.getBoundingClientRect();
    // Kto jeszcze nie może atakować, „upada” na pole: zawisa wysoko, spada z rozpędu i rozpłaszcza się [57h].
    if([...next.me.field,...next.opponent.field].find(c=>c.u===event.u)?.asleep){
     const over=(grow,x,y,w=grow,h=grow)=>move(a,new DOMRect(b.x-b.width*(w-1)/2+x,b.y+y,b.width*w,b.height*h));
     await fly(face(event),a,b,{target,ms:800,via:[{transform:over(1.7,0,-b.height*.9)+' rotate(-10deg)',offset:.45,easing:'cubic-bezier(.6,0,1,.6)'},{transform:over(1,0,b.height*.2,1.25,.8),offset:.82}]});
     await animate(target,[{transform:'translateY(0)'},{transform:'translateY(-7px)'},{transform:'translateY(0)'}],{duration:220*speed,fill:'none'});
     return;
    }
    // „Rzut”: karta leci nad pole powiększona i opada.
    await fly(face(event),a,b,{target,ms:500,via:[{transform:'translate('+(b.x-a.x)+'px,'+(b.y-a.y-24)+'px) scale(1.35)',offset:.7}]});
    await flash(target,'#ffffffaa',250);
   },
   async evolve(event){
    void banner('Ewolucja: '+name(event),'is-gold');
    await steps.summon(event);
    await flash(find(event.u),'#ffd85a');
   },
   async st(event){await banner('Shield Trigger! '+name(event),'is-gold');},
   async spell(event){
    const a=from(event.u,side(event)+':hand'),board=root.querySelector('.card-board')?.getBoundingClientRect();
    if(!a||!board)return;
    const big=new DOMRect(board.x+board.width/2-70,Math.max(0,Math.min(innerHeight-196,board.y+board.height/2-98)),140,196);
    const node=place(face(event),big);
    await animate(node,[{transform:move(big,a),opacity:.6},{transform:'none',opacity:1,offset:.3},{transform:'none',opacity:1,offset:.85},{transform:'scale(1.2)',opacity:0}],{duration:900*speed,easing:'ease-in-out'});
    node.remove();
   },
   async attack(event){
    const node=find(event.u);if(!node)return;
    const a=node.getBoundingClientRect();
    const b=event.target==='player'?zone((event.mine?'opp':'me')+':shields'):(find(event.target)?.getBoundingClientRect()??before.cards.get(String(event.target))?.rect);
    if(!b)return;
    const dx=(b.x+b.width/2-a.x-a.width/2)*.75,dy=(b.y+b.height/2-a.y-a.height/2)*.75,ghost=/** @type {any} */(node.cloneNode(true));
    ghost.classList.remove('is-tapped','is-ready','is-selected');hide(node);place(ghost,a);
    // Karta się zakręca, rusza na cel i wraca.
    await animate(ghost,[{transform:'none'},{transform:'rotate(12deg)',offset:.2},{transform:'translate('+dx+'px,'+dy+'px) rotate(12deg) scale(1.15)',offset:.6},{transform:'rotate(12deg)'}],{duration:700*speed,easing:'ease-in-out'});
    ghost.remove();reveal(node);
   },
   async block(event){void banner('Blocker!','is-blue',550);await flash(find(event.u),'#5ab4ff',700);},
   async shield(event){
    const old=before.cards.get(String(event.u));if(!old)return;
    const target=find(event.u),node=place(old.node.cloneNode(true),old.rect);
    hide(target);
    node.classList.remove('is-target','is-aimed');
    await animate(node,[{transform:'none',filter:'none'},{transform:'translateX(-6px) rotate(-6deg)',filter:'brightness(2.2)'},{transform:'translateX(6px) rotate(6deg)'},{transform:'none',filter:'brightness(2.5)'}],{duration:300*speed});
    // [57j] Tarcza pęka: dwie połówki z poszarpaną krawędzią rozlatują się na boki.
    const halves=['polygon(0 0,62% 0,40% 36%,60% 62%,38% 100%,0 100%)','polygon(62% 0,100% 0,100% 100%,38% 100%,60% 62%,40% 36%)'].map((clip,i)=>{
     const part=place(/** @type {any} */(node.cloneNode(true)),old.rect),sign=i?1:-1;
     Object.assign(part.style,{clipPath:clip,transformOrigin:'center'});
     return animate(part,[{transform:'none',filter:'brightness(2.5)',opacity:1},{opacity:1,offset:.6},{transform:'translate('+sign*old.rect.width*.7+'px,'+old.rect.height*.4+'px) rotate('+sign*32+'deg)',filter:'brightness(1)',opacity:0}],{duration:550*speed}).then(()=>part.remove());
    });
    node.remove();
    await Promise.all(halves);
    await fly(face(event),old.rect,target?.getBoundingClientRect()??spot(zone(side(event)+(event.burn?':grave':':hand'))),{target,ms:400});
   },
   // Nieużyty Shield Trigger zlatuje znad stołu do ręki.
   async keep(event){
    const target=find(event.u),a=before.cards.get(String(event.u))?.rect;
    if(target&&a){hide(target);await fly(face({card:next.me.hand.find(c=>c.u===event.u)?.card}),a,box(target),{target,ms:400});}
   },
   async leave(event){
    const a=from(event.u,side(event)+':field');if(!a)return;
    const target=event.to==='hand'||event.to==='mana'?find(event.u):null;
    hide(target);
    if(event.to==='grave'||event.to==='exile'){
     // Śmierć: karta szarzeje, znika z pola i pojawia się na cmentarzu.
     const node=place(before.cards.get(String(event.u))?.node.cloneNode(true)??face(event),a);
     await animate(node,[{filter:'none'},{filter:'grayscale(1) brightness(.7)'}],{duration:300*speed});
     if(event.to==='exile')await animate(node,[{opacity:1},{opacity:0,transform:'scale(.3) rotate(40deg)'}],{duration:350*speed});
     node.remove();
     if(event.to==='exile')return;
    }
    const card=face(event);if(event.to==='grave')card.style.filter='grayscale(1)';
    await fly(card,a,target?.getBoundingClientRect()??spot(zone(side(event)+':'+({hand:'hand',mana:'mana'}[event.to]??'grave'))),{target,ms:420});
   },
   async discard(event){await fly(face(event),from(event.u,side(event)+':hand'),spot(zone(side(event)+':grave')),{ms:400});},
   async effect(event){
    if(event.op==='protect')for(const node of root.querySelectorAll('[data-zone="'+side(event)+':field"] .card-piece'))void flash(node,'#ffd85a',900);
    else void flash(find(event.u),'#b98cff');
    await banner((labels[event.op]??'Zdolność')+(name(event)?' · '+name(event):''),event.op==='protect'?'is-gold':'',600);
   },
   async turn(event){await banner(event.mine?'Twoja tura':'Tura przeciwnika',event.mine?'is-gold':'',700);},
  };
  // [57i] Zapłacona mana obraca się razem, a na początku tury tak samo wraca.
  for(const who of ['me','opponent'])for(const mana of next[who].mana){
   const was=prev?.[who].mana.find(m=>m.u===mana.u),node=was&&was.tapped!==mana.tapped?find(mana.u):null;
   if(node?.firstChild)void animate(node.firstChild,[{rotate:(who==='me'?180:0)+(was.tapped?90:0)+'deg',scale:was.tapped?.75:1,offset:0}],{duration:500*speed,fill:'none'});
  }
  // Karty, które dopiero dolecą, nie mogą być widoczne przed swoim ruchem.
  if(!events.some(e=>e.type==='deal'))for(const event of events)if(moving.includes(event.type))hide(find(event.u));
  for(const event of events){
   if(run!==token)return;
   await steps[event.type]?.(event);
  }
  if(run!==token)return;
  // Skutki widać na samych kartach: zakręcenie, zmiana siły i nowe zdolności.
  const old=new Map([...prev?.me.field??[],...prev?.opponent.field??[]].map(c=>[c.u,c])),pulses=[];
  const fought=events.some(e=>e.type==='attack'||e.type==='block');
  for(const card of [...next.me.field,...next.opponent.field]){
   const was=old.get(card.u);if(!was)continue;
   const colour=card.keywords.some(k=>!was.keywords.includes(k))?'#5ab4ff':card.power>was.power?'#ffd85a':card.power<was.power?'#b98cff':card.tapped&&!was.tapped&&!fought?'#ff6f5e':null;
   if(colour)pulses.push(flash(find(card.u),colour,800));
  }
  if(next.winner!==null&&prev&&prev.winner===null)pulses.push(banner({me:'Wygrana!',opponent:'Przegrana',draw:'Remis'}[next.winner],next.winner==='me'?'is-gold is-big':'is-big',1000));
  await Promise.all(pulses);
  if(run===token)skip();
 }
 return {snapshot,play,skip};
}
