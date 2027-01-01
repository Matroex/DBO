// Bulma: rozmowa w panelu po prawej, okna magazynu i ekwipunku obok siebie oraz okno kapsuły w ekwipunku.
import {hideItemPopups,setDragging} from '/legacy-ui.mjs';
import {setItemDragImage} from '/drag-image.mjs';
import {npcBox,npcGoal,npcRewards} from '/hunter-panel.mjs';
import {bagPage,bagOccupancy,fitsBag,isTallItem,isMaterialItem,inBagSection,bagSectionText} from '/inventory-view.mjs';
export {capsuleItemId} from '/storage-rules.mjs';

const errors={not_enough_gold:'Masz za mało złota.',inventory_full:'Zrób miejsce w ekwipunku.',wrong_bag_section:bagSectionText,storage_full:'Brak miejsca w schowku.',cell_occupied:'To miejsce jest zajęte.',item_bound:'Tego przedmiotu nie można tam schować.',item_unavailable:'Tego przedmiotu już tam nie ma.',keeper_too_far:'Podejdź bliżej Bulmy.',keeper_unavailable:'Bulma jest teraz niedostępna.',warehouse_locked:'Najpierw opłać magazyn.',warehouse_page_locked:'Zakładki V i VI odblokujesz w Sklepie Premium.',no_capsule:'Ta postać nie ma jeszcze kapsuły.',no_capsule_ingredient:'Nie masz wymaganego przedmiotu.',capsule_maxed:'Kapsuła jest w pełni ulepszona.',storage_changed:'Stan kapsuły się zmienił. Spróbuj jeszcze raz.',price_changed:'Cena się zmieniła. Spróbuj jeszcze raz.',travel_active:'Postać leci.',shop_busy:'Najpierw zakończ walkę.',world_publication_busy:'Mapy są właśnie publikowane. Spróbuj za chwilę.'};
const explain=e=>errors[e.message]??'Nie udało się połączyć z serwerem.';
const storeType='application/x-dbo-store',bagType='application/x-dbo-item';
const coins=n=>BigInt(n).toLocaleString('pl-PL')+' złota';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined&&text!==null)n.textContent=text;return n;};
const button=(text,onclick,className='')=>{const b=el('button',className,text);b.type='button';b.onclick=onclick;return b;};

// Przeciągana właśnie rzecz ze schowka (z plecaka podaje ją play.mjs).
let storeDrag=null,tabTimer=null;
export const draggedFromStore=()=>storeDrag;
const clearPreview=()=>{for(const node of document.querySelectorAll('.store-preview'))node.remove();};

