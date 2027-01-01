// Handlarz: rozmowa i towar w panelu po prawej, ekwipunek gracza w oknie na mapie.
import {npcBox} from '/hunter-panel.mjs';
import {hideItemPopups,setDragging} from '/legacy-ui.mjs';
import {allocateBagCells,isTallItem} from '/inventory-view.mjs';
const errors={not_enough_gold:'Masz za mało złota.',inventory_full:'Zrób miejsce w ekwipunku.',trader_too_far:'Podejdź bliżej handlarza.',trader_unavailable:'Ten handlarz jest teraz niedostępny.',item_unavailable:'Tego przedmiotu już nie ma.',item_not_sellable:'Tego przedmiotu nie można sprzedać.',price_changed:'Cena lub ilość się zmieniła. Spróbuj jeszcze raz.',travel_active:'Postać leci.',shop_busy:'Najpierw zakończ walkę.',world_publication_busy:'Mapy są właśnie publikowane. Spróbuj za chwilę.'};
export const maxBuy=1000;
// Energie KI (od epickiej) mają stałą cenę; serwer sprawdza ją sam.
export const kiSellPrice=100;
export const sellTotal=(rows,prices)=>rows.reduce((sum,row)=>sum+BigInt(row.definition?.slot==='energia-ki'?kiSellPrice:Object.hasOwn(prices,row.definition_id)?prices[row.definition_id]:0)*BigInt(row.quantity),0n);
const coins=n=>BigInt(n).toLocaleString('pl-PL')+' złota';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined&&text!==null)n.textContent=text;return n;};
const button=(text,onclick,className='')=>{const b=el('button',className,text);b.type='button';b.onclick=onclick;return b;};
const name=row=>row.definition?.name??row.definition_id;
const pieces=rows=>rows.reduce((sum,row)=>sum+BigInt(row.quantity),0n);

