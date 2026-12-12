// Handlarz: rozmowa i towar w panelu po prawej, ekwipunek gracza w oknie na mapie.
import {hideItemPopups,setDragging} from '/legacy-ui.mjs';
import {bagPage,allocateBagCells,isTallItem} from '/inventory-view.mjs';
const errors={not_enough_gold:'Masz za mało złota.',inventory_full:'Brak miejsca w ekwipunku.',trader_too_far:'Podejdź bliżej handlarza.',trader_unavailable:'Ten handlarz jest teraz niedostępny.',item_unavailable:'Tego przedmiotu już nie ma.',item_not_sellable:'Tego przedmiotu nie można sprzedać.',price_changed:'Cena lub ilość się zmieniła. Spróbuj jeszcze raz.',travel_active:'Postać leci.',shop_busy:'Najpierw zakończ walkę.',world_publication_busy:'Mapy są właśnie publikowane. Spróbuj za chwilę.'};
export const maxBuy=1000;
export const sellTotal=(rows,prices)=>rows.reduce((sum,row)=>sum+BigInt(prices[row.definition_id]??0)*BigInt(row.quantity),0n);
const coins=n=>BigInt(n).toLocaleString('pl-PL')+' złota';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined&&text!==null)n.textContent=text;return n;};
const button=(text,onclick,className='')=>{const b=el('button',className,text);b.type='button';b.onclick=onclick;return b;};
const name=row=>row.definition?.name??row.definition_id;
const pieces=rows=>rows.reduce((sum,row)=>sum+BigInt(row.quantity),0n);

