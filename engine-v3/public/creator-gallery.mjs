// Galerie z obrazkami dla Panelu Twórcy i kreatora map. Galeria tylko steruje istniejącym
// polem (select albo input z listą), więc logika edytorów zostaje bez zmian.
import {editorArtUrl,renderMapPreview} from '/world-editor-canvas.mjs';
import {itemCategories,itemCategoryLabels} from '/item-categories.mjs';
import {setPickContext} from '/creator-multi.mjs';

export const artUrl=editorArtUrl;
export const defaultPortrait='/engine-art/ui/moby/przeciwnik-domyslny.webp';
// Ta sama reguła nazw plików co portrety w grze (play.mjs).
export function portraitUrl(name){
 const label=name==='Dowódca piętra'?'Dowódca piętra 1':name;
 const key=String(label??'').toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 return key?'/engine-art/ui/moby/'+key+'.webp':defaultPortrait;
}
export const caption=text=>String(text).replace(/\s*\[[^\]]*\]\s*$/,'');

const css=`
.pic-source{position:absolute!important;width:1px!important;height:1px!important;min-height:0!important;opacity:0;pointer-events:none}
.pic-box{margin:6px 0;min-width:0}
.pic-box>summary{cursor:pointer;font-weight:700;color:#ffca79;padding:6px 0}
.pic-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--pic-min,112px),1fr));gap:8px;max-height:var(--pic-height,340px);overflow:auto;padding:3px;align-content:start}
.pic-grid button{display:flex!important;flex-direction:column;align-items:center;justify-content:flex-start;gap:5px;padding:8px 5px!important;min-width:0;text-align:center!important;font-size:12px;line-height:1.25;background:#0f2236!important;border:2px solid #3d5c75!important;border-radius:9px}
.pic-grid button:hover:not(:disabled){border-color:#ffca76!important;background:#16304a!important}
.pic-grid button[aria-pressed=true]{border-color:#ffb14d!important;background:#4a3220!important;box-shadow:0 0 0 2px #ffb14d66}
.pic-grid :is(img,canvas){width:var(--pic-size,72px);height:var(--pic-size,72px);object-fit:contain;flex:none;max-width:100%}
.pic-grid span{overflow-wrap:anywhere}
.pic-grid .pic-none{width:var(--pic-size,72px);height:var(--pic-size,72px);display:grid;place-items:center;font-size:30px;flex:none;opacity:.6}
`;
const pickerCss=`
.item-picker{width:min(940px,96vw);max-height:88vh;overflow:hidden;padding:0;color:#e5edf2;background:#0b1a2a;border:2px solid #b89452;border-radius:12px}
.item-picker::backdrop{background:#000a}
.item-picker>div{display:flex;flex-direction:column;gap:10px;padding:12px;max-height:calc(88vh - 4px);box-sizing:border-box}
/* Nie <header>: edytor map w kreatorze ukrywa wszystkie nagłówki. */
.item-picker .picker-head{display:flex;gap:8px;align-items:center}
.item-picker .picker-head input{flex:1;min-width:0}
.item-picker .picker-head select{max-width:42%}
.item-picker .pic-grid{grid-template-columns:repeat(6,minmax(0,1fr));grid-auto-rows:max-content;max-height:none;flex:1;min-height:0}
.item-picker .picker-head{flex-wrap:wrap}
.item-picker .picker-head .picker-level{flex:0 0 112px;width:112px}
/* Stała wysokość: przy filtrowaniu przyciski okna nie mogą uciekać spod kursora. */
.item-picker.picker-many{height:88vh}
.item-picker.picker-many>div{height:100%}
.item-picker .pic-grid button:disabled{opacity:.45;cursor:default}
.item-picker .picker-foot label{display:flex;flex-direction:column;gap:2px;width:170px;margin:0;font-size:12px}
.item-picker .picker-problem{flex:1;color:#ff9d8a}
.item-picker .picker-confirm{font-weight:700;margin-left:auto}
`;
function installCss(){
 if(document.getElementById('picCss'))return;
 const style=document.createElement('style');style.id='picCss';style.textContent=css+pickerCss;document.head.append(style);
}

export function picture(art,icon='▫'){
 if(art instanceof Node)return art;
 const none=()=>Object.assign(document.createElement('span'),{className:'pic-none',textContent:icon});
 if(!art)return none();
 const img=Object.assign(document.createElement('img'),{alt:'',loading:'lazy'});
 img.onerror=()=>{
  if(art.includes('/ui/moby/')&&!img.src.endsWith(defaultPortrait))img.src=defaultPortrait;else img.replaceWith(none());
 };
 img.src=art;return img;
}

