// Społeczność → Karty DBOIdle [57a]: album, Pył, Holo i wystawianie nadmiaru na targ.
import {cardTile,colorNames,rarityNames} from '/card-view.mjs';
import {confirmClick} from '/confirm-click.mjs';

const errors={cards_disabled:'Karty są teraz wyłączone.',card_unavailable:'Nie masz tej karty w takiej liczbie (ostatnia sztuka zostaje w albumie).','Insufficient funds':'Masz za mało Pyłu kart.',market_commission_conflict:'Zmieniła się prowizja. Spróbuj ponownie.',market_listing_limit:'Za duża liczba lub cena.'};
const number=v=>BigInt(v).toLocaleString('pl-PL');

export function initCards({root,menuButton,api,characterId,visible}){
 const $=sel=>root.querySelector(sel);
 const grid=$('#cardsGrid'),status=$('#cardsStatus'),dialog=$('#cardDialog'),filters=$('#cardsFilters');
 let data=null,selected=null,commissionBps=null,busy=false,probed='',request=0;
 const pending=new Map();
 for(const [value,label] of Object.entries(colorNames))filters.color.add(new Option(label,value));
 for(const [value,label] of Object.entries(rarityNames))filters.rarity.add(new Option(label,value));
 filters.oninput=()=>render();filters.onsubmit=event=>event.preventDefault();

 // Menu „Karty DBOIdle” istnieje tylko, gdy właściciel włączył system.
 async function probe(){
  const id=characterId();
  if(!id||id===probed)return;
  probed=id;menuButton.hidden=true;data=null;
  try{const result=await api.cards(id);if(characterId()===id){menuButton.hidden=!result.enabled;data=result;}}
  catch{probed='';}
 }
 async function show(){
  const id=characterId(),mine=++request;if(!id)return;
  status.textContent='Ładowanie…';
  try{
   const result=await api.cards(id);
   if(mine!==request||characterId()!==id||!visible())return;
   data=result;menuButton.hidden=!result.enabled;status.textContent=result.enabled?'':errors.cards_disabled;render();
  }catch(e){status.textContent='Błąd: '+e.message;}
 }
 function render(){
  const cards=data?.cards??[],owned=cards.filter(c=>c.normal+c.holo>0);
  $('#cardsDust').textContent=data?.enabled?number(data.dust):'—';
  $('#cardsProgress').textContent=data?.enabled?'Zebrane: '+owned.length+' / '+cards.length:'';
  const query=filters.query.value.trim().toLocaleLowerCase('pl');
  const shown=cards.filter(c=>(!filters.color.value||c.color===filters.color.value)&&(!filters.rarity.value||c.rarity===filters.rarity.value)
   &&(!filters.owned.value||(filters.owned.value==='yes')===(c.normal+c.holo>0))&&(!query||c.name.toLocaleLowerCase('pl').includes(query)));
  grid.replaceChildren(...shown.map(card=>{
   const count=card.normal+card.holo,slot=document.createElement('figure'),caption=document.createElement('figcaption');
   caption.textContent=count?'×'+card.normal+(card.holo?' · Holo ×'+card.holo:''):'brak';
   slot.append(cardTile(card,{holo:card.holo>0,locked:!count,onClick:count?()=>void open(card.id):undefined}),caption);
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
  $('#cardDialogCounts').textContent='Zwykłe: '+card.normal+' · Holo: '+card.holo+(bound?' · Przypisane (nie na targ): '+bound:'');
  const upgrade=$('#cardUpgrade');
  upgrade.textContent='Ulepsz do Holo ('+number(holoCost)+' Pyłu)';
  upgrade.disabled=busy||card.normal<1||BigInt(data.dust)<BigInt(holoCost);
  const excess=$('#cardExcess'),version=excess.version,quantity=excess.quantity;
  excess.hidden=total<2;
  for(const option of version.options)option.disabled=!card[option.value==='holo'?'holo':'normal'];
  if(version.selectedOptions[0].disabled)version.value=card.normal?'normal':'holo';
  const max=Math.max(1,Math.min(total-1,card[version.value]));
  quantity.max=String(max);if(Number(quantity.value)>max||!quantity.value)quantity.value=String(Math.min(max,1));
  $('#cardDestroy').textContent='Zniszcz (+'+number(data.dustValues[card.rarity]*Number(quantity.value))+' Pyłu)';
  $('#cardDestroy').disabled=busy;
  const free=version.value==='holo'?card.holo-card.boundHolo:card.normal-card.boundNormal;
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
 return {probe,show};
}