// cell = komórka plecaka z Postać → Ekwipunek, więc handel wygląda tak samo.
export function initTraderPanel({api,characterId,cell,side,frame,onChange,onQuest,onClose}){
 let open=null; // {npc,character,data,bag,capacity,page,mode,selected (pola plecaka),pending,message,questId}
 let panel=null,bagWindow=null;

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
  open=null;panel?.remove();bagWindow?.remove();panel=bagWindow=null;
  for(const d of document.querySelectorAll('.trader-dialog'))d.close('no');
  hideItemPopups();onClose();
 }
 async function loadBag(state){
  const {items,capacity}=await api.inventory(state.character);
  state.capacity=capacity;
  state.bag=items.filter(row=>row.bag_slot!==null&&row.bag_slot!==undefined);
 }
 const inCell=slot=>open.bag.filter(row=>row.bag_slot===slot);

 async function start(npc,{questId=null}={}){
  close();
  const state=open={npc,character:characterId(),data:null,bag:[],capacity:60,page:1,mode:'talk',selected:new Set(),pending:false,message:'',questId};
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
   await loadBag(state);
   state.data=data;state.selected.clear();state.message='Gotowe.';onChange();
  }catch(e){
   state.message=errors[e.message]??'Nie udało się połączyć z serwerem.';
   try{state.data=await api.shop(state.character,state.npc.traderId);await loadBag(state);state.selected.clear();}catch{}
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
  try{await loadBag(state);state.mode=null;}catch{state.message='Nie udało się wczytać ekwipunku.';}
  if(open===state)render();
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
  const box=el('div','dbi-quest-panel'),story=el('section','dbi-quest-story'),buttons=el('div','dbi-quest-buttons');
  story.append(el('p','',data?(data.trader.greeting||'Witaj! Czego potrzebujesz?'):message||'Wczytywanie…'));
  if(data&&message)story.append(el('p','',message));
  if(data)buttons.append(button('💰 Handluj',()=>void trade(),'world-action'));
  if(questId)buttons.append(button('📜 Misja',()=>{close();onQuest(questId);},'world-action'));
  buttons.append(button('Zamknij',close,'world-action secondary'));
  box.append(el('header','dbi-quest-title',data?.trader.name??npc.label),story,buttons);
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
 // Pola plecaka dokładnie tam, gdzie leżą w ekwipunku postaci. Jedno pole = cały stos.
 function bagCells(){
  const current=bagPage(open.bag,open.page,open.capacity),bySlot=new Map(current.items.map(row=>[row.bag_slot,row])),cells=[];
  for(let index=0;index<Math.min(60,open.capacity-current.start);index++){
   const slot=current.start+index;
   if(current.covered.has(slot))continue;
   const row=bySlot.get(slot),total=current.counts.get(slot);
   const tall=Boolean(row)&&current.covered.has(slot+6),node=cell(row,index,tall,total);
   if(!row){cells.push(node);continue;}
   cells.push(node);
   const price=open.data.prices[row.definition_id];
   node.draggable=Boolean(price);
   node.setAttribute('aria-label',name(row)+(total>1n?' ×'+total:'')+', '+(price?coins(price)+' za sztukę':'nie do sprzedania'));
   if(price){
    node.ondragstart=e=>{e.dataTransfer.setData('application/x-bag-slot',String(slot));e.dataTransfer.effectAllowed='move';setDragging(true);};
    node.ondragend=()=>setDragging(false);
   }else if(open.mode==='sell')node.classList.add('is-locked');
   if(open.selected.has(slot))node.classList.add('is-selected');
   node.setAttribute('aria-pressed',String(open.selected.has(slot)));
   node.onclick=()=>{if(open.mode!=='sell'||!price||open.pending)return;if(open.selected.has(slot))open.selected.delete(slot);else open.selected.add(slot);render();};
  }
  return cells;
 }
 function renderStock(){
  const {data,mode,message}=open;
  const hint=el('p','trader-hint',message||(mode==='buy'?'Kliknij towar i wpisz ilość.':mode==='sell'?'Zaznacz rzeczy w swoim ekwipunku.':'Kliknięcie towaru kupuje 1 szt. Rzeczy do sprzedania możesz tu przeciągnąć.'));
  hint.setAttribute('aria-live','polite');
  const actions=el('div','inv-actions');
  for(const [label,value] of [['Kup','buy'],['Sprzedaj','sell']]){const b=button(label,()=>setMode(value),mode===value?'is-on':'');b.setAttribute('aria-pressed',String(mode===value));actions.append(b);}
  actions.append(button('Wyjdź',close));
  panel.append(inventoryWindow(data.trader.name,stockCells(),{below:[hint,actions]}));
 }
 function renderBag(){
  const {bag,mode,selected}=open;
  if(!bagWindow){bagWindow=el('div','trader-bag trader-inv astral-equipment');frame.append(bagWindow);}
  const tabs=el('div','inv-tabs');tabs.setAttribute('aria-label','Strony plecaka');
  const pages=Math.min(6,Math.ceil(open.capacity/60));
  ['I','II','III','IV','V','VI'].slice(0,pages).forEach((label,i)=>{
   const tab=button(label,()=>{open.page=i+1;render();},'inv-tab'+(open.page===i+1?' active':''));
   tab.setAttribute('aria-label','Strona '+(i+1));tab.setAttribute('aria-pressed',String(open.page===i+1));tabs.append(tab);
  });
  const foot=el('div','trader-sum'),gold=el('span','trader-gold','Twoje złoto: '+coins(open.data.gold));
  if(mode==='sell'){
   // Zaznaczone pola mogą być na różnych stronach.
   const chosen=bag.filter(row=>selected.has(row.bag_slot));
   foot.append(el('strong','','Zyskasz: '+coins(sellTotal(chosen,open.data.prices))),gold);
   if(chosen.length)foot.append(button('Potwierdź',()=>void sell(chosen,sum=>'Czy na pewno chcesz sprzedać zaznaczone przedmioty ('+pieces(chosen)+' szt.) za '+sum+'?')));
  }else foot.append(gold);
  const top=bagWindow.querySelector('.inv-scroll')?.scrollTop??0;
  bagWindow.replaceChildren(inventoryWindow('Ekwipunek',bagCells(),{tabs,below:[foot]}));
  bagWindow.querySelector('.inv-scroll').scrollTop=top;
 }
 function render(){
  if(!open||!panel)return;
  hideItemPopups();
  const top=panel.querySelector('.inv-scroll')?.scrollTop??0,talking=open.mode==='talk';
  panel.className='trader-panel'+(talking?'':' trader-inv astral-equipment');
  panel.replaceChildren();
  if(talking){bagWindow?.remove();bagWindow=null;renderTalk();return;}
  renderStock();panel.querySelector('.inv-scroll').scrollTop=top;
  renderBag();
 }
 // Upuszczenie rzeczy z plecaka na towar handlarza = sprzedaż po potwierdzeniu.
 side.addEventListener('dragover',e=>{if(open&&open.mode!=='talk'&&e.dataTransfer.types.includes('application/x-bag-slot'))e.preventDefault();});
 side.addEventListener('drop',e=>{
  if(!open||open.mode==='talk')return;
  const slot=e.dataTransfer.getData('application/x-bag-slot'),rows=slot===''?[]:inCell(Number(slot));
  if(!rows.length)return;
  e.preventDefault();setDragging(false);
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
