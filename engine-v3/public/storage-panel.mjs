// Bulma: rozmowa w panelu po prawej, okna magazynu i ekwipunku obok siebie oraz okno kapsuły w ekwipunku.
import {hideItemPopups,setDragging} from '/legacy-ui.mjs';
import {bagPage} from '/inventory-view.mjs';
export {capsuleItemId} from '/storage-rules.mjs';

const errors={not_enough_gold:'Masz za mało złota.',inventory_full:'Brak miejsca w ekwipunku.',storage_full:'Brak miejsca w schowku.',cell_occupied:'To miejsce jest zajęte.',item_bound:'Tego przedmiotu nie można tam schować.',item_unavailable:'Tego przedmiotu już tam nie ma.',keeper_too_far:'Podejdź bliżej Bulmy.',keeper_unavailable:'Bulma jest teraz niedostępna.',warehouse_locked:'Najpierw opłać magazyn.',no_capsule:'Ta postać nie ma jeszcze kapsuły.',no_capsule_ingredient:'Nie masz wymaganego przedmiotu.',capsule_maxed:'Kapsuła jest w pełni ulepszona.',storage_changed:'Stan kapsuły się zmienił. Spróbuj jeszcze raz.',price_changed:'Cena się zmieniła. Spróbuj jeszcze raz.',travel_active:'Postać leci.',shop_busy:'Najpierw zakończ walkę.',world_publication_busy:'Mapy są właśnie publikowane. Spróbuj za chwilę.'};
const explain=e=>errors[e.message]??'Nie udało się połączyć z serwerem.';
const storeType='application/x-dbo-store',bagType='application/x-dbo-item';
const coins=n=>BigInt(n).toLocaleString('pl-PL')+' złota';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined&&text!==null)n.textContent=text;return n;};
const button=(text,onclick,className='')=>{const b=el('button',className,text);b.type='button';b.onclick=onclick;return b;};

// Jedna strona schowka albo plecaka, pola tam gdzie w ekwipunku. Dwuklik lub przeciągnięcie przenosi stos.
function storeGrid({cell,rows,page,capacity,from,transfer}){
 const current=bagPage(rows,page,capacity),bySlot=new Map(current.items.map(row=>[row.bag_slot,row])),grid=el('div','inv-grid engine-bag-grid');
 for(let index=0;index<Math.min(60,capacity-current.start);index++){
  const slot=current.start+index;
  if(current.covered.has(slot))continue;
  const row=bySlot.get(slot),node=cell(row,index,Boolean(row)&&current.covered.has(slot+6),current.counts.get(slot));
  if(row){
   node.draggable=true;
   node.ondragstart=e=>{e.dataTransfer.setData(storeType,JSON.stringify({from,id:row.id}));e.dataTransfer.effectAllowed='move';setDragging(true);};
   node.ondragend=()=>setDragging(false);
   node.ondblclick=e=>{e.preventDefault();transfer(row);};
  }else node.dataset.cell=String(index);
  grid.append(node);
 }
 return grid;
}
// Upuszczenie na okno: puste pole zostaje wybrane, w innym razie serwer bierze pierwsze wolne.
function acceptDrop(node,place,start,drop){
 node.addEventListener('dragover',e=>{if([storeType,bagType].some(t=>e.dataTransfer.types.includes(t))){e.preventDefault();e.dataTransfer.dropEffect='move';}});
 node.addEventListener('drop',e=>{
  const raw=e.dataTransfer.getData(storeType),itemId=raw?null:e.dataTransfer.getData(bagType);
  const source=raw?JSON.parse(raw):itemId?{from:'bag',id:itemId}:null;
  if(!source)return;
  e.preventDefault();e.stopPropagation();setDragging(false);
  const target=e.target.closest?.('[data-cell]');
  const cell=target?start()+Number(target.dataset.cell):null;
  // Przestawianie w obrębie tego samego okna ma sens tylko na puste pole; plecak ma własne przeciąganie.
  if(source.from===place&&(cell===null||place==='bag'))return;
  drop(source,cell);
 });
}
function frameBox(title,grid,{tabs=null,below=[]}={}){
 const box=el('div','eq-panel eq-right'),scroll=el('div','inv-scroll');
 box.setAttribute('role','group');box.setAttribute('aria-label',title);
 scroll.append(grid);box.append(...(tabs?[tabs]:[]),scroll,...below);
 return box;
}
function pageTabs(label,count,active,pick){
 const tabs=el('div','inv-tabs');tabs.setAttribute('aria-label',label);
 ['I','II','III','IV','V','VI'].slice(0,count).forEach((name,i)=>{
  const tab=button(name,()=>pick(i+1),'inv-tab'+(active===i+1?' active':''));
  tab.setAttribute('aria-label','Strona '+(i+1));tab.setAttribute('aria-pressed',String(active===i+1));tabs.append(tab);
 });
 return tabs;
}