// Jedna strona schowka, pola tam gdzie w ekwipunku. Dwuklik lub przeciągnięcie przenosi stos.
function storeGrid({cell,rows,page,capacity,from,transfer,locked=[]}){
 const current=bagPage(rows,page,capacity),bySlot=new Map(current.items.map(row=>[row.bag_slot,row])),grid=el('div','inv-grid engine-bag-grid');
 for(let index=0;index<Math.min(60,capacity-current.start);index++){
  const slot=current.start+index;
  if(current.covered.has(slot))continue;
  const row=bySlot.get(slot),node=cell(row,index,Boolean(row)&&current.covered.has(slot+6)&&isTallItem(row.definition?.slot),current.counts.get(slot));
  if(row){
   node.draggable=true;
   node.ondragstart=e=>{
    const r=node.getBoundingClientRect();
    storeDrag={from,row,node,offset:{x:e.clientX-r.left,y:e.clientY-r.top}};
    e.dataTransfer.setData(storeType,JSON.stringify({from,id:row.id}));e.dataTransfer.effectAllowed='move';setDragging(true);setItemDragImage(e,node);
   };
   node.ondragend=()=>{storeDrag=null;clearTimeout(tabTimer);clearPreview();setDragging(false);};
   node.ondblclick=e=>{e.preventDefault();transfer(row);};
   node.oncontextmenu=e=>e.preventDefault();
  }else{node.dataset.cell=String(index);if(locked.includes(slot))node.classList.add('locked');}
  grid.append(node);
 }
 return grid;
}
// Pole, na które spadnie rzecz, liczone jak w plecaku (z miejscem chwytu i wysokimi przedmiotami). Poza siatką: null.
function dropSpot(grid,e,drag,{place,rows,start,capacity,locked=[]}){
 const box=grid.getBoundingClientRect(),one=grid.querySelector('.inv-cell:not(.inv-tall):not([hidden])');
 if(!one||e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)return null;
 const size=one.getBoundingClientRect(),style=getComputedStyle(grid),gapX=parseFloat(style.columnGap)||4,gapY=parseFloat(style.rowGap)||4;
 const stepX=size.width+gapX,stepY=size.height+gapY,tall=isTallItem(drag.row.definition?.slot),count=Math.min(60,capacity-start);
 const offset=drag.offset??{x:size.width/2,y:size.height/2},clamp=(n,max)=>Math.max(0,Math.min(max,n));
 const col=clamp(Math.round((e.clientX-box.left-offset.x)/stepX),5),line=clamp(Math.round((e.clientY-box.top-offset.y)/stepY),Math.ceil(count/6)-(tall?2:1));
 const index=line*6+col,others=rows.filter(row=>row.bag_slot>=start&&row.bag_slot<start+60&&(drag.from!==place||row.bag_slot!==drag.row.bag_slot));
 const valid=index<count&&(!tall||index+6*(tall===3?2:1)<count)&&(place!=='bag'||inBagSection(start+index,isMaterialItem(drag.row.definition_id,drag.row.definition),capacity))&&fitsBag(new Set([...bagOccupancy(others,capacity).used,...locked]),start+index,tall,capacity);
 return {cell:start+index,valid,style:{left:col*stepX+'px',top:line*stepY+'px',width:size.width+'px',height:size.height*(tall?2:1)+(tall?gapY:0)+'px'}};
}
// Upuszczenie na okno: nad siatką decyduje podświetlone pole, obok niej serwer bierze pierwsze wolne.
// view() opisuje cel: {grid,rows,start,capacity}; dragged() mówi, co jest przeciągane.
function acceptDrop(node,place,{view,dragged,drop,reject,wanted=()=>true}){
 const spotFor=e=>{const drag=dragged(),target=drag&&wanted(drag)?view():null;return target?.grid&&!(place==='bag'&&drag.from==='bag')?{drag,target,spot:dropSpot(target.grid,e,drag,{...target,place})}:null;};
 node.addEventListener('dragover',e=>{
  if(![storeType,bagType].some(t=>e.dataTransfer.types.includes(t)))return;
  const hit=spotFor(e);if(!hit)return;
  e.preventDefault();e.dataTransfer.dropEffect='move';
  if(!hit.spot){clearPreview();return;}
  let preview=hit.target.grid.querySelector('.store-preview');
  if(!preview){clearPreview();preview=el('div','store-preview');hit.target.grid.append(preview);}
  preview.classList.toggle('invalid',!hit.spot.valid);Object.assign(preview.style,hit.spot.style);
 });
 node.addEventListener('dragleave',e=>{const r=node.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)clearPreview();});
 node.addEventListener('drop',e=>{
  const hit=spotFor(e);clearPreview();clearTimeout(tabTimer);
  const raw=e.dataTransfer.getData(storeType),itemId=raw?null:e.dataTransfer.getData(bagType);
  const source=raw?JSON.parse(raw):itemId?{from:'bag',id:itemId}:null;
  if(!hit||!source)return;
  e.preventDefault();e.stopPropagation();storeDrag=null;setDragging(false);
  // Przestawianie w obrębie tego samego okna ma sens tylko na inne pole; plecak ma własne przeciąganie.
  if(source.from===place&&(!hit.spot||hit.spot.cell===hit.drag.row.bag_slot))return;
  if(hit.spot&&!hit.spot.valid){reject?.();return;}
  drop(source,hit.spot?.cell??null);
 });
}
// Przestawienie w tym samym schowku widać od razu; serwer to potwierdza albo cofa.
function moveNow(rows,itemId,cell){
 const slot=rows.find(row=>row.id===itemId)?.bag_slot;
 if(slot!==undefined)for(const row of rows.filter(row=>row.bag_slot===slot))row.bag_slot=cell;
}
function frameBox(title,grid,{tabs=null,below=[]}={}){
 const box=el('div','eq-panel eq-right'),scroll=el('div','inv-scroll');
 box.setAttribute('role','group');box.setAttribute('aria-label',title);
 scroll.append(grid);box.append(...(tabs?[tabs]:[]),scroll,...below);
 return box;
}
function pageTabs(label,count,active,pick,dragged){
 const tabs=el('div','inv-tabs');tabs.setAttribute('aria-label',label);
 ['I','II','III','IV','V','VI'].slice(0,count).forEach((name,i)=>{
  const tab=button(name,()=>pick(i+1),'inv-tab'+(active===i+1?' active':''));
  tab.setAttribute('aria-label','Strona '+(i+1));tab.setAttribute('aria-pressed',String(active===i+1));tabs.append(tab);
  tab.ondragenter=e=>{if(!dragged?.())return;e.preventDefault();clearTimeout(tabTimer);tabTimer=setTimeout(()=>pick(i+1,true),650);};
  tab.ondragover=e=>{if(dragged?.())e.preventDefault();};
  tab.ondragleave=()=>clearTimeout(tabTimer);
 });
 return tabs;
}

