// Społeczność → Karty DBOIdle [57a]: album, Pył, Holo i wystawianie nadmiaru na targ.
import {abilityList,cardTile,colorNames,onCardArt,rarityNames} from '/card-view.mjs';
import {confirmClick} from '/confirm-click.mjs';

const errors={cards_disabled:'Karty są teraz wyłączone.',card_unavailable:'Nie masz tej karty w takiej liczbie (ostatnia sztuka zostaje w albumie).','Insufficient funds':'Masz za mało Pyłu kart.',starter_claimed:'Ta postać odebrała już talię startową.',starter_unavailable:'Talia startowa nie jest jeszcze gotowa.',deck_invalid:'Talia ma za dużo kart albo kopii, których nie masz w albumie.',deck_limit:'Masz już tyle talii, ile można.',market_commission_conflict:'Zmieniła się prowizja. Spróbuj ponownie.',market_listing_limit:'Za duża liczba lub cena.'};
const number=v=>BigInt(v).toLocaleString('pl-PL');
const colorOrder=Object.keys(colorNames),rarityOrder=Object.keys(rarityNames);
const catalogOrder=(a,b)=>colorOrder.indexOf(a.color)-colorOrder.indexOf(b.color)||a.cost-b.cost||a.name.localeCompare(b.name,'pl');
const deckTotal=cards=>Object.values(cards).reduce((sum,n)=>sum+n,0);
const snapshot=(name,cards)=>JSON.stringify([name,Object.entries(cards).sort()]);

