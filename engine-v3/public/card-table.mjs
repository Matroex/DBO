// Karty DBOIdle [57c][57f]: poczekalnia, stół do gry na żywo i ranking. Zasady i czas liczy serwer; animacje: card-fx.mjs.
import {abilityList,cardTile} from '/card-view.mjs';
import {confirmClick} from '/confirm-click.mjs';
import {createCardFx} from '/card-fx.mjs';

const errors={cards_disabled:'Karty są teraz wyłączone.',already_playing:'Jedno z Was jest już w grze.',deck_invalid:'Ta talia nie jest gotowa do gry.',card_unsupported:'W talii jest karta, której gra jeszcze nie obsługuje.',player_not_found:'Nie ma takiego gracza.',invite_gone:'To zaproszenie już wygasło.',game_over:'Ta partia jest już zakończona.',invalid_move:'Ten ruch jest teraz niedozwolony.',mana_short:'Za mało many',mana_color:'Brak many żywiołu',must_attack:'Któryś z Twoich wojowników musi jeszcze zaatakować.'};
const keywordNames={B:'Blocker',SA:'atakuje od razu',DB:'łamie 2 tarcze',TB:'łamie 3 tarcze',SL:'Slayer',NG:'nie atakuje graczy',NGentry:'w turze wejścia atakuje tylko wojowników',NB:'nie można go zablokować',noBlock:'nie blokuje',untargetable:'nie można go wybrać',untappable:'nie można go skręcić',hunter:'atakuje odkręconych'};
const pointsRule='Wygrana +3 punkty, przy przewadze nad przeciwnikiem przed partią od 51 punktów +1, od 101 bez punktów (osobno w tygodniu i miesiącu). Przegrana lub remis −1.';
const rewardText={week:'Nagrody: 1. miejsce 3× Booster, 2. 2×, 3. 1×, pozostali 5× Karta DBOIdle',month:'Nagrody: 1. miejsce 1× Booster Holo, 2. 10× Booster, 3. 5×, pozostali 1× Booster'};
const el=(tag,className='',...children)=>{const node=document.createElement(tag);if(className)node.className=className;node.append(...children);return node;};
const button=(label,onClick,className='')=>{const node=el('button',className,label);node.type='button';node.onclick=onClick;return node;};

const arrowHead='<defs><marker id="cardArrowHead" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#5fe08a"/></marker></defs>';

