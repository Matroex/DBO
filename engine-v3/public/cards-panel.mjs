// Społeczność → Karty DBOIdle [57a]: album, Pył, Holo i wystawianie nadmiaru na targ.
import {cardTile,colorNames,rarityNames} from '/card-view.mjs';
import {confirmClick} from '/confirm-click.mjs';

const errors={cards_disabled:'Karty są teraz wyłączone.',card_unavailable:'Nie masz tej karty w takiej liczbie (ostatnia sztuka zostaje w albumie).','Insufficient funds':'Masz za mało Pyłu kart.',starter_claimed:'Ta postać odebrała już talię startową.',starter_unavailable:'Talia startowa nie jest jeszcze gotowa.',deck_invalid:'Talia ma za dużo kart albo kopii, których nie masz w albumie.',deck_limit:'Masz już tyle talii, ile można.',market_commission_conflict:'Zmieniła się prowizja. Spróbuj ponownie.',market_listing_limit:'Za duża liczba lub cena.'};
const number=v=>BigInt(v).toLocaleString('pl-PL');

export function initCards({root,menuButton,api,characterId,visible,onTab}){
 const $=sel=>root.querySelector(sel);
 const grid=$('#cardsGrid'),status=$('#cardsStatus'),dialog=$('#cardDialog'),filters=$('#cardsFilters');
 let data=null,selected=null,tab='album',draft=null,commissionBps=null,busy=false,probed='',request=0;
 const pending=new Map();
 for(const [value,label] of Object.entries(colorNames))filters.color.add(new Option(label,value));
 for(const [value,label] of Object.entries(rarityNames))filters.rarity.add(new Option(label,value));
 filters.oninput=()=>render();filters.onsubmit=event=>event.preventDefault();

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
 const deckTotal=cards=>Object.values(cards).reduce((sum,n)=>sum+n,0);
 const button=(label,onClick,className='')=>{const node=document.createElement('button');node.type='button';node.textContent=label;node.className=className;node.onclick=onClick;return node;};
 function renderDecks(){
  const enabled=!!data?.enabled,editing=tab==='decks'&&!!draft;
  for(const node of root.querySelectorAll('[data-cards-tab]'))node.setAttribute('aria-pressed',String(node.dataset.cardsTab===tab));
  $('#cardsDecks').hidden=tab!=='decks'||editing;
  $('#deckEditor').hidden=!editing;
  const table=tab==='play'||tab==='ranking';
  $('#cardsPlay').hidden=tab!=='play';$('#cardsRanking').hidden=tab!=='ranking';
  filters.hidden=grid.hidden=table||tab==='decks'&&!editing;
  filters.owned.parentElement.hidden=editing;
  if(!enabled)return;
  const {starter,decks}=data,names=new Map(data.cards.map(c=>[c.id,c.name]));
  $('#cardsStarter').hidden=starter.claimed||!starter.color;
  $('#cardsStarterInfo').textContent=starter.available?'Darmowa talia startowa: '+data.deckSize+' kart, kolor '+(colorNames[starter.color]??'').toLocaleLowerCase('pl')+'. Raz na postać; tych kart nie można sprzedać ani zniszczyć.':errors.starter_unavailable;
  $('#cardsStarterClaim').disabled=busy||!starter.available;
  $('#deckNew').disabled=busy||decks.length>=data.deckLimit;
  $('#deckList').replaceChildren(...decks.map(deck=>{
   const row=document.createElement('li'),name=document.createElement('strong'),state=document.createElement('span');
   name.textContent=deck.name;
   state.textContent=deckTotal(deck.cards)+' / '+data.deckSize+' · '+(deck.legal?'gotowa do gry':'niegotowa');
   state.className=deck.legal?'is-ready':'is-broken';
   row.append(name,state,button('Edytuj',()=>{draft={id:deck.id,cards:{...deck.cards}};$('#deckEditor').elements.name.value=deck.name;status.textContent='';render();}),
    button('Usuń',()=>{if(confirmClick('Usunąć talię „'+deck.name+'”? Karty zostają w albumie.'))void deckAction({action:'deleteDeck',deckId:deck.id},'Talia usunięta.');}));
   return row;
  }));
  if(!editing)return;
  $('#deckCount').textContent='Karty: '+deckTotal(draft.cards)+' / '+data.deckSize;
  $('#deckCards').replaceChildren(...Object.entries(draft.cards).map(([id,n])=>{
   const card=data.cards.find(c=>c.id===id),owned=card?card.normal+card.holo:0,row=document.createElement('li');
   row.append(button((names.get(id)??'Karta usunięta z listy')+' ×'+n+(n>owned?' (masz '+owned+')':''),()=>{if(n>1)draft.cards[id]=n-1;else delete draft.cards[id];render();},n>owned?'is-broken':''));
   return row;
  }));
 }
 const canAdd=card=>{const n=draft.cards[card.id]??0;return n<Math.min(data.copyLimit,card.normal+card.holo)&&deckTotal(draft.cards)<data.deckSize;};
 async function deckAction(payload,done){
  if(busy)return;busy=true;render();
  const id=characterId();let message=done;
  try{await api.changeCards(id,payload);draft=null;}
  catch(e){message=errors[e.message]??'Błąd: '+e.message;}
  try{const result=await api.cards(id);if(characterId()===id)data=result;}catch(e){message='Błąd: '+e.message;}
  busy=false;status.textContent=message;render();
 }
 function render(){
  renderDecks();
  const editing=tab==='decks'&&!!draft;
  const cards=data?.cards??[],owned=cards.filter(c=>c.normal+c.holo>0);
  $('#cardsDust').textContent=data?.enabled?number(data.dust):'—';
  $('#cardsProgress').textContent=data?.enabled?'Zebrane: '+owned.length+' / '+cards.length:'';
  const query=filters.query.value.trim().toLocaleLowerCase('pl');
  const shown=cards.filter(c=>(!filters.color.value||c.color===filters.color.value)&&(!filters.rarity.value||c.rarity===filters.rarity.value)
   &&(editing?c.normal+c.holo>0:!filters.owned.value||(filters.owned.value==='yes')===(c.normal+c.holo>0))&&(!query||c.name.toLocaleLowerCase('pl').includes(query)));
  grid.replaceChildren(...shown.map(card=>{
   const count=card.normal+card.holo,slot=document.createElement('figure'),caption=document.createElement('figcaption');
   caption.textContent=editing?'w talii '+(draft.cards[card.id]??0)+' / '+Math.min(data.copyLimit,count):count?'×'+card.normal+(card.holo?' · Holo ×'+card.holo:''):'brak';
   const onClick=editing?(canAdd(card)?()=>{draft.cards[card.id]=(draft.cards[card.id]??0)+1;render();}:undefined):count?()=>void open(card.id):undefined;
   slot.append(cardTile(card,{holo:card.holo>0,locked:!count,onClick}),caption);
   return slot;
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
  $('#cardDialogView').replaceChildren(cardTile(card,{holo:card.holo>0}));
  $('#cardDialogInfo').textContent=[rarityNames[card.rarity],colorNames[card.color],card.character,card.race].filter(Boolean).join(' · ');
  const bound=card.boundNormal+card.boundHolo;
  $('#cardDialogCounts').textContent='Zwykłe: '+card.normal+' · Holo: '+card.holo+(bound?' · Przypisane (nie na targ): '+bound:'')+(card.starter?' · Z talii startowej (zostają w albumie): '+card.starter:'');
  const spare=total-Math.max(card.starter,1);
  const upgrade=$('#cardUpgrade');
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
  busy=false;render();if(dialog.open)renderDialog(message);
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
 $('#cardDialogClose').onclick=()=>dialog.close();
 for(const node of root.querySelectorAll('[data-cards-tab]'))node.onclick=()=>{tab=node.dataset.cardsTab;draft=null;status.textContent='';render();onTab(tab);};
 $('#cardsStarterClaim').onclick=()=>void deckAction({action:'starter'},'Talia startowa trafiła do albumu i do Twoich talii.');
 $('#deckNew').onclick=()=>{draft={id:crypto.randomUUID(),cards:{}};$('#deckEditor').elements.name.value='Talia '+(data.decks.length+1);status.textContent='';render();};
 $('#deckCancel').onclick=()=>{draft=null;status.textContent='';render();};
 $('#deckEditor').onsubmit=event=>{event.preventDefault();void deckAction({action:'saveDeck',deckId:draft.id,name:$('#deckEditor').elements.name.value,cards:draft.cards},'Talia zapisana.');};
 // Otwarcie stołu z powiadomienia o zaproszeniu albo trwającej partii.
 const openTab=name=>{tab=name;draft=null;render();onTab(tab);};
 return {probe,show,openTab,enabled:()=>!menuButton.hidden};
}