export function initCards({root,menuButton,api,characterId,visible,onTab}){
 const $=sel=>root.querySelector(sel);
 const grid=$('#cardsGrid'),status=$('#cardsStatus'),dialog=$('#cardDialog'),filters=$('#cardsFilters');
 let data=null,selected=null,tab='album',draft=null,page=0,commissionBps=null,busy=false,probed='',request=0;
 const narrow=matchMedia('(max-width:720px)');
 const pending=new Map();
 for(const [value,label] of Object.entries(colorNames))filters.color.add(new Option(label,value));
 for(const [value,label] of Object.entries(rarityNames))filters.rarity.add(new Option(label,value));
 filters.oninput=()=>{page=0;render();};filters.onsubmit=event=>event.preventDefault();
 narrow.addEventListener('change',()=>{page=0;if(data)render();});
 $('#cardsPrev').onclick=()=>{page--;render();};
 $('#cardsNext').onclick=()=>{page++;render();};

 // Menu „Karty DBOIdle” istnieje tylko, gdy właściciel włączył system.
 async function probe(){
  const id=characterId();
  if(!id||id===probed)return;
  probed=id;menuButton.hidden=true;data=null;draft=null;tab='album';
  try{const result=await api.cards(id);if(characterId()===id){menuButton.hidden=!result.enabled;data=result;}}
  catch{probed='';}
 }
 async function show(){
  const id=characterId(),mine=++request;if(!id)return;
  status.textContent='Ładowanie…';
  if(tab==='play'||tab==='ranking')onTab(tab);
  try{
   const result=await api.cards(id);
   if(mine!==request||characterId()!==id||!visible())return;
   data=result;menuButton.hidden=!result.enabled;status.textContent=result.enabled?'':errors.cards_disabled;render();
  }catch(e){status.textContent='Błąd: '+e.message;}
 }
 const button=(label,onClick,className='')=>{const node=document.createElement('button');node.type='button';node.textContent=label;node.className=className;node.onclick=onClick;return node;};
 const el=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const find=id=>data.cards.find(c=>c.id===id);
 const form=$('#deckEditor');
 const edit=(id,name,cards)=>{draft={id,cards:{...cards},saved:snapshot(name,cards)};form.elements.name.value=name;page=0;status.textContent='';render();};
 // Kafelek talii pokazuje kartę o najwyższej rzadkości (przy remisie z większą siłą).
 function deckTile(deck){
  const best=Object.keys(deck.cards).map(find).filter(Boolean).sort((a,b)=>rarityOrder.indexOf(b.rarity)-rarityOrder.indexOf(a.rarity)||(b.power??0)-(a.power??0))[0];
  const item=el('li','deck-tile'),open=button('',()=>edit(deck.id,deck.name,deck.cards),'deck-open');
  const state=deckTotal(deck.cards)+' kart'+(deck.legal?'':' · niegotowa');
  open.setAttribute('aria-label','Edytuj talię '+deck.name+', '+state);
  open.append(best?cardTile(best,{holo:best.holo>0}):el('span','card-back','Pusta'),
   el('strong','',deck.name),el('span',deck.legal?'is-ready':'is-broken',state));
  const remove=button('Usuń',()=>{if(confirmClick('Usunąć talię „'+deck.name+'”? Karty zostają w albumie.'))void deckAction({action:'deleteDeck',deckId:deck.id},'Talia usunięta.');},'deck-remove');
  item.append(open,remove);
  return item;
 }
 function renderDecks(){
  const enabled=!!data?.enabled,editing=tab==='decks'&&!!draft;
  for(const node of root.querySelectorAll('[data-cards-tab]'))node.setAttribute('aria-pressed',String(node.dataset.cardsTab===tab));
  $('#cardsDecks').hidden=tab!=='decks'||editing;
  form.hidden=!editing;
  $('#cardsPlay').hidden=tab!=='play';$('#cardsRanking').hidden=tab!=='ranking';
  $('#cardsWork').hidden=!enabled||!(tab==='album'||editing);
  $('#cardsWork').classList.toggle('is-editing',editing);
  $('#cardsDestroyAll').hidden=editing;
  for(const node of root.querySelectorAll('[data-album-only]'))node.hidden=editing;
  if(!enabled)return;
  const {starter,decks}=data;
  $('#cardsStarter').hidden=starter.claimed||!starter.color;
  $('#cardsStarterInfo').textContent=starter.available?'Darmowa talia startowa: '+data.deckMin+' kart, kolor '+(colorNames[starter.color]??'').toLocaleLowerCase('pl')+'. Raz na postać; tych kart nie można sprzedać ani zniszczyć.':errors.starter_unavailable;
  $('#cardsStarterClaim').disabled=busy||!starter.available;
  $('#deckTotal').textContent='Twoje talie: '+decks.length+'/'+data.deckLimit+' · do gry od '+data.deckMin+' do '+data.deckMax+' kart';
  const tiles=decks.map(deckTile);
  if(decks.length<data.deckLimit){
   const item=el('li','deck-tile'),add=button('+',()=>edit(crypto.randomUUID(),'Talia '+(decks.length+1),{}),'deck-new');
   add.setAttribute('aria-label','Nowa talia');add.disabled=busy;item.append(add);tiles.push(item);
  }
  $('#deckList').replaceChildren(...tiles);
  if(!editing)return;
  const total=deckTotal(draft.cards),missing=data.deckMin-total;
  $('#deckRange').textContent='('+data.deckMin+'–'+data.deckMax+')';
  $('#deckCount').textContent=total+'/'+data.deckMax+(missing>0?' · brakuje '+missing:'');
  $('#deckCount').classList.toggle('is-short',missing>0);
  $('#deckCards').replaceChildren(...Object.entries(draft.cards).sort(([a],[b])=>{const x=find(a),y=find(b);return x&&y?catalogOrder(x,y):0;}).map(([id,n])=>{
   const card=find(id),owned=card?card.normal+card.holo:0,item=el('li','');
   const strip=button('',()=>{if(n>1)draft.cards[id]=n-1;else delete draft.cards[id];render();},'deck-strip dbo-card-'+(card?.color??'black')+(n>owned?' is-broken':''));
   if(card)onCardArt(card,({src})=>strip.style.setProperty('--art','url("'+src+'")'));
   strip.append(el('span','',card?.name??'Karta usunięta z listy'),el('b','',(n>1?'x'+n:'')+(n>owned?' (masz '+owned+')':'')));
   item.append(strip);
   return item;
  }));
 }
 const inDraft=id=>Object.hasOwn(draft.cards,id)?draft.cards[id]:0;
 const canAdd=card=>{const n=inDraft(card.id);return n<Math.min(data.copyLimit,card.normal+card.holo)&&deckTotal(draft.cards)<data.deckMax;};
 async function deckAction(payload,done){
  if(busy)return;busy=true;render();
  const id=characterId();let message=done;
  try{await api.changeCards(id,payload);draft=null;}
  catch(e){message=errors[e.message]??'Błąd: '+e.message;}
  try{const result=await api.cards(id);if(characterId()===id)data=result;}catch(e){message='Błąd: '+e.message;}
  busy=false;status.textContent=message;render();
 }
 // Kopie ponad limit i Pył, który za nie przyjdzie (to samo liczy serwer).
 const excessCopies=()=>(data?.cards??[]).reduce((sum,card)=>{const extra=Math.max(0,card.normal+card.holo-data.copyLimit);return {count:sum.count+extra,holo:sum.holo+Math.max(0,extra-card.normal),dust:sum.dust+extra*data.dustValues[card.rarity]};},{count:0,holo:0,dust:0});
 function slot(card,editing){
  const count=card.normal+card.holo,node=el('figure',''),inDeck=editing?inDraft(card.id):0;
  const onClick=editing?()=>{if(!canAdd(card))return;draft.cards[card.id]=inDeck+1;render();}:()=>void open(card.id);
  const tile=cardTile(card,{holo:card.holo>0,locked:!count,onClick});
  if(editing&&!canAdd(card))tile.setAttribute('aria-disabled','true');
  node.append(tile,el('figcaption','',editing?'w talii '+inDeck+'/'+Math.min(data.copyLimit,count):count+'/'+data.copyLimit));
  return node;
 }
 function render(){
  renderDecks();
  const editing=tab==='decks'&&!!draft;
  const cards=data?.cards??[],owned=cards.filter(c=>c.normal+c.holo>0);
  $('#cardsDust').textContent=data?.enabled?number(data.dust):'—';
  $('#cardsProgress').textContent=data?.enabled?'Zebrane: '+owned.length+' / '+cards.length:'';
  $('#cardsDestroyAll').disabled=busy||!excessCopies().count;
  const costs=[...new Set(cards.map(c=>c.cost))].sort((a,b)=>a-b),cost=filters.cost.value;
  filters.cost.replaceChildren(new Option('Wszystkie',''),...costs.map(value=>new Option(String(value),String(value))));
  filters.cost.value=costs.includes(Number(cost))?cost:'';
  const query=filters.query.value.trim().toLocaleLowerCase('pl');
  const shown=cards.filter(c=>(!filters.color.value||c.color===filters.color.value)&&(!filters.rarity.value||c.rarity===filters.rarity.value)
   &&(!filters.cost.value||c.cost===Number(filters.cost.value))&&(!filters.kind.value||c.kind===filters.kind.value)
   &&(editing?c.normal+c.holo>0:!filters.owned.value||(filters.owned.value==='yes')===(c.normal+c.holo>0))&&(!query||c.name.toLocaleLowerCase('pl').includes(query))).sort(catalogOrder);
  // Album: rozkładówka 2 strony po 4×5 (telefon: jedna strona po 3 w rzędzie). Edytor: 2×5.
  const perPage=editing?(narrow.matches?9:10):(narrow.matches?12:20),sheets=editing||narrow.matches?1:2,size=perPage*sheets;
  const last=Math.max(1,Math.ceil(shown.length/size));page=Math.min(Math.max(page,0),last-1);
  $('#cardsPage').textContent='Strona '+(page+1)+'/'+last;
  $('#cardsPrev').disabled=page===0;$('#cardsNext').disabled=page===last-1;
  grid.classList.toggle('is-album',!editing);
  grid.replaceChildren(...Array.from({length:sheets},(_,sheet)=>{
   const node=el('div','cards-page');
   node.append(...shown.slice(page*size+sheet*perPage,page*size+(sheet+1)*perPage).map(card=>slot(card,editing)));
   return node;
  }));
 }
 async function open(cardId){
  selected=cardId;renderDialog();dialog.showModal();
  const id=characterId();
  try{commissionBps=(await api.market(id,1)).rules.commissionBps;}catch{commissionBps=null;}
  if(dialog.open&&selected===cardId)renderDialog();
 }
 function renderDialog(message=''){
  const card=data?.cards?.find(c=>c.id===selected);if(!card){dialog.close();return;}
  const total=card.normal+card.holo,holoCost=data.dustValues[card.rarity]*data.holoMultiplier;
  $('#cardDialogView').replaceChildren(cardTile(card,{holo:card.holo>0}),abilityList(card));
  $('#cardDialogInfo').textContent=[rarityNames[card.rarity],colorNames[card.color],card.character,card.race].filter(Boolean).join(' · ');
  const bound=card.boundNormal+card.boundHolo;
  $('#cardDialogCounts').textContent='Zwykłe: '+card.normal+' · Holo: '+card.holo+(bound?' · Przypisane (nie na targ): '+bound:'')+(card.starter?' · Z talii startowej (zostają w albumie): '+card.starter:'');
  const spare=total-Math.max(card.starter,1);
  const upgrade=$('#cardUpgrade');
  upgrade.hidden=!total;
  upgrade.textContent='Ulepsz do Holo ('+number(holoCost)+' Pyłu)';
  upgrade.disabled=busy||card.normal<1||BigInt(data.dust)<BigInt(holoCost);
  const excess=$('#cardExcess'),version=excess.version,quantity=excess.quantity;
  excess.hidden=spare<1;
  for(const option of version.options)option.disabled=!card[option.value==='holo'?'holo':'normal'];
  if(version.selectedOptions[0].disabled)version.value=card.normal?'normal':'holo';
  const max=Math.max(1,Math.min(spare,card[version.value]));
  quantity.max=String(max);if(Number(quantity.value)>max||!quantity.value)quantity.value=String(Math.min(max,1));
  $('#cardDestroy').textContent='Zniszcz (+'+number(data.dustValues[card.rarity]*Number(quantity.value))+' Pyłu)';
  $('#cardDestroy').disabled=busy;
  const free=Math.min(spare,total-bound-card.starter,version.value==='holo'?card.holo-card.boundHolo:card.normal-card.boundNormal);
  $('#cardList').disabled=busy||commissionBps===null||Number(quantity.value)>free;
  $('#cardFee').textContent=commissionBps===null?'':'Prowizja targu: '+(commissionBps/100).toLocaleString('pl-PL')+'%';
  $('#cardDialogStatus').textContent=message;
 }
 // Ten sam identyfikator operacji po błędzie sieci: serwer nie wykona jej dwa razy.
 async function act(send,payload,done){
  if(busy)return;busy=true;
  const id=characterId(),key=id+':'+JSON.stringify(payload);
  if(!pending.has(key))pending.set(key,crypto.randomUUID());
  renderDialog();let message=done;
  try{await send(id,{...payload,operationId:pending.get(key)});pending.delete(key);}
  catch(e){if(errors[e.message])pending.delete(key);message=errors[e.message]??'Błąd: '+e.message;}
  try{data=await api.cards(id);}catch(e){message='Błąd: '+e.message;}
  busy=false;render();if(dialog.open)renderDialog(message);else status.textContent=message;
 }
 const excess=()=>{const form=$('#cardExcess');return {holo:form.version.value==='holo',quantity:Number(form.quantity.value)};};
 $('#cardUpgrade').onclick=()=>void act(api.changeCards,{action:'holo',cardId:selected},'Karta jest teraz Holo.');
 $('#cardExcess').oninput=()=>renderDialog();
 $('#cardExcess').onsubmit=event=>event.preventDefault();
 $('#cardDestroy').onclick=()=>{
  if(!$('#cardExcess').quantity.reportValidity())return;
  const {holo,quantity}=excess();
  if(!confirmClick('Zniszczyć '+quantity+' szt.? Tego nie da się cofnąć.'))return;
  void act(api.changeCards,{action:'destroy',cardId:selected,holo,quantity},'Zniszczono.');
 };
 $('#cardList').onclick=()=>{
  const form=$('#cardExcess'),price=Number(form.price.value);
  if(!form.quantity.reportValidity()||!Number.isSafeInteger(price)||price<1){renderDialog('Podaj cenę w złocie.');return;}
  const {holo,quantity}=excess();
  if(!confirmClick('Wystawić '+quantity+' szt. za '+number(price)+' złota?'))return;
  void act(api.changeMarket,{action:'listCard',cardId:selected,holo,quantity,price,expectedCommissionBps:commissionBps},'Wystawiono na targ (Handel → Moje oferty).');
 };
 $('#cardsDestroyAll').onclick=()=>{
  const {count,holo,dust}=excessCopies();
  if(!confirmClick('Zniszczyć '+count+' nadmiarowych kopii (ponad '+data.copyLimit+' z karty) za '+number(dust)+' Pyłu kart? '+(holo?'Najpierw zwykłe, potem Holo: zniszczonych Holo będzie '+holo+'.':'Zniszczone będą tylko zwykłe, Holo zostają.')+' Tego nie da się cofnąć.'))return;
  void act(api.changeCards,{action:'destroyExcess'},'Zniszczono nadmiarowe kopie.');
 };
 $('#cardDialogClose').onclick=()=>dialog.close();
 for(const node of root.querySelectorAll('[data-cards-tab]'))node.onclick=()=>{tab=node.dataset.cardsTab;page=0;status.textContent='';render();onTab(tab);};
 $('#cardsStarterClaim').onclick=()=>void deckAction({action:'starter'},'Talia startowa trafiła do albumu i do Twoich talii.');
 // Przełączenie zakładki nie porzuca szkicu; robi to tylko „Anuluj”.
 $('#deckCancel').onclick=()=>{
  if(snapshot(form.elements.name.value,draft.cards)!==draft.saved&&!confirmClick('Porzucić niezapisane zmiany w talii?'))return;
  draft=null;page=0;status.textContent='';render();
 };
 form.onsubmit=event=>{event.preventDefault();void deckAction({action:'saveDeck',deckId:draft.id,name:form.elements.name.value,cards:draft.cards},'Talia zapisana.');};
 // Otwarcie stołu z powiadomienia o zaproszeniu albo trwającej partii.
 const openTab=name=>{tab=name;render();onTab(tab);};
 return {probe,show,openTab,enabled:()=>!menuButton.hidden};
}