export function initStoragePanel({api,characterId,cell,bag,side,frame,icon,onChange,onQuest,onClose}){
 const dragged=()=>bag.dragged()??storeDrag;
 let open=null; // {npc,character,data,screen,storePage,pending,message,questId}
 let panel=null,bagWindow=null;
 function close(){
  if(!open)return;
  open=null;bag.back();panel?.remove();bagWindow?.remove();panel=bagWindow=null;hideItemPopups();onClose();
 }
 async function start(npc,{questId=null}={}){
  close();
  const state=open={npc,character:characterId(),data:null,screen:'talk',storePage:1,pending:false,message:'',questId};
  panel=el('div','trader-panel');side.append(panel);render();
  acceptDrop(panel,'warehouse',{dragged,
   view:()=>open===state&&state.screen==='window'?{grid:panel.querySelector('.inv-grid'),rows:state.data.warehouse.items,start:(state.storePage-1)*60,capacity:state.data.warehouse.pages*60}:null,
   drop:(source,target)=>void move(source.from,'warehouse',source.id,target),reject:()=>say('Nie można tu położyć przedmiotu.')});
  try{state.data=await api.storage(state.character,npc.keeperId);}catch(e){state.message=explain(e);}
  if(open===state)render();
 }
 async function act(action,input,after){
  const state=open;if(!state?.data||state.pending)return;
  state.pending=true;state.message='';render();
  try{
   state.data=await api.storageAction(state.character,state.npc.keeperId,action,input);
   after?.(state);
   if(open===state)onChange?.(action,input);
  }catch(e){
   state.message=explain(e);
   try{state.data=await api.storage(state.character,state.npc.keeperId);onChange?.();}catch{}
  }finally{state.pending=false;if(open===state)render();}
 }
 function openWarehouse(state){state.screen='window';state.message='';if(open===state)render();}
 const move=(from,to,itemId,target)=>{
  if(from===to&&target!==null&&open?.data&&!open.pending)moveNow(open.data.warehouse.items,itemId,target);
  return act('move',{from,to,itemId,cell:target});
 };
 function say(text){if(open){open.message=text;render();}}

 // Te same klasy co okno questa, więc rozmowa wygląda jak reszta gry.
 function renderTalk(){
  const {data,npc,screen,questId,message,pending}=open;
  const {warehouse,capsule}=data??{};
  const texts=!data?[message||'Wczytywanie…']
   :screen==='warehouse'?[warehouse.text]
   :screen!=='capsule'?[data.keeper.greeting]
   :capsule.level===null?[capsule.text]
   :['Twoja kapsuła ma '+capsule.slots+' slotów.',capsule.upgradePrice===null?'Jest w pełni ulepszona.':''];
  const box=npcBox(data?.keeper.name??npc.label,texts);
  const note=()=>{if(data&&message){const status=el('p','trader-hint',message);status.setAttribute('aria-live','polite');box.append(status);}};
  const action=(text,onclick,disabled=false,className='world-action')=>{
   const b=button(text,onclick,className);
   // Ogólne odświeżanie gry włącza każdy przycisk bez data-pending="1".
   b.disabled=disabled;b.dataset.pending=disabled?'1':'0';box.append(b);
  };
  const go=next=>()=>{open.screen=next;open.message='';render();};
  const poor=price=>BigInt(data.gold)<BigInt(price);
  const gold=price=>({text:'Złoto',count:BigInt(data.gold).toLocaleString('pl-PL')+'/'+BigInt(price).toLocaleString('pl-PL'),met:!poor(price)});
  if(!data){}
  else if(screen==='warehouse'){
   box.append(npcGoal([gold(warehouse.price)]),npcRewards('Otrzymasz:',[{text:'Dostęp do magazynu na stałe'}]));note();
   action('Zapłać '+coins(warehouse.price),()=>void act('unlock',{price:warehouse.price},openWarehouse),pending||poor(warehouse.price));
  }else if(screen==='capsule'&&capsule.level===null){
   const owned=capsule.ingredient.owned;
   box.append(npcGoal([{text:'Oddaj '+capsule.ingredient.name,count:owned+'/1',met:owned!=='0',icon:icon(capsule.ingredient.image)},gold(capsule.buyPrice)]),
    npcRewards('Otrzymasz:',[{text:'Kapsuła CC — '+capsule.slots+' slotów'}]));note();
   action('Oddaj kapsułę i zapłać',()=>void act('capsule',{price:capsule.buyPrice},state=>{state.screen='talk';state.message='Kapsuła CC jest w twoim ekwipunku.';}),pending||poor(capsule.buyPrice)||owned==='0');
  }else if(screen==='capsule'){
   if(capsule.upgradePrice===null)note();
   else{
    box.append(npcGoal([gold(capsule.upgradePrice)]),npcRewards('Otrzymasz:',[{text:'+'+capsule.slotsPerUpgrade+' slotów w kapsule'}]));note();
    action('Ulepsz za '+coins(capsule.upgradePrice),()=>void act('upgrade',{price:capsule.upgradePrice,level:capsule.level},state=>{state.message='Kapsuła powiększona.';}),pending||poor(capsule.upgradePrice));
   }
  }else{
   note();
   action('Otwórz magazyn',()=>{if(warehouse.paid)openWarehouse(open);else go('warehouse')();},pending);
   action(capsule.level===null?'Przenośne kapsuły':'Ulepsz kapsułę',go('capsule'));
   if(questId)action('Misja',()=>{close();onQuest(questId);});
  }
  if(data&&screen!=='talk')action('← Wróć',go('talk'),false,'world-action secondary');
  else action('Zamknij',close,false,'world-action secondary');
  panel.append(box);
 }
 function renderWindows(){
  const {data,message}=open,pages=data.warehouse.pages,openCells=data.warehouse.openPages*60;
  const grid=()=>storeGrid({cell,rows:data.warehouse.items,page:open.storePage,capacity:pages*60,from:'warehouse',transfer:row=>row.bag_slot<openCells?void move('warehouse','bag',row.id,null):say('Zakładki V i VI odblokujesz w Sklepie Premium.')});
  const shown=grid();
  const gray=()=>shown.classList.toggle('locked',(open.storePage-1)*60>=openCells);gray();
  // W trakcie przeciągania podmienia się tylko pola: źródło musi zostać w oknie, żeby przeciąganie się nie urwało.
  const pick=(n,dragging)=>{
   if(!open||open.storePage===n)return;
   open.storePage=n;
   if(!dragging)return render();
   gray();
   const parked=storeDrag?.node?.parentNode===shown?storeDrag.node:null;
   if(parked)parked.style.cssText+=';position:absolute;left:-9999px;opacity:0';
   shown.replaceChildren(...grid().childNodes,...(parked?[parked]:[]));
   panel.querySelectorAll('.inv-tabs .inv-tab').forEach((tab,i)=>tab.classList.toggle('active',i+1===n));
  };
  const hint=el('p','trader-hint',message||'Przeciągnij rzecz albo kliknij ją dwa razy.');hint.setAttribute('aria-live','polite');
  const actions=el('div','inv-actions');actions.append(button('← Wróć',()=>{open.screen='talk';open.message='';render();}),button('Wyjdź',close));
  const bar=pageTabs('Strony magazynu',pages,open.storePage,pick,dragged);
  [...bar.children].forEach((tab,i)=>{if(i*60>=openCells){tab.classList.add('locked');tab.title='Sklep Premium: Rozszerzenie magazynu';}});
  panel.append(frameBox('Magazyn',shown,{tabs:bar,below:[hint,actions]}));
  if(bagWindow)return;
  bagWindow=el('div','trader-bag trader-inv astral-equipment');frame.append(bagWindow);
  acceptDrop(bagWindow,'bag',{dragged,view:()=>({grid:bagWindow?.querySelector('#items'),rows:bag.rows(),start:bag.start(),capacity:bag.capacity()}),
   drop:(source,target)=>void move(source.from,'bag',source.id,target),reject:()=>say('Nie można tu położyć przedmiotu.')});
  // Dwuklik chowa rzecz; reszta plecaka działa jak zwykle, tylko klik nie zakłada.
  bag.lend(bagWindow,{dblclick:row=>{void move('bag','warehouse',row.id,null);return true;}});
 }
 function render(){
  if(!open||!panel)return;
  hideItemPopups();
  const windows=open.screen==='window';
  panel.className='trader-panel'+(windows?' trader-inv astral-equipment store-panel':'');
  panel.replaceChildren();
  if(windows)return renderWindows();
  bag.back();bagWindow?.remove();bagWindow=null;renderTalk();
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
export function initCapsuleWindow({api,cell,host,bagHost,bag,run}){
 let open=null; // {character,data,message,page}
 let box=null;
 const dragged=()=>bag.dragged()??storeDrag;
 function close(){open=null;box?.remove();box=null;}
 function say(text){if(open){open.message=text;render();}}
 async function move(from,to,itemId,target){
  const state=open;if(!state)return;
  if(from===to&&target!==null&&state.data){moveNow(state.data.items,itemId,target);render();}
  await run(async character=>{
   try{state.data=await api.capsuleMove(character,{from,to,itemId,cell:target});state.message='';}
   catch(e){state.message=explain(e);try{state.data=await api.capsule(character);}catch{}}
  },from!=='capsule'||to!=='capsule');
  if(open===state)render();
 }
 function render(){
  if(!open)return;
  if(!box){
   box=el('div','capsule-window trader-inv astral-equipment');host.append(box);
   acceptDrop(box,'capsule',{dragged,view:()=>open?{grid:box?.querySelector('.inv-grid'),rows:open.data.items,start:((open.page??1)-1)*60,capacity:open.data.slots,locked:open.data.locked}:null,
    drop:(source,target)=>void move(source.from,'capsule',source.id,target),reject:()=>say('Nie można tu położyć przedmiotu.')});
  }
  hideItemPopups();
  const {data,message}=open;
  const page=open.page??1,grid=storeGrid({cell,rows:data.items,page,capacity:data.slots,locked:data.locked,from:'capsule',transfer:row=>void move('capsule','bag',row.id,null)});
  const title=el('p','trader-hint','Kapsuła CC · '+(data.slots-data.locked.length)+' slotów');
  const pages=Math.ceil(data.slots/60),bar=pages>1?pageTabs('Strony kapsuły',pages,page,n=>{if(open&&open.page!==n){open.page=n;render();}},dragged):null;
  const hint=el('p','trader-hint',message||'Przeciągnij rzecz albo kliknij ją dwa razy.');hint.setAttribute('aria-live','polite');
  const actions=el('div','inv-actions');actions.append(button('Zamknij kapsułę',close));
  box.replaceChildren(frameBox('Kapsuła CC',grid,{tabs:bar,below:[title,hint,actions]}));
 }
 // Rzecz z kapsuły upuszczona na plecak.
 // Plecak wędruje też do okna Bulmy, więc nasłuch bierze tylko rzeczy z otwartej kapsuły.
 acceptDrop(bagHost,'bag',{dragged,view:()=>({grid:bagHost.querySelector('#items'),rows:bag.rows(),start:bag.start(),capacity:bag.capacity()}),
  drop:(source,target)=>void move('capsule','bag',source.id,target),reject:()=>say('Nie można tu położyć przedmiotu.'),wanted:drag=>Boolean(open)&&drag.from==='capsule'});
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
