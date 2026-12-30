import {fitsItemRace,fitsEquipmentSet,wornKey,itemCategories} from './item-categories.mjs';
const bagColumns=6,bagPageSize=60;
// Zakładki I–III (pola 0–179) na wszystko poza materiałami, IV–VI (180–359) tylko na materiały.
export const bagSize=360,materialStart=180;
export const isMaterialItem=(definitionId,definition)=>itemCategories(definitionId,definition).includes('materials');
export const bagSection=(material,capacity=bagSize)=>material?[materialStart,capacity]:[0,Math.min(materialStart,capacity)];
export const inBagSection=(cell,material,capacity=bagSize)=>{const [start,end]=bagSection(material,capacity);return cell>=start&&cell<end;};
export const bagSectionText='Zakładki IV–VI są tylko na materiały, a materiały nie mieszczą się w zakładkach I–III.';
const tallTypes=new Set(['bron','zbroja','stroj']);
// Wysokość w kratkach: false = 1, true = 2, wędka 3.
export const isTallItem=slot=>slot==='wedka'?3:tallTypes.has(slot);
const height=tall=>tall===true?2:tall||1;
// Kratki pod kotwicą na tej samej karcie; null, gdy przedmiot wyszedłby poza kartę.
export const lowerCells=(cell,tall)=>{
 const cells=Array.from({length:height(tall)-1},(_,i)=>cell+bagColumns*(i+1));
 return cells.every(c=>Math.floor(c/bagPageSize)===Math.floor(cell/bagPageSize))?cells:null;
};

export function bagOccupancy(items,capacity,excludedId=null){
 const anchors=items.filter(item=>item.id!==excludedId&&Number.isSafeInteger(item.bag_slot)&&item.bag_slot>=0&&item.bag_slot<capacity);
 const used=new Set(anchors.map(item=>item.bag_slot)),covered=new Set();
 for(const item of anchors){
  // A saved item on a lower square keeps its own position.
  for(const bottom of lowerCells(item.bag_slot,isTallItem(item.definition?.slot))??[])if(bottom<capacity&&!used.has(bottom)){used.add(bottom);covered.add(bottom);}
 }
 return {used,covered};
}
export function fitsBag(used,cell,tall,capacity){
 if(!Number.isSafeInteger(cell)||cell<0||cell>=capacity||used.has(cell))return false;
 const below=lowerCells(cell,tall);
 return below!==null&&below.every(bottom=>bottom<capacity&&!used.has(bottom));
}
export function allocateBagCells(used,tall,count,capacity,start=0){
 const slots=[];
 for(let cell=start;cell<capacity&&slots.length<count;cell++){
  if(!fitsBag(used,cell,tall,capacity))continue;
  slots.push(cell);used.add(cell);
  for(const bottom of lowerCells(cell,tall))used.add(bottom);
 }
 return slots;
}
export function placeBagCell(element,index,tall=false){
 element.style.gridColumn=String(index%bagColumns+1);
 element.style.gridRow=String(Math.floor(index/bagColumns)+1)+(tall?' / span '+height(tall):'');
 if(tall)element.classList.add('inv-tall');
 if(tall===3)element.classList.add('inv-tall-3');
}
export function bagPage(items,page,capacity,pageSize=60){
 const maxPage=Math.max(1,Math.ceil(capacity/pageSize));
 const current=Math.max(1,Math.min(maxPage,Number.isSafeInteger(page)?page:1));
 const start=(current-1)*pageSize;
 // Jedno pole = jeden stos: pierwsza sztuka reprezentuje wszystkie, counts trzyma łączną ilość.
 const counts=new Map(),pageItems=[];
 for(const item of items){
  if(!Number.isSafeInteger(item.bag_slot)||item.bag_slot<start||item.bag_slot>=Math.min(capacity,start+pageSize))continue;
  if(!counts.has(item.bag_slot))pageItems.push(item);
  counts.set(item.bag_slot,(counts.get(item.bag_slot)??0n)+BigInt(item.quantity??1));
 }
 return {page:current,maxPage,start,items:pageItems,counts,covered:bagOccupancy(pageItems,capacity).covered};
}
export function canEquip(item,profile,set,slot,items){
 const d=item?.definition;
 return !!(d&&item.bag_slot!==null&&d.stackable===false&&Number(item.quantity)===1&&d.slot===slot&&profile.level>=d.requiredLevel&&fitsItemRace(d,profile.race_id)&&fitsEquipmentSet(item.definition_id,d,set)&&!items.some(i=>i.equipment_slot===wornKey(set,slot)));
}

// Co odświeżyć po udanej akcji magazynu: 'none', 'inventory' albo 'full'.
// Przestawienie rzeczy w samym magazynie zmienia tylko jego okno, które dostało już nowy stan z serwera.
// Przeniesienie między magazynem a plecakiem zmienia tylko plecak, a płatne akcje (odblokowanie, kapsuła, ulepszenie) całą grę.
export function storageRefresh(action,input){
 if(action==='move'&&input)return input.from==='warehouse'&&input.to==='warehouse'?'none':'inventory';
 return 'full';
}

// Okno zasłania resztę gry: dopóki jest otwarte, pełne odświeżenie czeka, a po zamknięciu idzie raz.
// request() zgłasza zmianę, flush() woła się przy zamknięciu okna.
export function deferredRefresh({covered,refresh}){
 let due=false;
 const flush=()=>{if(due&&!covered()){due=false;void refresh();}};
 return {request(){due=true;flush();},flush};
}

// Przeniesienie rzeczy między magazynem a plecakiem zmienia tylko plecak, więc pobieramy ekwipunek
// i katalog misji (serwer liczy z plecaka postęp i możliwość oddania).
// current() oddaje {character,version,view,world}; wynik spóźniony wobec nowszego stanu przepada.
export function bagReloader({api,current,apply}){
 let latest=0;
 return async function(){
  const before=current();if(!before.character||!before.view)return;
  const request=++latest;
  const [inventory,quests]=await Promise.all([api.inventory(before.character),before.world?.available?api.questCatalog(before.character):null]);
  const now=current();
  if(request!==latest||now.version!==before.version||now.character!==before.character||!now.view)return;
  apply(inventory,quests?quests.catalog??[]:null);
 };
}