export function initStoragePanel({api,characterId,cell,side,frame,onChange,onQuest,onClose}){
 let open=null; // {npc,character,data,screen,bag,capacity,page,storePage,pending,message,questId}
 let panel=null,bagWindow=null;
 function close(){
  if(!open)return;
  open=null;panel?.remove();bagWindow?.remove();panel=bagWindow=null;hideItemPopups();onClose();
 }
 async function loadBag(state){
  const {items,capacity}=await api.inventory(state.character);
  state.capacity=capacity;state.bag=items.filter(row=>row.bag_slot!==null&&row.bag_slot!==undefined);
 }
 async function start(npc,{questId=null}={}){
  close();
  const state=open={npc,character:characterId(),data:null,screen:'talk',bag:[],capacity:60,page:1,storePage:1,pending:false,message:'',questId};
  panel=el('div','trader-panel');side.append(panel);render();
  acceptDrop(panel,'warehouse',()=>(state.storePage-1)*60,(source,target)=>{if(open===state&&state.screen==='window')void move(source.from,'warehouse',source.id,target);});
  try{state.data=await api.storage(state.character,npc.keeperId);}catch(e){state.message=explain(e);}
  if(open===state)render();
 }
 async function act(action,input,after){
  const state=open;if(!state?.data||state.pending)return;
  state.pending=true;state.message='';render();
  try{
   state.data=await api.storageAction(state.character,state.npc.keeperId,action,input);
   await after?.(state);
   if(open===state)onChange();
  }catch(e){
   state.message=explain(e);
   try{state.data=await api.storage(state.character,state.npc.keeperId);if(state.screen==='window')await loadBag(state);}catch{}
  }finally{state.pending=false;if(open===state)render();}
 }
 async function openWarehouse(state){
  try{await loadBag(state);state.screen='window';state.message='';}catch{state.message='Nie udało się wczytać ekwipunku.';}
  if(open===state)render();
 }
 const move=(from,to,itemId,target)=>act('move',{from,to,itemId,cell:target},loadBag);

 // Te same klasy co okno questa, więc rozmowa wygląda jak reszta gry.
 function renderTalk(){
  const {data,npc,screen,questId,message,pending}=open;
  const box=el('div','dbi-quest-panel'),story=el('section','dbi-quest-story'),buttons=el('div','dbi-quest-buttons');
  const say=(...texts)=>story.append(...texts.map(t=>el('p','',t)));
  const action=(text,onclick,disabled=false,className='world-action')=>{
   const b=button(text,onclick,className);
   // Ogólne odświeżanie gry włącza każdy przycisk bez data-pending="1".
   b.disabled=disabled;b.dataset.pending=disabled?'1':'0';buttons.append(b);
  };
  const go=next=>()=>{open.screen=next;open.message='';render();};
  const poor=price=>BigInt(data.gold)<BigInt(price);
  const {warehouse,capsule}=data??{};
  if(!data)say(message||'Wczytywanie…');
  else if(screen==='warehouse'){
   say(warehouse.text,'Jednorazowa opłata dla tej postaci: '+coins(warehouse.price)+'.','Twoje złoto: '+coins(data.gold)+'.');
   action('Zapłać '+coins(warehouse.price),()=>void act('unlock',{price:warehouse.price},openWarehouse),pending||poor(warehouse.price));
  }else if(screen==='capsule'&&capsule.level===null){
   say(capsule.text);
   story.append(el('h4','','Wymagania'));
   say(capsule.ingredient.name+': '+capsule.ingredient.owned+' / 1',coins(capsule.buyPrice)+' (masz '+coins(data.gold)+')');
   story.append(el('h4','','Otrzymasz'));say('Kapsuła CC — '+capsule.slots+' slotów');
   action('Oddaj kapsułę i zapłać',()=>void act('capsule',{price:capsule.buyPrice},state=>{state.screen='talk';state.message='Kapsuła CC jest w twoim ekwipunku.';}),pending||poor(capsule.buyPrice)||capsule.ingredient.owned==='0');
  }else if(screen==='capsule'){
   say('Twoja kapsuła ma '+capsule.slots+' slotów.');
   if(capsule.upgradePrice===null)say('Jest w pełni ulepszona.');
   else{
    say('Ulepszenie: +'+capsule.slotsPerUpgrade+' slotów za '+coins(capsule.upgradePrice)+'.','Twoje złoto: '+coins(data.gold)+'.');
    action('Ulepsz za '+coins(capsule.upgradePrice),()=>void act('upgrade',{price:capsule.upgradePrice,level:capsule.level},state=>{state.message='Kapsuła powiększona.';}),pending||poor(capsule.upgradePrice));
   }
  }else{
   say(data.keeper.greeting);
   action('📦 Otwórz magazyn',()=>{if(warehouse.paid)void openWarehouse(open);else go('warehouse')();},pending);
   action(capsule.level===null?'💊 Przenośne kapsuły':'💊 Ulepsz kapsułę',go('capsule'));
   if(questId)action('📜 Misja',()=>{close();onQuest(questId);});
  }
  if(data&&screen!=='talk')action('← Wróć',go('talk'),false,'world-action secondary');
  else action('Zamknij',close,false,'world-action secondary');
  if(data&&message){const status=el('p','',message);status.setAttribute('aria-live','polite');story.append(status);}
  box.append(el('header','dbi-quest-title',data?.keeper.name??npc.label),story,buttons);
  panel.append(box);
 }
 function renderWindows(){
  const {data,bag,capacity,message}=open,pages=data.warehouse.pages;
  const store=storeGrid({cell,rows:data.warehouse.items,page:open.storePage,capacity:pages*60,from:'warehouse',transfer:row=>void move('warehouse','bag',row.id,null)});
  const hint=el('p','trader-hint',message||'Przeciągnij rzecz albo kliknij ją dwa razy.');hint.setAttribute('aria-live','polite');
  const actions=el('div','inv-actions');actions.append(button('← Wróć',()=>{open.screen='talk';open.message='';render();}),button('Wyjdź',close));
  panel.append(frameBox('Magazyn',store,{tabs:pageTabs('Strony magazynu',pages,open.storePage,n=>{open.storePage=n;render();}),below:[hint,actions]}));
  if(!bagWindow){
   bagWindow=el('div','trader-bag trader-inv astral-equipment');frame.append(bagWindow);
   acceptDrop(bagWindow,'bag',()=>(open.page-1)*60,(source,target)=>void move(source.from,'bag',source.id,target));
  }
  const mine=storeGrid({cell,rows:bag,page:open.page,capacity,from:'bag',transfer:row=>void move('bag','warehouse',row.id,null)});
  const foot=el('div','trader-sum');foot.append(el('span','trader-gold','Twój ekwipunek'));
  bagWindow.replaceChildren(frameBox('Ekwipunek',mine,{tabs:pageTabs('Strony plecaka',Math.min(6,Math.ceil(capacity/60)),open.page,n=>{open.page=n;render();}),below:[foot]}));
 }
 function render(){
  if(!open||!panel)return;
  hideItemPopups();
  const windows=open.screen==='window';
  panel.className='trader-panel'+(windows?' trader-inv astral-equipment store-panel':'');
  panel.replaceChildren();
  if(windows)return renderWindows();
  bagWindow?.remove();bagWindow=null;renderTalk();
 }
 return {
  start,close,isOpen:()=>!!open,
  // Odejście od Bulmy, walka albo zmiana postaci kończą rozmowę.
  sync(world){
   if(!open)return;
   const p=world?.position;
   if(open.character!==characterId()||world?.battle?.status==='running'||!p||world.map?.id!==open.npc.mapId||Math.hypot(p.x-open.npc.x,p.y-open.npc.y)>=80)close();
  }
 };
}

