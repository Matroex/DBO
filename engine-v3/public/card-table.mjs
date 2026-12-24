// Karty DBOIdle [57c]: poczekalnia, stół do gry na żywo i ranking. Zasady i czas liczy serwer.
import {cardTile} from '/card-view.mjs';
import {confirmClick} from '/confirm-click.mjs';

const errors={cards_disabled:'Karty są teraz wyłączone.',already_playing:'Jedno z Was jest już w grze.',deck_invalid:'Ta talia nie jest gotowa do gry.',card_unsupported:'W talii jest karta, której gra jeszcze nie obsługuje.',player_not_found:'Nie ma takiego gracza.',invite_gone:'To zaproszenie już wygasło.',game_over:'Ta partia jest już zakończona.',invalid_move:'Ten ruch jest teraz niedozwolony.',must_attack:'Któryś z Twoich wojowników musi jeszcze zaatakować.'};
const keywordNames={B:'Blocker',SA:'atakuje od razu',DB:'łamie 2 tarcze',TB:'łamie 3 tarcze',SL:'Slayer',NG:'nie atakuje graczy',NGentry:'w turze wejścia atakuje tylko wojowników',NB:'nie można go zablokować',noBlock:'nie blokuje',untargetable:'nie można go wybrać',untappable:'nie można go skręcić',hunter:'atakuje odkręconych'};
const rewardText={week:'Nagrody: 1. miejsce 3× Booster, 2. 2×, 3. 1×, pozostali 5× Karta DBOIdle',month:'Nagrody: 1. miejsce 1× Booster Holo, 2. 10× Booster, 3. 5×, pozostali 1× Booster'};
const el=(tag,className='',...children)=>{const node=document.createElement(tag);if(className)node.className=className;node.append(...children);return node;};
const button=(label,onClick,className='')=>{const node=el('button',className,label);node.type='button';node.onclick=onClick;return node;};