export function initCardTable({root,api,characterId,enabled,open}){
 const play=root.querySelector('#cardsPlay'),ranking=root.querySelector('#cardsRanking');
 let data=null,decks=[],owner='',selected=null,picked=new Set(),inspected=null,until=0,drawn='',message='',busy=false,timer=0,sent=0,announced='';
 // Mana wybrana do zapłaty [57i], w kolejności klikania.
 let chosen=[],warned=0;
 // Ręka [57h]: karta wyciągnięta (`raised`) i ręka wysunięta dotykiem (`opened`).
 let raised=null,opened=false;
 // Napis guzika akcji i chwila, od której go widać.
 let armed={key:'',at:0};
 // [57j] Strzałki: `pointer` to koniec strzałki idącej za myszą, `told` to cel ostatnio pokazany przeciwnikowi.
 let pointer=null,told='',telling=Promise.resolve(),flying=0,marked=[];
 const arrows=document.createElementNS('http://www.w3.org/2000/svg','svg');arrows.setAttribute('class','card-arrow');arrows.dataset.aim='1';
 const toast=el('div','card-toast');toast.setAttribute('role','status');toast.hidden=true;document.body.append(toast);
 const warning=el('div','card-banner card-warning');warning.setAttribute('role','alert');warning.hidden=true;
 const warn=text=>{clearTimeout(warned);warning.textContent=text;warning.hidden=false;warned=setTimeout(()=>{warning.hidden=true;},3000);};
 const watching=()=>!root.hidden&&!play.hidden;
 const reset=()=>{selected=null;picked=new Set();pointer=null;told='';};
 const fx=createCardFx();
 // `fresh`: zdarzenia i widok sprzed zmiany, czekające na najbliższe przerysowanie.
 let seen={id:'',n:0},fresh={events:[],prev:null},dragging=false,searchSince=0;
 const search=el('dialog','card-search'),searchTime=el('p','card-search-time'),cancel=button('Anuluj',()=>void send({action:'leaveQueue'}),'market-primary');
 search.setAttribute('aria-label','Szukanie przeciwnika');
 search.append(el('h3','','Szukamy przeciwnika…'),searchTime,cancel);
 search.oncancel=event=>{event.preventDefault();cancel.click();};
 document.body.append(search);
 // Walka i cmentarze leżą w oknach nad grą. Zwinięcie okna nie rusza partii: wraca się przyciskiem w zakładce.
 // Okna są dziećmi zakładki (style .dbi-cards), a duch przeciągania i animacje muszą być w oknie, bo body jest pod nim.
 const panel=el('div'),battle=el('dialog','card-battle'),graves=el('dialog','card-graves');
 let minimized='',ownGraveFirst=true,read='',filled='';
 battle.setAttribute('aria-label','Walka karciana');graves.setAttribute('aria-label','Cmentarze');
 play.append(panel,battle,graves);
 const minimize=()=>{minimized=data.game.id;syncBattle();};
 battle.oncancel=event=>{event.preventDefault();minimize();};
 // Dotknięcie poza ręką chowa ją z powrotem.
 battle.onpointerdown=event=>{if((opened||raised!==null)&&!event.target?.closest?.('.card-hand')){opened=false;raise(null);}};
 // [57k] Stół i guzik z grafik spoza gita: nowy wygląd włącza się dopiero, gdy plik się wczyta; bez niego zostaje stary.
 let probed=false;
 function probeArt(){
  if(probed||!globalThis.Image)return;
  probed=true;
  for(const [file,mark] of [['stol-poziom','has-table'],['guzik-gotowy','has-guzik']]){
   const image=new Image();image.onload=()=>battle.classList.add(mark);image.src='/engine-art/cards/'+file+'.webp';
  }
 }
 // Przewijamy raz, gdy w otwartym oknie pojawia się ręka; potem przewija gracz.
 let aligned=false;
 function syncBattle(){
  const on=!!data?.game&&watching()&&minimized!==data.game.id;
  // W zwiniętym oknie karty nie mają rozmiaru, więc po otwarciu lift() liczy --cut od nowa.
  if(on)probeArt();
  if(on&&!battle.open){battle.showModal();lift();paint();}
  // Niski ekran: stół się przewija, więc zaczynamy z własną maną nad ręką (ręki nie ma w wymianie kart).
  const row=on?battle.querySelector('.card-hand'):null;
  if(row&&!aligned){
   const board=battle.querySelector('.card-board');
   if(board)battle.scrollTop+=Math.max(0,board.getBoundingClientRect().bottom-row.getBoundingClientRect().y);
  }
  aligned=!!row;
  if(!on&&battle.open)battle.close();
  if(!on&&graves.open)graves.close();
 }
 function syncSearch(){
  const on=!!data?.queued&&watching()&&!(data.game&&data.game.winner===null);
  if(on&&!search.open){searchSince=Date.now()-(data.queuedMs??0);search.showModal();clock();}
  if(!on&&search.open)search.close();
 }

 async function loadDecks(){
  const id=characterId();if(!id)return;
  try{const result=await api.cards(id);if(characterId()===id&&result.enabled)decks=result.decks.filter(d=>d.legal);}catch(e){message='Błąd: '+e.message;}
 }
 // Jedna pętla odpytywania: szybko w grze i w kolejce, rzadko w poszukiwaniu zaproszeń.
 function schedule(delay){clearTimeout(timer);timer=setTimeout(()=>void poll(),delay);}
 async function poll(){
  const id=characterId();
  if(id!==owner){owner=id;fx.skip();search.close();battle.close();graves.close();data=null;decks=[];message='';drawn='';announced='';reset();toast.hidden=true;}
  if(!id||!enabled()){toast.hidden=true;search.close();battle.close();graves.close();schedule(5000);return;}
  // Odpowiedź na pytanie wysłane przed moim ruchem jest już nieaktualna.
  const asked=sent;
  try{const result=await api.cardGame(id);if(characterId()===id&&!busy&&asked===sent)accept(result);}
  catch(e){message='Brak połączenia: '+e.message;draw();}
  if(asked!==sent)return;
  // Zmiana strony bez nowego stanu: okno modalne w ukrytej sekcji blokowałoby grę.
  syncBattle();syncSearch();
  const live=data?.game&&data.game.winner===null||data?.queued||data?.sent;
  // W trwającej partii co sekundę, żeby przeciwnik widział na bieżąco, w co celuje atakujący.
  schedule(data?.game&&data.game.winner===null?1000:live?1500:8000);
 }
 function accept(result){
  if(!result.enabled){data=null;draw(true);syncSearch();return;}
  const game=result.game,prev=data?.game;
  // Nowy stan tej samej partii nie chowa karty spod palca.
  if(game?.id!==prev?.id){raised=null;opened=false;chosen=[];warning.hidden=true;}
  // Po zapłacie albo poza swoją turą zaznaczenie many znika; inaczej zostają tylko karty wciąż wolne.
  const mana=game?.me.mana??[];
  chosen=!game?.myTurn||mana.some(m=>m.tapped&&chosen.includes(m.u))?[]:chosen.filter(u=>mana.some(m=>m.u===u));
  if(game?.id!==prev?.id||game?.version!==prev?.version){
   // Ruch przeciwnika w trakcie wymiany nie może kasować mojego zaznaczenia.
   if(!(game?.mulligan&&!game.mulligan.done&&prev?.id===game.id&&prev.mulligan&&!prev.mulligan.done))reset();
   if(game&&!prev)inspected=null;
  }
  if(game){
   // Po odświeżeniu strony nic nie odgrywamy; partia znaleziona na naszych oczach zaczyna się od rozdania.
   const news=seen.id===game.id?game.events.filter(e=>e.n>seen.n):data?game.events:[];
   seen={id:game.id,n:Math.max(0,...game.events.map(e=>e.n))};
   if(news.length&&watching())fresh={events:[...fresh.events,...news],prev:fresh.prev??(prev?.id===game.id?prev:null)};
  }
  data=result;
  if(data.game)until=Date.now()+data.game.remainingMs;
  notify();draw();paint();syncSearch();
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
  const id=characterId();if(busy||!id)return;busy=true;sent++;message='';
  // accept rysuje sam i startuje animację; drugie przerysowanie by ją skasowało.
  let drew=false;
  // Spóźnione celowanie nie może wyprzedzić ataku.
  try{if(flying)await telling;const result=await api.playCards(id,input);if(characterId()===id){
   // Brak many to krótki napis na środku stołu; karta po prostu zostaje w ręce.
   const unpaid=result.rejected?.startsWith('mana_');if(unpaid)warn(errors[result.rejected]);
   message=unpaid||!result.rejected?'':errors[result.rejected]??errors.invalid_move;reset();drawn='';accept(result);drew=true;}}
  catch(e){message=errors[e.message]??'Błąd: '+e.message;}
  busy=false;if(!drew)draw(true);schedule(1000);
 }
 const move=action=>void send({action:'move',gameId:data.game.id,move:action});
 const playMove=(card,target)=>({type:'play',card,...target!==undefined&&{target},mana:[...chosen]});
 function tellAim(){
  const id=characterId(),gameId=data.game.id,shot=selected?.kind==='attack'&&selected.target!==undefined?{attacker:selected.u,target:selected.target,shields:selected.shields}:null;
  const next=shot?JSON.stringify(shot):'';
  if(next===told)return;
  told=next;flying++;
  telling=telling.then(()=>api.playCards(id,{action:'move',gameId,move:{type:'aim',...shot}})).then(()=>{},()=>{}).then(()=>{flying--;});
 }
 // Zielone strzałki: moje celowanie, na żywo celowanie przeciwnika albo trwający atak.
 function paint(){
  for(const node of marked)node.classList.remove('is-aimed');
  marked=[];
  const game=data?.game;
  const shot=game&&battle.open&&game.winner===null?selected?.kind==='attack'?selected:game.aim??game.attack:null;
  const at=u=>battle.querySelector('[data-u="'+u+'"]'),from=shot&&at(shot.u);
  if(!from){arrows.innerHTML='';return;}
  const ends=(shot.target===undefined?[]:shot.shields?.length?shot.shields.map(at)
   :[shot.target==='player'?battle.querySelector('[data-zone="'+(game.myTurn?'opp':'me')+':shields"]'):at(shot.target)]).filter(Boolean);
  const centre=node=>{const r=node.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};};
  for(const node of ends){node.classList.add('is-aimed');marked.push(node);}
  const start=centre(from),to=ends.length?ends.map(centre):pointer?[pointer]:[];
  arrows.innerHTML=to.length?arrowHead+to.map(end=>'<line x1="'+start.x+'" y1="'+start.y+'" x2="'+end.x+'" y2="'+end.y+'" marker-end="url(#cardArrowHead)"/>').join(''):'';
 }
 addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse'||dragging||selected?.kind!=='attack'||selected.target!==undefined)return;
  pointer={x:event.clientX,y:event.clientY};paint();
 });
 // Cel: wojownik, tarcza (kolejne kliknięcie zdejmuje strzałkę, nadmiar wypiera najstarszą) albo gracz bez tarcz.
 function aim(game,target){
  if(game.opponent.shields.some(s=>s.u===target)){
   const breaks=game.moves.attack.find(m=>m.u===selected.u)?.breaks??1;
   const shields=selected.shields.includes(target)?selected.shields.filter(u=>u!==target):[...selected.shields,target].slice(-breaks);
   selected={...selected,shields,target:shields.length?'player':undefined};
  }else selected={...selected,shields:[],target};
  tellAim();draw(true);
 }
 // Upuszczenie strzałki tylko wskazuje cel; atak rusza guzikiem.
 function dropAim(u,game,hit){
  const targets=game.moves.attack.find(m=>m.u===u)?.targets??[];
  const onto=Number(hit?.closest('[data-u]')?.dataset.u),face=targets.includes('player');
  const target=targets.includes(onto)?onto:face&&game.opponent.shields.some(s=>s.u===onto)?onto
   :face&&!game.opponent.shields.length&&hit?.closest('[data-zone]')?.dataset.zone==='opp:shields'?'player':undefined;
  if(target===undefined)return;
  if(selected?.kind!=='attack'||selected.u!==u)selected={kind:'attack',u,shields:[]};
  if(!selected.shields.includes(target))aim(game,target);
 }

 function draw(force=false){
  if(!watching()||dragging)return;
  const note=()=>{const node=el('p','market-status',message);node.setAttribute('role','status');return node;};
  // Bez zmiany stanu nie przebudowujemy widoku, żeby nie gubić pola tekstowego ani kliknięć.
  // Samo celowanie przeciwnika rysuje paint(): przebudowa przerwałaby animację.
  const signature=JSON.stringify([data&&{...data,queuedMs:0,game:data.game&&{...data.game,remainingMs:0,aim:null}},message,decks.map(d=>d.id)]);
  if(!force&&signature===drawn)return;
  drawn=signature;
  fx.skip();
  const before=fx.snapshot(play),{events,prev}=fresh;fresh={events:[],prev:null};
  const game=data?.game;
  panel.replaceChildren(note(),...data?game?[away(game)]:lobby():[el('p','','Ładowanie…')]);
  battle.replaceChildren(...game?[note(),...table(game),warning,arrows]:[]);
  syncBattle();
  if(graves.open)fillGraves();
  lift();
  paint();
  clock();
  if(battle.open&&events.length)void fx.play({root:battle,events,before,prev,next:data.game});
 }
 function away(game){
  const back=button(game.winner===null?'Wróć do walki':'Pokaż wynik',()=>{minimized='';syncBattle();},'market-primary');
  return el('div','card-lobby-box',el('h3','','Partia z graczem '+game.opponent.name),el('p','',el('span','card-turn',turnText(game)),' ',el('span','card-clock')),el('p','',game.winner===null?'Zwinięcie okna nie przerywa partii, a czas tury płynie dalej.':'Partia zakończona.'),back);
 }
 const turnText=game=>game.winner!==null?{me:'Wygrana!',opponent:'Przegrana',draw:'Remis'}[game.winner]:game.mulligan?'Wymiana kart':game.choice?.kind==='block'?game.choice.title:game.choice?'Twój wybór':game.waiting?'Przeciwnik wybiera':game.myTurn?'Twoja tura':'Tura przeciwnika';
 function lobby(){
  const deck=el('select');deck.name='deck';
  for(const d of decks)deck.add(new Option(d.name,d.id));
  const kept=play.querySelector('select[name=deck]')?.value;if(kept&&decks.some(d=>d.id===kept))deck.value=kept;
  const name=el('input');name.name='opponent';name.maxLength=32;name.placeholder='Nazwa postaci';name.value=play.querySelector('input[name=opponent]')?.value??'';
  const none=!decks.length;
  const search=data.queued?button('Przestań szukać',()=>void send({action:'leaveQueue'})):button('Szukaj przeciwnika rankingowego',()=>void send({action:'queue',deckId:deck.value}),'market-primary');
  search.disabled=none&&!data.queued;
  const queue=el('div','card-lobby-box',el('h3','','Gra rankingowa'),el('p','',data.queued?'Szukamy przeciwnika…':'Losowy przeciwnik. '+pointsRule),search);
  const form=el('form','card-lobby-box',el('h3','','Gra towarzyska'),el('label','','Zaproś gracza ',name));
  if(data.sent)form.append(el('p','','Czekamy na odpowiedź gracza '+data.sent+'…'),button('Cofnij zaproszenie',()=>void send({action:'cancelInvite'})));
  else{const submit=el('button','','Wyślij zaproszenie');submit.disabled=none;form.append(submit);}
  form.onsubmit=event=>{event.preventDefault();if(!none&&name.value.trim())void send({action:'invite',name:name.value.trim(),deckId:deck.value});};
  const invites=data.invites.map(invite=>{
   const accept=button('Graj',()=>void send({action:'accept',inviteId:invite.id,deckId:deck.value}),'market-primary');accept.disabled=none;
   return el('p','card-invite',el('strong','',invite.name),' zaprasza Cię do gry. ',accept,button('Odrzuć',()=>void send({action:'decline',inviteId:invite.id})));
  });
  return [none?el('p','','Najpierw zbuduj gotową talię (od 40 do 50 kart) w zakładce „Talie”.'):el('label','card-lobby-deck','Grasz talią ',deck),...invites,el('div','card-lobby',queue,form)];
 }

 // ---------- Stół ----------
 function preview(game){
  const card=game.cards[inspected];
  if(!card)return [el('p','','Wskaż kartę, aby ją przeczytać.')];
  return [cardTile(card),el('p','',[card.race,card.character].filter(Boolean).join(' · ')),abilityList(card)];
 }
 function inspect(game,cardId){inspected=cardId;play.querySelector('.card-inspect')?.replaceChildren(...preview(game));}
 // Karta na stole: podgląd po najechaniu, klik zależnie od kontekstu.
 function piece(game,node,cardId,onClick,marks='',u){
  const wrap=el(onClick||cardId?'button':'div','card-piece '+marks,node);
  if(u!==undefined)wrap.dataset.u=u;
  if(wrap instanceof HTMLButtonElement){wrap.type='button';wrap.onclick=onClick??(()=>inspect(game,cardId));}
  if(cardId){wrap.onpointerenter=wrap.onfocus=()=>inspect(game,cardId);wrap.setAttribute('aria-label',game.cards[cardId].name);}
  return wrap;
 }
 // Wyciągnięta karta z ręki stoi w całości przy dolnej krawędzi, nad swoim paskiem, ale nie poza ekranem.
 addEventListener('resize',()=>{lift();paint();});
 battle.onscroll=()=>paint();
 function lift(){
  const row=play.querySelector('.card-hand');if(!row)return;
  row.classList.toggle('is-open',opened);
  for(const node of row.children){
   const on=Number(node.dataset.u)===raised,tile=node.children[0];
   node.classList.toggle('is-raised',on);tile.style.left='';
   // Sąsiednia karta zasłania prawy bok, więc nazwa łamie się w widocznej części.
   const name=tile.querySelector('.dbo-card-name');
   if(name)name.style.cssText='--cut:'+Math.round(tile.offsetWidth-node.getBoundingClientRect().width+1)+'px';
   if(!on)continue;
   const rect=node.getBoundingClientRect(),width=tile.offsetWidth;
   tile.style.left=Math.max(4,Math.min(globalThis.innerWidth-width-4,rect.x+rect.width/2-width/2))+'px';
  }
 }
 function raise(u){if(u===raised&&u!==null)return;raised=u;lift();}
 // Karta, której pasek leży pod palcem albo myszą.
 function raiseAt(game,x){
  for(const node of play.querySelector('.card-hand')?.children??[]){
   const rect=node.getBoundingClientRect();
   if(x<rect.x||x>=rect.x+rect.width)continue;
   const u=Number(node.dataset.u),entry=game.me.hand.find(e=>e.u===u);
   if(entry&&u!==raised){raise(u);inspect(game,entry.card);}
   return;
  }
 }
 const usable=(game,u)=>game.moves.charge.includes(u)||game.moves.play.some(m=>m.u===u);
 // Przeciąganie myszą i palcem: karta z ręki na pole albo do many, strzałka od wojownika na cel.
 // Zwykłe kliknięcie działa obok, bo ruch poniżej 8 px nie zaczyna przeciągania.
 function draggable(node,kind,u,game){
  if(kind!=='hand'||usable(game,u))node.classList.add('is-draggable');
  node.onpointerdown=down=>{
   if(down.button!==0||busy||dragging)return;
   const touch=kind==='hand'&&down.pointerType==='touch';
   if(touch){opened=true;raise(u);lift();}
   let ghost=null,held=u,source=node,origin=node.getBoundingClientRect();
   // Drugi palec nie może ruszyć ani dokończyć cudzego przeciągania.
   const shift=event=>{
    if(event.pointerId!==down.pointerId)return;
    if(!ghost){
     if(dragging)return;
     // Palec w bok powiększa kolejne karty, dopiero ruch w górę wyciąga kartę.
     if(touch&&down.clientY-event.clientY<40){raiseAt(game,event.clientX);return;}
     if(!touch&&Math.hypot(event.clientX-down.clientX,event.clientY-down.clientY)<8)return;
     if(touch&&raised!==null){held=raised;source=[...play.querySelector('.card-hand').children].find(n=>Number(n.dataset.u)===held)??node;}
     if(kind==='hand'){
      if(!usable(game,held))return;
      opened=false;raise(null);lift();
      const tile=source.children?.[0]??source;origin=tile.getBoundingClientRect();
     }
     dragging=true;fx.skip();pointer=null;
     if(kind==='hand'){ghost=el('div','card-piece card-ghost is-dragged',(source.children?.[0]??source).cloneNode(true));ghost.style.width=origin.width+'px';}
     else{ghost=document.createElementNS('http://www.w3.org/2000/svg','svg');ghost.setAttribute('class','card-arrow');ghost.innerHTML=arrowHead+'<line marker-end="url(#cardArrowHead)"/>';}
     battle.append(ghost);
     markDrops(kind,held,game);
    }
    if(kind==='hand')Object.assign(ghost.style,{left:event.clientX-origin.width/2+'px',top:event.clientY-origin.height*.7+'px'});
    else{const line=ghost.querySelector('line');for(const [key,value] of Object.entries({x1:origin.x+origin.width/2,y1:origin.y+origin.height/2,x2:event.clientX,y2:event.clientY}))line.setAttribute(key,String(value));}
   };
   const end=event=>{
    if(event.pointerId!==down.pointerId)return;
    removeEventListener('pointermove',shift);removeEventListener('pointerup',end);removeEventListener('pointercancel',end);
    if(!ghost)return;
    dragging=false;ghost.remove();
    // Przeglądarka przejęła gest (przewijanie ręki): bez przebudowy, bo urwałaby je.
    if(event.type==='pointercancel'){for(const node of play.querySelectorAll('.is-drop'))node.classList.remove('is-drop');draw();return;}
    // Puszczenie nad tą samą kartą nie może jeszcze zaliczyć się jako kliknięcie.
    const swallow=click=>{click.stopPropagation();click.preventDefault();};
    addEventListener('click',swallow,{capture:true,once:true});setTimeout(()=>removeEventListener('click',swallow,true));
    const hit=document.elementFromPoint(event.clientX,event.clientY);
    if(kind==='attack')dropAim(held,game,hit);
    else{const action=dropAction(held,game,hit);if(action)move(action);}
    draw(true);
   };
   addEventListener('pointermove',shift);addEventListener('pointerup',end);addEventListener('pointercancel',end);
  };
 }
 function dropAction(u,game,hit){
  // Przez czas przeciągania mógł przyjść nowy stan; ruch i tak sprawdza serwer.
  // Stos zaznaczonej many wystaje nad swój rząd: upuszczenie na niego nic nie robi, bo pójścia do many nie da się cofnąć.
  // Guzik akcji leży na własnym polu, a upuszczenie na niego nie jest zagraniem.
  if(hit?.closest('.card-stack')||hit?.closest('.card-action'))return null;
  const zone=hit?.closest('[data-zone]')?.dataset.zone,onto=Number(hit?.closest('[data-u]')?.dataset.u);
  if(zone==='me:mana')return game.moves.charge.includes(u)?{type:'charge',card:u}:null;
  const option=game.moves.play.find(m=>m.u===u);
  if(zone!=='me:field'||!option)return null;
  if(!option.targets)return playMove(u);
  if(option.targets.includes(onto))return playMove(u,onto);
  selected={kind:'evolve',u};return null;
 }
 // W trakcie przeciągania podświetlone są miejsca, na które można upuścić.
 function markDrops(kind,u,game){
  const mark=selector=>{for(const node of play.querySelectorAll(selector))node.classList.add('is-drop');};
  if(kind==='attack'){
   for(const target of game.moves.attack.find(m=>m.u===u)?.targets??[])mark(target==='player'?'[data-zone="opp:shields"]':'[data-u="'+target+'"]');
   return;
  }
  if(game.moves.charge.includes(u))mark('[data-zone="me:mana"]');
  if(game.moves.play.some(m=>m.u===u))mark('[data-zone="me:field"]');
 }
 const pickTarget=(game,target)=>{if(selected.kind==='attack')aim(game,target);else move(playMove(selected.u,target));};
 function targetsOfSelection(game){
  if(!selected||selected.kind==='hand')return [];
  return (selected.kind==='attack'?game.moves.attack:game.moves.play).find(m=>m.u===selected.u)?.targets??[];
 }
 function select(kind,u){
  const game=data.game;
  selected=selected&&selected.u===u&&selected.kind===kind?null:{kind,u,...kind==='attack'&&{shields:[]}};
  pointer=null;
  // Gracza bez tarcz nie ma czym wskazać, więc jest celem od razu.
  if(selected?.kind==='attack'&&!game.opponent.shields.length&&game.moves.attack.find(m=>m.u===u)?.targets.includes('player'))selected.target='player';
  tellAim();draw(true);
 }
 function field(game,side,own){
  const targets=targetsOfSelection(game),{choice}=game,blockers=own&&choice?.kind==='block'?choice.items.map(i=>i.id):[];
  const zone=el('div','card-zone card-field',...side.field.map(entry=>{
   const {u}=entry,target=targets.includes(u),attacker=own&&game.moves.attack.some(m=>m.u===u),blocker=blockers.includes(u);
   const onClick=blocker?()=>toggle(choice,u):target?()=>pickTarget(game,u):attacker?()=>select('attack',u):null;
   // Bieżąca siła stoi w polu siły na karcie, obok kółka many, a nie na nim.
   const face=cardTile(game.cards[entry.card]);face.querySelector('.dbo-card-power').textContent=String(entry.power);
   const tile=el('div','card-unit',face);
   if(entry.under)tile.append(el('span','card-evolved','⬆'));
   if(entry.asleep)tile.append(el('span','card-zzz','zzz'));
   const node=piece(game,tile,entry.card,onClick,(entry.tapped?'is-tapped ':'')+(target?'is-target ':'')+(attacker||blocker?'is-ready ':'')+(selected?.u===u||picked.has(u)?'is-selected':''),u);
   if(attacker)draggable(node,'attack',u,game);
   node.title=[game.cards[entry.card].name,...entry.keywords.map(k=>keywordNames[k]).filter(Boolean),entry.tapped?'skręcony':'',entry.asleep?'jeszcze nie atakuje':''].filter(Boolean).join(' · ');
   return node;
  }));
  zone.dataset.zone=(own?'me':'opp')+':field';
  return zone;
 }
 function showGraves(own){ownGraveFirst=own;read='';filled='';fillGraves();graves.showModal();}
 function fillGraves(){
  const game=data?.game;if(!game)return;
  // Przebudowa tylko po zmianie cmentarzy, żeby nie gubić fokusu ani przewinięcia.
  const key=JSON.stringify([game.id,game.me.grave,game.opponent.grave]);if(key===filled)return;filled=key;
  const detail=el('aside','card-grave-detail');
  const show=cardId=>{read=cardId;const card=game.cards[cardId];detail.replaceChildren(...card?[cardTile(card),abilityList(card)]:[el('p','','Kliknij kartę, aby ją przeczytać.')]);};
  show(read);
  // Ostatnio zniszczona karta jest pierwsza.
  const pile=(side,title)=>el('section','',el('h4','',title+' ('+side.grave.length+')'),el('div','card-zone',...[...side.grave].reverse().map(entry=>{
   const node=button('',()=>show(entry.card),'card-piece');node.append(cardTile(game.cards[entry.card]));node.setAttribute('aria-label',game.cards[entry.card].name);
   return node;
  })));
  const piles=[pile(game.me,'Twój cmentarz'),pile(game.opponent,'Cmentarz: '+game.opponent.name)];
  graves.replaceChildren(el('div','card-table-head',el('h3','','Cmentarze'),button('Zamknij',()=>graves.close())),el('div','card-grave-body',el('div','',...ownGraveFirst?piles:piles.reverse()),detail));
 }
 function shieldRow(game,side,own){
  const face=!own&&targetsOfSelection(game).includes('player');
  const shields=side.shields.map(entry=>piece(game,entry.card?cardTile(game.cards[entry.card]):el('div','card-back','Tarcza'),entry.card??null,face?()=>aim(game,entry.u):null,'card-shield '+(face?'is-target':''),entry.u));
  const top=side.grave.at(-1),grave=button('',()=>showGraves(own),'card-pile card-grave');
  if(top)grave.append(cardTile(game.cards[top.card]));
  grave.append(el('span','card-pile-name','Cmentarz'),el('strong','',String(side.grave.length)));grave.disabled=!side.grave.length;
  grave.setAttribute('aria-label','Cmentarz: '+side.name+', kart: '+side.grave.length+(top?', na wierzchu '+game.cards[top.card].name:''));
  const deck=el('div','card-pile card-back',el('span','','Talia'),el('strong','',String(side.deck)));
  const who=own?'me':'opp';grave.dataset.zone=who+':grave';deck.dataset.zone=who+':deck';
  const piles=el('div','card-piles',...own?[deck,grave]:[grave,deck]);
  // Gracza bez tarcz wskazuje się w pustym miejscu po tarczach, także po wskazaniu wojownika.
  if(face&&!shields.length)shields.push(button('Gracz',()=>aim(game,'player'),'card-face is-target'));
  const row=el('div','card-shields',...shields);
  row.dataset.zone=who+':shields';
  return el('div','card-zone card-shield-row',...own?[row,piles]:[piles,row]);
 }
 // [57i] Mana leży do góry nogami; zaznaczone karty zbierają się w stos, każda niżej, żeby było widać „1” poprzedniej.
 function manaRow(game,side,own){
  const paying=own&&game.winner===null&&game.myTurn&&!game.waiting&&!game.choice&&!game.mulligan;
  const card=entry=>{
   const {u}=entry,on=own&&chosen.includes(u);
   const toggle=paying&&!entry.tapped?()=>{inspected=entry.card;chosen=on?chosen.filter(id=>id!==u):[...chosen,u];draw(true);}:null;
   const node=piece(game,cardTile(game.cards[entry.card]),entry.card,toggle,(entry.tapped?'is-tapped ':'')+(on?'is-selected':''),u);
   if(toggle)node.setAttribute('aria-pressed',String(on));
   return node;
  };
  const picks=own?chosen.map(u=>side.mana.find(m=>m.u===u)).filter(Boolean):[];
  // Stosy po 5 kart, żeby przy dużej manie nie zasłoniły pola bitwy.
  const stacks=Array.from({length:Math.ceil(picks.length/5)},(_,i)=>el('div','card-stack',...picks.slice(i*5,i*5+5).map(card)));
  const cards=el('div','card-mana-cards',...stacks,...side.mana.filter(m=>!picks.includes(m)).map(card));
  const zone=el('div','card-zone card-mana',el('span','card-zone-name','Mana '+side.mana.filter(m=>!m.tapped).length+'/'+side.mana.length),cards);
  zone.dataset.zone=(own?'me':'opp')+':mana';
  // Jak naprzeciwko przy stole: moja mana do góry nogami, przeciwnika dla mnie prosto.
  zone.dataset.turn=own?'180':'0';
  return zone;
 }
 // Kafelek z ręki z aktualnym kosztem (po zniżkach).
 function handCard(game,entry){
  const node=cardTile(game.cards[entry.card]);node.querySelector('.dbo-card-cost').textContent=String(entry.cost);
  return node;
 }
 function hand(game){
  // Czekający Shield Trigger (i te w kolejce za nim) trafia do ręki dopiero po decyzji.
  const waiting=game.triggers??[],held=game.me.hand.filter(e=>!waiting.includes(e.u));
  const zone=el('div','card-zone card-hand'+(opened?' is-open':''),...held.map(entry=>{
   const {u}=entry,playable=usable(game,u),ready=game.moves.charge.includes(u)||game.moves.play.some(m=>m.u===u&&m.pay);
   const node=piece(game,handCard(game,entry),entry.card,playable?()=>{inspected=entry.card;select('hand',u);}:null,(ready?'is-ready ':'')+(selected?.u===u?'is-selected ':'')+(raised===u?'is-raised':''),u);
   node.onfocus=()=>{inspect(game,entry.card);raise(u);};
   draggable(node,'hand',u,game);
   return node;
  }));
  // Mysz nad paskiem ręki chowa kartę, żeby nie zasłaniała pola; to samo fokus, który wychodzi z ręki.
  zone.onpointermove=event=>{
   if(event.pointerType!=='mouse'||dragging)return;
   if(event.clientY<zone.getBoundingClientRect().y)raise(null);else raiseAt(game,event.clientX);
  };
  zone.onfocusout=event=>{if(event.relatedTarget&&!event.relatedTarget.closest?.('.card-hand')){opened=false;raise(null);}};
  zone.onpointerleave=event=>{if(event.pointerType==='mouse'&&!dragging)raise(null);};
  zone.onwheel=event=>{
   event.preventDefault();
   const list=held.map(e=>e.u),at=list.indexOf(raised),next=at<0?0:Math.max(0,Math.min(list.length-1,at+Math.sign(event.deltaY||event.deltaX)));
   if(list.length){raise(list[next]);inspect(game,held[next].card);}
  };
  zone.dataset.zone='me:hand';
  return zone;
 }
 function opponentHand(game){
  const zone=el('div','card-zone card-opponent-hand',...Array.from({length:game.opponent.hand},()=>el('div','card-piece card-shield',el('div','card-back'))));
  zone.dataset.zone='opp:hand';zone.setAttribute('aria-label','Ręka przeciwnika: '+game.opponent.hand);
  return zone;
 }
 // [57f] Wymiana kart startowych: do pięciu kart, raz; po czasie ręka zostaje.
 function mulliganPanel(game){
  const {done,opponentDone}=game.mulligan;
  if(done)return el('div','card-choice',el('h3','','Czekamy na przeciwnika…'));
  const items=game.me.hand.map(entry=>{
   const node=piece(game,handCard(game,entry),entry.card,()=>{picked.has(entry.u)?picked.delete(entry.u):picked.add(entry.u);draw(true);},picked.has(entry.u)?'is-selected':'',entry.u);
   node.setAttribute('aria-pressed',String(picked.has(entry.u)));
   return node;
  });
  const zone=el('div','card-zone',...items);zone.dataset.zone='me:hand';
  return el('div','card-choice',el('h3','','Wymiana kart startowych'),el('p','','Zaznacz karty, które chcesz wymienić na nowe.'+(opponentDone?' Przeciwnik już wybrał.':'')),zone);
 }
 function handActions(game){
  if(!selected)return [];
  if(selected.kind==='attack'){
   const breaks=game.moves.attack.find(m=>m.u===selected.u)?.breaks??1;
   return [el('span','',breaks>1&&game.opponent.shields.length&&targetsOfSelection(game).includes('player')?'Wskaż cel ataku. Strzałki na tarcze: '+selected.shields.length+'/'+breaks+'.':'Wskaż cel ataku.')];
  }
  const {u}=selected,actions=[];
  if(game.moves.charge.includes(u))actions.push(button('Połóż do many',()=>move({type:'charge',card:u})));
  if(selected.kind==='evolve')actions.push(el('span','','Wskaż wojownika do ewolucji.'));
  return actions;
 }
 // Zaznaczenie w wyborze: przy jednym miejscu nowe zastępuje stare.
 function toggle(choice,id){
  if(picked.has(id))picked.delete(id);
  else{if(choice.max===1)picked.clear();picked.add(id);}
  draw(true);
 }
 function choicePanel(game){
  const {choice}=game;
  if(!choice)return null;
  // Blokera wskazuje się na polu, a pytanie stoi w przyklejonym nagłówku.
  if(choice.kind==='block')return null;
  if(choice.kind==='use'){
   const [item]=choice.items;
   return el('div','card-trigger',el('h3','','Shield Trigger'),piece(game,cardTile(game.cards[item.card]),item.card,()=>toggle(choice,item.id),picked.has(item.id)?'is-selected':'',item.id),el('p','','Kliknij kartę, aby ją użyć.'));
  }
  const items=choice.items.map((item,index)=>{
   const node=item.card?cardTile(game.cards[item.card]):el('div','card-back',item.label??'Tarcza '+(index+1));
   const wrap=piece(game,node,item.card??null,()=>toggle(choice,item.id),picked.has(item.id)?'is-selected':'');
   if(item.mine!==undefined)wrap.append(el('span','card-owner',item.mine?'Twój':'Przeciwnika'));
   return wrap;
  });
  const limits=choice.min===choice.max?String(choice.min):choice.min+'–'+choice.max;
  return el('div','card-choice',el('h3','',choice.title+' ('+limits+')'),el('div','card-zone',...items));
 }
 // [57h] Okrągły guzik po prawej: jedno miejsce na zatwierdzenie tego, co gracz teraz robi.
 // Która z grafik guzika [57k] należy do napisu; wciśnięty ma osobną w CSS.
 const buttonArt={'Atakuj':'atak','Blokuj':'blok','Nie blokuj':'blok','Użyj':'uzycie','Nie używaj':'uzycie'};
 // Długie słowa łamią się w tych miejscach (miękki łącznik), żeby na guziku 72 px napis nie schodził poniżej 10 px.
 const hyphened={'Tura przeciwnika':'Tura przeciw\u00adnika','Poczekalnia':'Pocze\u00adkalnia','Zatwierdź':'Za\u00adtwierdź'};
 function actionButton(game){
  const make=(label,onClick,state='')=>{
   // Drugie kliknięcie podwójnego nie może wykonać akcji, która dopiero się pod nim pojawiła.
   const key=game.id+' '+game.version+' '+label+!!onClick;
   if(key!==armed.key)armed={key,at:Date.now()};
   const shown=hyphened[label]??label,node=button(shown,()=>{if(Date.now()-armed.at>=500)onClick?.();},'card-action '+state);node.disabled=!onClick;
   // Nieaktywny guzik jest zawsze przygaszony, także „Atakuj” bez celu czy obowiązkowy wybór przed wskazaniem.
   node.dataset.art=!onClick||state==='is-idle'?'przygaszony':buttonArt[label]??'gotowy';
   // Czcionkę na okrągłej grafice dobiera CSS do najdłuższego słowa.
   node.style.cssText='--len:'+Math.max(6,...shown.split(/ |(?<=\u00ad)/).map(word=>word.length));
   return node;
  };
  if(game.winner!==null)return make('Poczekalnia',()=>void send({action:'close',gameId:game.id}));
  if(game.mulligan){
   if(game.mulligan.done)return make('Czekaj',null);
   return make(picked.size?'Wymień ('+picked.size+')':'Zostaw rękę',()=>move({type:'mulligan',cards:[...picked]}));
  }
  const {choice}=game;
  if(choice){
   const words={block:['Blokuj','Nie blokuj'],use:['Użyj','Nie używaj']}[choice.kind]??['Zatwierdź','Pomiń'];
   const node=make(words[!picked.size&&!choice.min?1:0],picked.size<choice.min||picked.size>choice.max?null:()=>move({type:'pick',ids:[...picked],question:choice.question}));
   // Odliczanie na guziku; po czasie serwer sam pomija.
   node.append(el('span','card-clock'));
   return node;
  }
  if(!game.myTurn)return make('Tura przeciwnika',null);
  if(game.waiting)return make('Czekaj',null);
  if(selected?.kind==='attack'){
   const {u,target,shields}=selected;
   return make('Atakuj',target===undefined?null:()=>move({type:'attack',attacker:u,target,...shields.length&&{shields}}));
  }
  const option=selected?.kind==='hand'?game.moves.play.find(m=>m.u===selected.u):null;
  if(option)return make(option.targets?'Ewoluuj':'Zagraj',()=>{if(option.targets){selected={kind:'evolve',u:option.u};draw(true);}else move(playMove(option.u));});
  // Przygaszony, gdy został jakiś ruch; świeci, gdy nie ma żadnego.
  const {charge,play:cards,attack,end}=game.moves,busyTurn=charge.length||cards.some(m=>m.pay)||attack.length;
  // Ewolucja czeka na cel: guzik nie może wyglądać na jej potwierdzenie.
  const aiming=selected?.kind==='evolve';
  return make('Koniec tury',end&&!aiming?()=>move({type:'end'}):null,busyTurn?'is-idle':'is-done');
 }
 function table(game){
  const over=game.winner!==null;
  const head=el('div','card-table-head',
   el('strong','',game.opponent.name+' · ręka: '+game.opponent.hand),
   el('span','card-turn',turnText(game)),
   el('span','card-clock'),el('span','',game.ranked?'Rankingowa':'Towarzyska'),button('Zwiń ✕',minimize));
  const controls=el('div','card-controls',...handActions(game));
  if(!over)controls.append(button('Poddaj się',()=>{if(confirmClick('Poddać partię?'))move({type:'surrender'});}));
  const log=el('ol','card-log',...game.log.slice(-8).map(entry=>el('li','',entry.text)));
  // Guzik siedzi w moim polu: na telefonie stoi dokładnie na linii między polami i nie zasłania cmentarza.
  const mine=field(game,game.me,true);mine.append(actionButton(game));
  const board=el('div','card-board',opponentHand(game),manaRow(game,game.opponent,false),shieldRow(game,game.opponent,false),field(game,game.opponent,false),
   mine,shieldRow(game,game.me,true),manaRow(game,game.me,true));
  const prompt=!over&&game.mulligan?mulliganPanel(game):choicePanel(game);
  return [head,prompt,el('div','card-table',board,el('div','card-side',el('aside','card-inspect',...preview(game)),log)),el('div','card-foot',controls),over||game.mulligan?null:hand(game)].filter(Boolean);
 }
 function clock(){
  if(data?.game)for(const node of play.querySelectorAll('.card-clock'))node.textContent=data.game.winner===null?Math.max(0,Math.ceil((until-Date.now())/1000))+' s':'';
  if(search.open)searchTime.textContent='Czas szukania: '+Math.max(0,Math.floor((Date.now()-searchSince)/1000))+' s';
 }
 setInterval(clock,500);

 async function showRanking(){
  const id=characterId();if(!id)return;
  ranking.replaceChildren(el('p','','Ładowanie…'));
  try{
   const result=await api.cardRanking(id);
   if(characterId()!==id)return;
   if(!result.enabled){ranking.replaceChildren(el('p','',errors.cards_disabled));return;}
   ranking.replaceChildren(el('p','',pointsRule),...[['week','Ranking tygodnia'],['month','Ranking miesiąca']].map(([kind,title])=>{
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
   toast.hidden=true;drawn='';minimized='';fresh={events:[],prev:null};panel.replaceChildren(el('p','','Ładowanie…'));
   await loadDecks();draw(true);syncSearch();schedule(0);
  },
 };
}