// Wartość ustawiana z kodu nie zgłasza zdarzeń, więc zaznaczenie odświeżamy po każdej akcji.
// Jeden wspólny nasłuch; galerie usunięte z dokumentu wypadają z listy.
const live=new Set();let watching=false;
function watch(){
 if(watching)return;watching=true;
 for(const type of ['click','change'])document.addEventListener(type,()=>setTimeout(()=>{
  for(const entry of live){
   if(entry.box.isConnected)entry.sync();else live.delete(entry);
  }
 }));
}
// Portret postaci: jej własna grafika albo wycinek mapy w miejscu, w którym stoi
// (większość NPC jest namalowana na tle albo rysowana przez grę, bez osobnego pliku).
const portraits=new WeakMap();
export function npcPicture(map,npc){
 if(!map||!npc)return null;
 const canvas=Object.assign(document.createElement('canvas'),{width:96,height:96}),own=editorArtUrl(npc.art);
 if(own){
  const image=new Image();
  image.onload=()=>{
   const [x,y,w,h]=Array.isArray(npc.source)&&npc.source.length===4?npc.source:[0,0,image.naturalWidth,image.naturalHeight];
   const scale=Math.min(96/w,96/h);canvas.getContext('2d').drawImage(image,x,y,w,h,(96-w*scale)/2,(96-h*scale)/2,w*scale,h*scale);
  };
  image.src=own;
 }else{
  const ready=portraits.get(npc);
  if(ready){canvas.getContext('2d').drawImage(ready,0,0);return canvas;}
  const draw=()=>renderMapPreview(canvas,map,{maxWidth:96,redraw:draw,done:()=>portraits.set(npc,canvas),crop:{x:npc.x-48,y:npc.y-66,size:96}});
  draw();
 }
 return canvas;
}
export function questPicture(maps,questId,mapId){
 for(const map of maps){const npc=map.npc?.find(n=>n.questId===questId);if(npc)return npcPicture(map,npc);}
 return editorArtUrl(maps.find(m=>m.id===mapId)?.art);
}