// Kapsuła CC: okno przykrywa wyposażenie (lewą stronę), więc plecak zostaje widoczny.
export function initCapsuleWindow({api,cell,host,bagHost,bagStart,run}){
 let open=null; // {character,data,message}
 let box=null;
 function close(){open=null;box?.remove();box=null;}
 async function move(from,to,itemId,target){
  const state=open;if(!state)return;
  await run(async character=>{
   try{state.data=await api.capsuleMove(character,{from,to,itemId,cell:target});state.message='';}
   catch(e){state.message=explain(e);try{state.data=await api.capsule(character);}catch{}}
  });
  if(open===state)render();
 }
 function render(){
  if(!open)return;
  if(!box){
   box=el('div','capsule-window trader-inv astral-equipment');host.append(box);
   acceptDrop(box,'capsule',()=>0,(source,target)=>void move(source.from,'capsule',source.id,target));
  }
  hideItemPopups();
  const {data,message}=open;
  const grid=storeGrid({cell,rows:data.items,page:1,capacity:data.slots,from:'capsule',transfer:row=>void move('capsule','bag',row.id,null)});
  const title=el('p','trader-hint','Kapsuła CC · '+data.slots+' slotów');
  const hint=el('p','trader-hint',message||'Przeciągnij rzecz albo kliknij ją dwa razy.');hint.setAttribute('aria-live','polite');
  const actions=el('div','inv-actions');actions.append(button('Zamknij kapsułę',close));
  box.replaceChildren(frameBox('Kapsuła CC',grid,{below:[title,hint,actions]}));
 }
 // Rzecz z kapsuły upuszczona na plecak.
 acceptDrop(bagHost,'bag',bagStart,(source,target)=>{if(open&&source.from==='capsule')void move('capsule','bag',source.id,target);});
 return {
  close,isOpen:()=>!!open,
  async toggle(character){
   if(open){close();return;}
   const state=open={character,data:null,message:''};
   try{state.data=await api.capsule(character);}catch(e){if(open===state)close();throw e;}
   if(open===state)render();
  },
  deposit:itemId=>move('bag','capsule',itemId,null),
  sync(character){if(open&&open.character!==character)close();}
 };
}