// cell = komórka plecaka, bag = prawdziwe okno ekwipunku pożyczane na czas handlu.
export function initTraderPanel({api,characterId,cell,bag,side,frame,onChange,onQuest,onClose}){
 let open=null; // {npc,character,data,mode,selected (id rzeczy z zaznaczonych pól),pending,message,questId}
 let panel=null,bagWindow=null,foot=null;

 // Okno pytania; przy kupowaniu na sztuki zwraca ilość, inaczej true. Anuluj = null.
 function ask(text,{yes='Tak',price=null}={}){
  const dialog=el('dialog','trader-dialog'),form=el('form');form.method='dialog';
  form.append(el('p','',text));
  let amount=null;
  if(price!==null){
   amount=el('input');amount.type='number';amount.min='1';amount.max=String(maxBuy);amount.step='1';amount.value='1';amount.required=true;
   const total=el('strong'),label=el('label','','Ilość (1–'+maxBuy+')');label.append(amount);
   const show=()=>{const n=Number(amount.value);total.textContent=Number.isInteger(n)&&n>=1&&n<=maxBuy?'Do zapłaty: '+coins(BigInt(price)*BigInt(n)):'Wpisz liczbę od 1 do '+maxBuy+'.';};
   amount.oninput=show;show();form.append(label,total);
  }
  const ok=el('button','',yes);ok.value='yes';
  const no=el('button','',price===null?'Nie':'Anuluj');no.value='no';no.formNoValidate=true;
  const row=el('div','trader-actions');row.append(ok,no);form.append(row);dialog.append(form);document.body.append(dialog);
  dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>{dialog.remove();resolve(dialog.returnValue!=='yes'?null:amount?Number(amount.value):true);},{once:true}));
 }

 function close(){
  if(!open)return;
  open=null;bag.back();panel?.remove();bagWindow?.remove();panel=bagWindow=null;
  for(const d of document.querySelectorAll('.trader-dialog'))d.close('no');
  hideItemPopups();onClose();
 }
 // Całe stosy leżące na polach, na których są podane rzeczy.
 const stacks=ids=>{const rows=bag.rows(),slots=new Set(rows.filter(r=>ids.has(r.id)).map(r=>r.bag_slot));return rows.filter(r=>slots.has(r.bag_slot));};

 async function start(npc,{questId=null}={}){
  close();
  const state=open={npc,character:characterId(),data:null,mode:'talk',selected:new Set(),pending:false,message:'',questId};
  panel=el('div','trader-panel');side.append(panel);render();
  try{state.data=await api.shop(state.character,npc.traderId);}catch(e){state.message=errors[e.message]??'Nie udało się połączyć z serwerem.';}
  if(open===state)render();
 }
 // Wykonuje kupno lub sprzedaż i odświeża towar, ekwipunek i złoto.
 async function act(action){
  const state=open;if(!state||state.pending)return;
  state.pending=true;state.message='';render();
  try{
   const data=await action(state);
   state.data=data;state.selected.clear();state.message='Gotowe.';onChange();
  }catch(e){
   state.message=errors[e.message]??'Nie udało się połączyć z serwerem.';
   try{state.data=await api.shop(state.character,state.npc.traderId);state.selected.clear();onChange();}catch{}
  }finally{state.pending=false;if(open===state)render();}
 }
 const buy=(row,quantity)=>act(state=>api.shopBuy(state.character,state.npc.traderId,{itemId:row.definition_id,quantity,price:row.price,operationId:crypto.randomUUID()}));
 async function sell(rows,question){
  const state=open;if(!state||state.pending||!rows.length)return;
  const total=sellTotal(rows,state.data.prices);
  if(!await ask(question(coins(total)))||open!==state)return;
  await act(()=>api.shopSell(state.character,state.npc.traderId,{itemIds:rows.map(r=>r.id),total:total.toString(),operationId:crypto.randomUUID()}));
 }
 async function trade(){
  const state=open;if(!state?.data)return;
  state.mode=null;render();onChange();
 }
 async function stockClick(row){
  const state=open;if(!state||state.pending)return;
  if(state.mode!=='buy')return buy(row,1);
  const quantity=await ask('Kupujesz: '+name(row)+' ('+coins(row.price)+' za sztukę)',{yes:'Kup',price:row.price});
  if(quantity&&open===state)await buy(row,quantity);
 }
 const setMode=mode=>{open.mode=open.mode===mode?null:mode;open.selected.clear();open.message='';render();};

 // Te same klasy co okno questa i bossa, więc rozmowa wygląda jak reszta gry.
 function renderTalk(){
  const {data,npc,questId,message}=open;
  const box=npcBox(data?.trader.name??npc.label,[data?(data.trader.greeting||'Witaj! Czego potrzebujesz?'):message||'Wczytywanie…',data?message:'']);
  if(data)box.append(button('Handluj',()=>void trade(),'world-action'));
  if(questId)box.append(button('Misja',()=>{close();onQuest(questId);},'world-action'));
  box.append(button('Zamknij',close,'world-action secondary'));
  panel.append(box);
 }
 // Ramka, siatka i przyciski jak w prawym panelu ekwipunku postaci.
 function inventoryWindow(title,cells,{tabs=null,below=[]}){
  const box=el('div','eq-panel eq-right'),scroll=el('div','inv-scroll'),grid=el('div','inv-grid engine-bag-grid');
  box.setAttribute('role','group');box.setAttribute('aria-label',title);
  grid.append(...cells);scroll.append(grid);
  box.append(...(tabs?[tabs]:[]),scroll,...below);
  return box;
 }
 // Jedna strona towaru; wysokie przedmioty zajmują dwa pola, tak jak w plecaku.
 function stockCells(){
  const used=new Set(),cells=[],capacity=Math.max(60,open.data.stock.length*2+12);
  for(const row of open.data.stock){
   const tall=isTallItem(row.definition.slot),[index]=allocateBagCells(used,tall,1,capacity);
   used.add(index);if(tall)used.add(index+6);
   const node=cell(row,index,tall,1n);node.draggable=false;node.onclick=()=>void stockClick(row);
   node.setAttribute('aria-label',name(row)+', '+coins(row.price));
   node.append(el('small','trader-price',BigInt(row.price).toLocaleString('pl-PL')+' zł'));
   cells.push(node);
  }
  for(let index=0;index<60;index++)if(!used.has(index))cells.push(cell(null,index,false,0n));
  return cells;
 }
 function renderStock(){
  const {data,mode,message}=open;
  const hint=el('p','trader-hint',message||(mode==='buy'?'Kliknij towar i wpisz ilość.':mode==='sell'?'Zaznacz rzeczy w swoim ekwipunku.':'Kliknięcie towaru kupuje 1 szt. Rzeczy do sprzedania możesz tu przeciągnąć.'));
  hint.setAttribute('aria-live','polite');
  const actions=el('div','inv-actions');
  for(const [label,value] of [['Kup','buy'],['Sprzedaj','sell']]){const b=button(label,()=>setMode(value),mode===value?'is-on':'');b.setAttribute('aria-pressed',String(mode===value));actions.append(b);}
  actions.append(button('Wyjdź',close));
  const below=[hint,actions],energies=mode==='sell'?bag.energies():[];
  if(energies.length){
   const row=el('div','trader-energies');row.append(el('small','','Energie KI · '+coins(kiSellPrice)+' za sztukę'));
   for(const item of energies){
    const node=cell(item,0,false,1n);node.draggable=false;node.removeAttribute('style');
    node.onclick=()=>void sell([item],sum=>'Czy na pewno chcesz sprzedać: '+name(item)+' za '+sum+'?');
    row.append(node);
   }
   below.unshift(row);
  }
  panel.append(inventoryWindow(data.trader.name,stockCells(),{below}));
 }
  // Co handel zmienia w zwykłym plecaku: zaznaczanie do sprzedaży i podsumowanie pod spodem.
 const guest={
  decorate(node,row){
   const price=row.attributes?.dragonBound?0:Object.hasOwn(open.data.prices,row.definition_id)?open.data.prices[row.definition_id]:undefined;
   node.setAttribute('aria-label',name(row)+', '+(price?coins(price)+' za sztukę':'nie do sprzedania'));
   if(!price&&open.mode==='sell')node.classList.add('is-locked');
   if(open.selected.has(row.id))node.classList.add('is-selected');
   node.setAttribute('aria-pressed',String(open.selected.has(row.id)));
  },
  click(row){
   if(open.mode!=='sell'||row.attributes?.dragonBound||!Object.hasOwn(open.data.prices,row.definition_id)||open.pending)return;
   if(!open.selected.delete(row.id))open.selected.add(row.id);
   bag.redraw();
  },
  dblclick:()=>open.mode==='sell',
  changed(){
   const gold=el('span','trader-gold','Twoje złoto: '+coins(open.data.gold));
   if(open.mode!=='sell'){foot.replaceChildren(gold);return;}
   const chosen=stacks(open.selected);
   foot.replaceChildren(el('strong','','Zyskasz: '+coins(sellTotal(chosen,open.data.prices))),gold);
   if(chosen.length)foot.append(button('Potwierdź',()=>void sell(chosen,sum=>'Czy na pewno chcesz sprzedać zaznaczone przedmioty ('+pieces(chosen)+' szt.) za '+sum+'?')));
  }
 };
 function renderBag(){
  if(bagWindow){bag.redraw();return;}
  bagWindow=el('div','trader-bag trader-inv astral-equipment');foot=el('div','trader-sum');frame.append(bagWindow);
  bag.lend(bagWindow,guest);bagWindow.append(foot);
 }
 function render(){
  if(!open||!panel)return;
  hideItemPopups();
  const top=panel.querySelector('.inv-scroll')?.scrollTop??0,talking=open.mode==='talk';
  panel.className='trader-panel'+(talking?'':' trader-inv astral-equipment');
  panel.replaceChildren();
  if(talking){bag.back();bagWindow?.remove();bagWindow=null;renderTalk();return;}
  renderStock();panel.querySelector('.inv-scroll').scrollTop=top;
  renderBag();
 }
 // Upuszczenie rzeczy z plecaka na towar handlarza = sprzedaż po potwierdzeniu.
 side.addEventListener('dragover',e=>{if(open&&open.mode!=='talk'&&e.dataTransfer.types.includes('application/x-dbo-item'))e.preventDefault();});
 side.addEventListener('drop',e=>{
  if(!open||open.mode==='talk')return;
  const rows=stacks(new Set([e.dataTransfer.getData('application/x-dbo-item')]));
  if(!rows.length)return;
  e.preventDefault();setDragging(false);
  if(rows.some(r=>r.attributes?.dragonBound)||!open.data.prices[rows[0].definition_id]){open.message=errors.item_not_sellable;render();return;}
  const count=pieces(rows);
  void sell(rows,sum=>'Czy na pewno chcesz sprzedać: '+name(rows[0])+(count>1n?' ×'+count:'')+' za '+sum+'?');
 });
 return {
  start,close,isOpen:()=>!!open,
  // Odejście od handlarza, walka albo zmiana postaci kończą rozmowę.
  sync(world){
   if(!open)return;
   const p=world?.position;
   if(open.character!==characterId()||world?.battle?.status==='running'||!p||world.map?.id!==open.npc.mapId||Math.hypot(p.x-open.npc.x,p.y-open.npc.y)>=80)close();
  }
 };
}