export function initCardTable({root,api,characterId,enabled,open}){
 const play=root.querySelector('#cardsPlay'),ranking=root.querySelector('#cardsRanking');
 let data=null,decks=[],owner='',selected=null,picked=new Set(),inspected=null,until=0,drawn='',message='',busy=false,timer=0,announced='';
 const toast=el('div','card-toast');toast.setAttribute('role','status');toast.hidden=true;document.body.append(toast);
 const watching=()=>!root.hidden&&!play.hidden;
 const reset=()=>{selected=null;picked=new Set();};

 async function loadDecks(){
  const id=characterId();if(!id)return;
  try{const result=await api.cards(id);if(characterId()===id&&result.enabled)decks=result.decks.filter(d=>d.legal);}catch(e){message='Błąd: '+e.message;}
 }
 // Jedna pętla odpytywania: szybko w grze i w kolejce, rzadko w poszukiwaniu zaproszeń.
 function schedule(delay){clearTimeout(timer);timer=setTimeout(()=>void poll(),delay);}
 async function poll(){
  const id=characterId();
  if(id!==owner){owner=id;data=null;decks=[];message='';drawn='';announced='';reset();toast.hidden=true;}
  if(!id||!enabled()){toast.hidden=true;schedule(5000);return;}
  try{const result=await api.cardGame(id);if(characterId()===id&&!busy)accept(result);}
  catch(e){message='Brak połączenia: '+e.message;draw();}
  const live=data?.game&&data.game.winner===null||data?.queued||data?.sent;
  schedule(live?1500:8000);
 }
 function accept(result){
  if(!result.enabled){data=null;draw(true);return;}
  if(result.game?.id!==data?.game?.id||result.game?.version!==data?.game?.version){reset();if(result.game&&!data?.game)inspected=null;}
  data=result;
  if(data.game)until=Date.now()+data.game.remainingMs;
  notify();draw();
 }
 // Gracz poza stołem dowiaduje się o zaproszeniu i o rozpoczętej partii.
 function notify(){
  const game=data.game&&data.game.winner===null?data.game:null,invite=data.invites[0];
  const key=game?'game:'+game.id:invite?'invite:'+invite.id:'';
  if(!key||watching()){toast.hidden=true;return;}
  if(key===announced)return;
  announced=key;
  toast.replaceChildren(el('span','',game?'Karty: trwa Twoja partia z graczem '+game.opponent.name+'.':'Karty: '+invite.name+' zaprasza Cię do gry.'),
   button('Otwórz',()=>{toast.hidden=true;open();},'market-primary'),button('Zamknij',()=>{toast.hidden=true;}));
  toast.hidden=false;
 }
 async function send(input){
  const id=characterId();if(busy||!id)return;busy=true;message='';
  try{const result=await api.playCards(id,input);if(characterId()===id){message=errors[result.rejected]??'';reset();accept(result);}}
  catch(e){message=errors[e.message]??'Błąd: '+e.message;}
  busy=false;draw(true);schedule(1000);
 }
 const move=action=>void send({action:'move',gameId:data.game.id,move:action});

 function draw(force=false){
  if(!watching())return;
  // Bez zmiany stanu nie przebudowujemy widoku, żeby nie gubić pola tekstowego ani kliknięć.
  const signature=JSON.stringify([data&&{...data,game:data.game&&{...data.game,remainingMs:0}},message,decks.map(d=>d.id)]);
  if(!force&&signature===drawn)return;
  drawn=signature;
  const note=el('p','market-status',message);note.setAttribute('role','status');
  play.replaceChildren(note,...data?data.game?table(data.game):lobby():[el('p','','Ładowanie…')]);
  clock();
 }
 function lobby(){
  const deck=el('select');deck.name='deck';
  for(const d of decks)deck.add(new Option(d.name,d.id));
  const kept=play.querySelector('select[name=deck]')?.value;if(kept&&decks.some(d=>d.id===kept))deck.value=kept;
  const name=el('input');name.name='opponent';name.maxLength=32;name.placeholder='Nazwa postaci';name.value=play.querySelector('input[name=opponent]')?.value??'';
  const none=!decks.length;
  const search=data.queued?button('Przestań szukać',()=>void send({action:'leaveQueue'})):button('Szukaj przeciwnika',()=>void send({action:'queue',deckId:deck.value}),'market-primary');
  search.disabled=none&&!data.queued;
  const queue=el('div','card-lobby-box',el('h3','','Gra rankingowa'),el('p','',data.queued?'Szukamy przeciwnika…':'Losowy przeciwnik. Wygrana +3 punkty, przegrana −1.'),search);
  const form=el('form','card-lobby-box',el('h3','','Gra towarzyska'),el('label','','Zaproś gracza ',name));
  if(data.sent)form.append(el('p','','Czekamy na odpowiedź gracza '+data.sent+'…'),button('Cofnij zaproszenie',()=>void send({action:'cancelInvite'})));
  else{const submit=el('button','','Wyślij zaproszenie');submit.disabled=none;form.append(submit);}
  form.onsubmit=event=>{event.preventDefault();if(!none&&name.value.trim())void send({action:'invite',name:name.value.trim(),deckId:deck.value});};
  const invites=data.invites.map(invite=>{
   const accept=button('Graj',()=>void send({action:'accept',inviteId:invite.id,deckId:deck.value}),'market-primary');accept.disabled=none;
   return el('p','card-invite',el('strong','',invite.name),' zaprasza Cię do gry. ',accept,button('Odrzuć',()=>void send({action:'decline',inviteId:invite.id})));
  });
  return [none?el('p','','Najpierw zbuduj pełną talię w zakładce „Talie”.'):el('label','card-lobby-deck','Grasz talią ',deck),...invites,el('div','card-lobby',queue,form)];
 }

 // ---------- Stół ----------
 function preview(game){
  const card=game.cards[inspected];
  if(!card)return [el('p','','Wskaż kartę, aby ją przeczytać.')];
  return [cardTile(card),el('p','',[card.race,card.character].filter(Boolean).join(' · ')),el('p','card-inspect-text',card.text||'Bez zdolności.')];
 }
 function inspect(game,cardId){inspected=cardId;play.querySelector('.card-inspect')?.replaceChildren(...preview(game));}
 // Karta na stole: podgląd po najechaniu, klik zależnie od kontekstu.
 function piece(game,node,cardId,onClick,marks=''){
  const wrap=el(onClick||cardId?'button':'div','card-piece '+marks,node);
  if(wrap instanceof HTMLButtonElement){wrap.type='button';wrap.onclick=onClick??(()=>inspect(game,cardId));}
  if(cardId){wrap.onpointerenter=wrap.onfocus=()=>inspect(game,cardId);wrap.setAttribute('aria-label',game.cards[cardId].name);}
  return wrap;
 }
 const pickTarget=target=>{
  const {kind,u}=selected;
  move(kind==='attack'?{type:'attack',attacker:u,target}:{type:'play',card:u,target});
 };
 function targetsOfSelection(game){
  if(!selected||selected.kind==='hand')return [];
  return (selected.kind==='attack'?game.moves.attack:game.moves.play).find(m=>m.u===selected.u)?.targets??[];
 }
 const select=(kind,u)=>{selected=selected&&selected.u===u&&selected.kind===kind?null:{kind,u};draw(true);};
 function field(game,side,own){
  const targets=targetsOfSelection(game);
  return el('div','card-zone card-field',...side.field.map(entry=>{
   const {u}=entry,target=targets.includes(u),attacker=own&&game.moves.attack.some(m=>m.u===u);
   const onClick=target?()=>pickTarget(u):attacker?()=>select('attack',u):null;
   const tile=el('div','card-unit',cardTile(game.cards[entry.card]),el('span','card-power',String(entry.power)+(entry.under?' ⬆':'')));
   const node=piece(game,tile,entry.card,onClick,(entry.tapped?'is-tapped ':'')+(target?'is-target ':'')+(attacker?'is-ready ':'')+(selected?.u===u?'is-selected':''));
   node.title=[game.cards[entry.card].name,...entry.keywords.map(k=>keywordNames[k]).filter(Boolean),entry.tapped?'skręcony':''].filter(Boolean).join(' · ');
   return node;
  }));
 }
 function shieldRow(game,side,own){
  const face=!own&&targetsOfSelection(game).includes('player'),attack=face?()=>pickTarget('player'):null;
  const shields=side.shields.map(entry=>piece(game,entry.card?cardTile(game.cards[entry.card]):el('div','card-back','Tarcza'),entry.card??null,attack,'card-shield '+(face?'is-target':'')));
  const grave=button('',()=>play.querySelector('.card-inspect')?.replaceChildren(el('h4','','Cmentarz: '+side.name),...side.grave.map(e=>button(game.cards[e.card].name,()=>inspect(game,e.card)))),'card-pile');
  grave.append(el('span','','Cmentarz'),el('strong','',String(side.grave.length)));grave.disabled=!side.grave.length;
  const deck=el('div','card-pile card-back',el('span','','Talia'),el('strong','',String(side.deck)));
  const piles=el('div','card-piles',...own?[deck,grave]:[grave,deck]);
  const row=el('div','card-shields',...shields);
  if(face)row.append(button('Atakuj gracza',attack,'market-primary'));
  return el('div','card-zone card-shield-row',...own?[row,piles]:[piles,row]);
 }
 const manaRow=(game,side)=>el('div','card-zone card-mana',el('span','card-zone-name','Mana '+side.mana.filter(m=>!m.tapped).length+'/'+side.mana.length),...side.mana.map(entry=>{
  const card=game.cards[entry.card];
  return piece(game,el('span','card-chip dbo-card-'+card.color,card.name),entry.card,null,entry.tapped?'is-tapped':'');
 }));
 function hand(game){
  return el('div','card-zone card-hand',...game.me.hand.map(entry=>{
   const {u}=entry,usable=game.moves.charge.includes(u)||game.moves.play.some(m=>m.u===u);
   const node=cardTile(game.cards[entry.card]);node.querySelector('.dbo-card-cost').textContent=String(entry.cost);
   return piece(game,node,entry.card,usable?()=>{inspected=entry.card;select('hand',u);}:null,(usable?'is-ready ':'')+(selected?.u===u?'is-selected':''));
  }));
 }
 function handActions(game){
  if(!selected)return [];
  if(selected.kind==='attack')return [el('span','','Wskaż cel ataku.')];
  const {u}=selected,option=game.moves.play.find(m=>m.u===u),actions=[];
  if(game.moves.charge.includes(u))actions.push(button('Połóż do many',()=>move({type:'charge',card:u})));
  if(selected.kind==='evolve')actions.push(el('span','','Wskaż wojownika do ewolucji.'));
  else if(option)actions.push(button(option.targets?'Ewoluuj':'Zagraj',()=>{if(option.targets){selected={kind:'evolve',u};draw(true);}else move({type:'play',card:u});},'market-primary'));
  return actions;
 }
 function choicePanel(game){
  const {choice}=game;
  if(!choice)return null;
  const confirm=button('Zatwierdź',()=>move({type:'pick',ids:[...picked]}),'market-primary');
  confirm.disabled=picked.size<choice.min||picked.size>choice.max;
  const items=choice.items.map((item,index)=>{
   const node=item.card?cardTile(game.cards[item.card]):el('div','card-back',item.label??'Tarcza '+(index+1));
   const wrap=piece(game,node,item.card??null,()=>{
    if(picked.has(item.id))picked.delete(item.id);
    else{if(choice.max===1)picked.clear();picked.add(item.id);}
    draw(true);
   },picked.has(item.id)?'is-selected':'');
   if(item.mine!==undefined)wrap.append(el('span','card-owner',item.mine?'Twój':'Przeciwnika'));
   return wrap;
  });
  const limits=choice.min===choice.max?String(choice.min):choice.min+'–'+choice.max;
  return el('div','card-choice',el('h3','',choice.title+' ('+limits+')'),el('div','card-zone',...items),confirm);
 }
 function table(game){
  const over=game.winner!==null;
  const head=el('div','card-table-head',
   el('strong','',game.opponent.name+' · ręka: '+game.opponent.hand),
   el('span','card-turn',over?{me:'Wygrana!',opponent:'Przegrana',draw:'Remis'}[game.winner]:game.choice?'Twój wybór':game.waiting?'Przeciwnik wybiera':game.myTurn?'Twoja tura':'Tura przeciwnika'),
   el('span','card-clock'),el('span','',game.ranked?'Rankingowa':'Towarzyska'));
  const controls=el('div','card-controls',...handActions(game));
  if(over)controls.append(button('Wróć do poczekalni',()=>void send({action:'close',gameId:game.id}),'market-primary'));
  else{
   const end=button('Zakończ turę',()=>move({type:'end'}),'market-primary');end.disabled=!game.moves.end;
   controls.append(end,button('Poddaj się',()=>{if(confirmClick('Poddać partię?'))move({type:'surrender'});}));
  }
  const log=el('ol','card-log',...game.log.slice(-8).map(entry=>el('li','',entry.text)));
  const board=el('div','card-board',manaRow(game,game.opponent),shieldRow(game,game.opponent,false),field(game,game.opponent,false),
   field(game,game.me,true),shieldRow(game,game.me,true),manaRow(game,game.me));
  return [head,choicePanel(game),el('div','card-table',board,el('aside','card-inspect',...preview(game))),controls,over?null:hand(game),log].filter(Boolean);
 }
 function clock(){
  const node=play.querySelector('.card-clock');
  if(node&&data?.game)node.textContent=data.game.winner===null?Math.max(0,Math.ceil((until-Date.now())/1000))+' s':'';
 }
 setInterval(clock,500);

 async function showRanking(){
  const id=characterId();if(!id)return;
  ranking.replaceChildren(el('p','','Ładowanie…'));
  try{
   const result=await api.cardRanking(id);
   if(characterId()!==id)return;
   if(!result.enabled){ranking.replaceChildren(el('p','',errors.cards_disabled));return;}
   ranking.replaceChildren(...[['week','Ranking tygodnia'],['month','Ranking miesiąca']].map(([kind,title])=>{
    const {rows,minGames}=result[kind];
    const tableNode=el('table','card-ranking',el('thead','',el('tr','',...['Miejsce','Postać','Punkty','Wygrane','Gry'].map(t=>el('th','',t)))),
     el('tbody','',...rows.map(r=>el('tr',r.me?'is-me':'',...[r.place,r.name,r.points,r.wins,r.games].map(v=>el('td','',String(v)))))));
    return el('section','card-lobby-box',el('h3','',title),el('p','',rewardText[kind]+' (od 4. miejsca wymagane '+minGames+' gier).'),rows.length?tableNode:el('p','','Nikt jeszcze nie zagrał.'));
   }));
  }catch(e){ranking.replaceChildren(el('p','','Błąd: '+e.message));}
 }
 schedule(1000);
 return {
  async tab(name){
   if(name==='ranking')void showRanking();
   if(name!=='play')return;
   toast.hidden=true;drawn='';play.replaceChildren(el('p','','Ładowanie…'));
   await loadDecks();draw(true);schedule(0);
  },
 };
}