// art(value) zwraca adres obrazka, gotowy element (np. canvas) albo null.
// collapsed: galeria rozwijana pod polem; replace: galeria zastępuje listę.
export function pictureList(control,{art,icon,collapsed=false,replace=false,title='Wybierz z obrazków'}={}){
 installCss();
 const grid=document.createElement('div');grid.className='pic-grid';
 const box=document.createElement(collapsed?'details':'div');box.className='pic-box';
 if(control.id)box.id=control.id+'Pictures';
 if(collapsed)box.append(Object.assign(document.createElement('summary'),{textContent:'🖼 '+title}));
 box.append(grid);
 if(replace){control.classList.add('pic-source');control.tabIndex=-1;}
 const rows=()=>[...(control.list??control).options].filter(o=>o.value!=='');
 const sync=()=>{
  for(const button of grid.children){button.setAttribute('aria-pressed',String(button.dataset.value===control.value));button.disabled=control.disabled;}
 };
 const render=()=>{
  if(collapsed&&!box.open)return;
  const top=grid.scrollTop,focused=grid.contains(document.activeElement)?document.activeElement.dataset.value:null;
  grid.replaceChildren(...rows().map(option=>{
   const name=caption(option.text||option.value);
   const button=document.createElement('button');button.type='button';button.dataset.value=option.value;button.title=option.text||option.value;
   button.append(picture(art?.(option.value),icon),Object.assign(document.createElement('span'),{textContent:name}));
   button.onclick=()=>{
    if(control.value===option.value)return;
    control.value=option.value;
    control.dispatchEvent(new Event('input',{bubbles:true}));control.dispatchEvent(new Event('change',{bubbles:true}));
    sync();
   };
   return button;
  }));
  sync();grid.scrollTop=top;
  if(focused!==null)[...grid.children].find(b=>b.dataset.value===focused)?.focus({preventScroll:true});
 };
 if(collapsed)box.addEventListener('toggle',render);
 const observer=new MutationObserver(records=>records.every(r=>r.type==='attributes')?sync():render());
 observer.observe(control,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
 if(control.list)observer.observe(control.list,{childList:true});
 live.add({box,sync});watch();
 render();
 return box;
}

// Okno wyboru przedmiotu: grafiki po 6 w rzędzie i wyszukiwarka. Przejmuje każde pole
// (select albo input z listą) z przedmiotami, więc formularze zostają bez zmian.
const fold=text=>String(text).toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function itemOptions(control,isItem){
 if(control.matches(':disabled')||!control.matches('select:not([multiple]):not(.pic-source),input[list]')||control.tagName==='SELECT'&&control.size>1)return null;
 const options=[...(control.list??control).options??[]];
 const filled=options.filter(o=>o.value!==''),items=filled.filter(o=>isItem(o.value)).length;
 // Obok przedmiotów bywają najwyżej dwie pozycje specjalne (np. „Bez własnego celu”).
 return items&&filled.length-items<=2?options.filter(o=>o.value!==''||!/^Wybierz/.test(o.text)):null;
}
// isChosen/choose decydują o polu. Wybór wielu przedmiotów naraz robi creator-multi.mjs.
// definition(id) → dane przedmiotu; z nią okno ma listę kategorii (materiały, PvM, PvP, użytkowe, misja, tytuły).
const pickerCategories={...itemCategoryLabels,title:'Tytuły',particle:'Cząsteczki'};
const pickerCategoriesOf=(id,data)=>data?.slot==='tytul'?['title']:data?.slot==='particle'?['particle']:itemCategories(id,data??{});
export function openItemPicker(options,art,{isChosen,choose,definition=null}){
 installCss();
 const dialog=document.createElement('dialog'),body=document.createElement('div'),head=Object.assign(document.createElement('div'),{className:'picker-head'}),grid=document.createElement('div');
 dialog.className='item-picker';grid.className='pic-grid';dialog.setAttribute('aria-label','Wybierz przedmiot');
 const search=Object.assign(document.createElement('input'),{type:'search',placeholder:'Szukaj przedmiotu po nazwie…',autofocus:true});
 search.setAttribute('aria-label','Szukaj przedmiotu');
 const close=Object.assign(document.createElement('button'),{type:'button',textContent:'Zamknij',onclick:()=>dialog.close()});
 const category=document.createElement('select');category.setAttribute('aria-label','Kategoria przedmiotów');
 const tiles=options.map(option=>{
  const button=document.createElement('button');button.type='button';button.dataset.value=option.value;button.title=option.text||option.value;
  button.setAttribute('aria-pressed',String(isChosen(option.value)));
  button.dataset.categories=definition?pickerCategoriesOf(option.value,definition(option.value)).join(' '):'';
  button.append(picture(art(option.value),'📦'),Object.assign(document.createElement('span'),{textContent:caption(option.text||option.value)}));
  button.onclick=()=>{dialog.close();choose(option.value);};
  return button;
 });
 const empty=Object.assign(document.createElement('p'),{textContent:'Nie ma takiego przedmiotu.'});
 if(definition){
  const counts=new Map();for(const t of tiles)for(const c of (t.dataset.categories||'other').split(' '))counts.set(c,(counts.get(c)??0)+1);
  category.append(new Option('Wszystkie kategorie ('+tiles.length+')',''));
  for(const [id,label] of Object.entries({...pickerCategories,other:'Inne'}))if(counts.has(id))category.append(new Option(label+' ('+counts.get(id)+')',id));
 }
 const filter=()=>{
  const query=fold(search.value.trim()),chosen=category.value,found=tiles.filter(t=>fold(t.title+' '+t.dataset.value).includes(query)&&(!chosen||(t.dataset.categories||'other').split(' ').includes(chosen)));
  grid.replaceChildren(...(found.length?found:[empty]));
 };
 search.oninput=filter;category.onchange=filter;
 // Enter wybiera pierwszy wynik.
 search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();grid.querySelector('button')?.click();}};
 head.append(search,...(definition?[category]:[]),close);body.append(head,grid);dialog.append(body);
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 dialog.addEventListener('close',()=>dialog.remove());
 document.body.append(dialog);filter();dialog.showModal();
 grid.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'center'});
}
// snapshot() zwraca {art,definition} oparte o indeks: okno wielu przedmiotów pyta o każdą pozycję katalogu.
export function installItemPicker(isItem,art,definition=null,snapshot=null){
 installCss();
 setPickContext(()=>{
  const look=snapshot?.()??{art,definition};
  return {picture:id=>picture(look.art(id),'📦'),definition:look.definition,labels:{...pickerCategories,other:'Inne'},
   categories:id=>{if(!look.definition)return [];const found=pickerCategoriesOf(id,look.definition(id));return found.length?found:['other'];}};
 });
 const intercept=e=>{
  const control=e.target.closest?.('select,input');
  const options=control&&itemOptions(control,isItem);
  if(!options)return;
  e.preventDefault();openItemPicker(options,art,{definition,isChosen:value=>value===control.value,choose:value=>{
   if(control.value===value)return;
   control.value=value;
   control.dispatchEvent(new Event('input',{bubbles:true}));control.dispatchEvent(new Event('change',{bubbles:true}));
  }});
 };
 document.addEventListener('mousedown',e=>{if(e.button===0)intercept(e);},true);
 document.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'||e.target.tagName==='SELECT'&&['Enter',' ','ArrowUp'].includes(e.key))intercept(e);
 },true);
}
