import {displayNumber} from './display-number.mjs';
import {bagPage,bagOccupancy,fitsBag,isTallItem,isMaterialItem,inBagSection} from '/inventory-view.mjs';
import {confirmClick} from '/confirm-click.mjs';
import {WISH_ID,createWishWindow,statDefs} from '/wish.mjs';
import {bindTooltip,hideItemPopups,positionPopup,setDragging,itemArtMarkup,artSource} from '/legacy-ui.mjs';
import {setItemDragImage} from '/drag-image.mjs';
// Dymki przedmiotów jak w main: plecak, kapsuła i wynik; poziom postaci pochodzi z rodzica.
let characterLevel=1;
const tooltipCtx=()=>({level:characterLevel});
const rowById=itemId=>(inventory?.items??[]).find(row=>row.id===itemId);
function bindItemTooltips(host){
  for(const cell of host.querySelectorAll('[data-item]'))bindTooltip(cell,rowById(cell.dataset.item),tooltipCtx);
  for(const target of host.querySelectorAll('#upgradeTarget,#forgeTarget'))if(selectedId)bindTooltip(target,rowById(selectedId),tooltipCtx);
}
// Dymek progów Kowalstwa (dbiSmithCheckpointTip w main).
function bindCheckpointTips(host,level){
  let tip=host.querySelector('#dbiSmithCheckpointTip');
  if(!tip){tip=document.createElement('div');tip.id='dbiSmithCheckpointTip';tip.className='item-tooltip';tip.setAttribute('role','tooltip');tip.style.maxWidth='calc(100vw - 16px)';tip.hidden=true;host.append(tip);}
  for(const button of host.querySelectorAll('[data-smith-checkpoint]')){
    const show=()=>{const r=button.getBoundingClientRect(),earned=level>=Number(button.dataset.smithCheckpoint);
      tip.innerHTML='';const name=document.createElement('div'),stats=document.createElement('div');name.className='tip-name';stats.className='tip-stats';
      name.textContent='Poziom '+button.dataset.smithCheckpoint+' · '+(earned?'Zdobyty':'Do zdobycia');stats.textContent=button.dataset.label;tip.append(name,stats);
      tip.hidden=false;positionPopup(tip,r.left,r.bottom);};
    const hide=()=>{tip.hidden=true;};
    button.addEventListener('mouseenter',show);button.addEventListener('mouseleave',hide);button.addEventListener('focus',show);button.addEventListener('blur',hide);
    button.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});
  }
}
// Ekrany Ulepszanie i Kowalstwo w układzie z gałęzi main. Logika operacji (operationId,
// oczekujące próby, odzyskiwanie wyniku) pochodzi z Engine v3 i działa na serwerze.
const find = id => document.getElementById(id);
const login = find('login');
const character = find('character');
const operation = find('operation');
const status = find('status');
const errors = {
  unauthorized: 'Sesja wygasła. Zaloguj się ponownie.',
  invalid_credentials: 'Sprawdź login i hasło.',
  insufficient_gold: 'Brakuje złota.',
  insufficient_materials: 'Brakuje materiałów.',
  quote_changed: 'Warunki próby się zmieniły. Sprawdź nowy koszt.',
  craft_pending: 'Odbierz lub odrzuć wcześniej wytworzony przedmiot.',
  inventory_full: 'Zrób miejsce w ekwipunku. Przedmiot nadal czeka na odbiór.',
  upgrade_unavailable: 'Ulepszanie tego przedmiotu jest niedostępne.',
  wish_not_needed: 'Ten przedmiot nie może się spalić, więc Smocze Życzenie nie jest potrzebne.',
  not_found: 'Postać lub przedmiot są niedostępne.',
  operation_conflict: 'Identyfikator operacji został już użyty dla innej próby.',
  rate_limited: 'Odczekaj minutę przed następną próbą logowania.'
};
const qualityNames = {common:'Pospolity',uncommon:'Zwyczajny',rare:'Rzadki',epic:'Epicki',legendary:'Legendarny',mythic:'Mityczny'};
const qualityOrder = ['common','uncommon','rare','epic','legendary','mythic'];
const craftTypeNames = {chi:'Chi',symbol:'Symbol',stroj:'Strój treningowy',esencja:'Esencja',scouter:'Scouter',bron:'Broń',opaska:'Opaska',kolczyki:'Kolczyki',naszyjnik:'Naszyjnik',zbroja:'Zbroja',rekawice:'Rękawice',pas:'Pas',pierscien:'Pierścień',buty:'Buty',energia:'Energia Ki'};
const raceNames = {saiyan:'Saiyan',human:'Ziemianin',earthling:'Ziemianin',namekian:'Nameczanin',majin:'Majin',frost:'Demon Mrozu'};

let token, view, pending, busy = false, embedded = false, sharedRequest = null;
let inventory = null, inventoryTab = 0, inventoryCharacter = null;
function smithTargetArt(entry,visual){
  const row=rowById(entry.id);
  return itemArtMarkup({...row,quality_id:visual?.quality??entry.qualityId,
    upgrade_level:visual?.level??entry.level,definition:{...row?.definition,image:visual?.image??entry.image,name:entry.name}});
}
let smithVisual = null, upgradeMessage = '', forgeMessage = '', craftFilter = {type:'',level:'',recipe:''};
const endpoint = () => '/api/v1/characters/' + character.value + '/' + operation.value;
const currencyNames={gold:'Złoto',dragon_coin:'Smocze Monety',zeni:'Zeni'};
const currencyName=quote=>currencyNames[quote?.currency??'gold'];
const balanceOf=quote=>BigInt(view?.balances?.[quote?.currency??'gold']??view?.gold??'0');
const qualityMode = () => operation.value === 'quality';
const craftMode = () => operation.value === 'crafting';
const upgradeMode = () => operation.value === 'upgrades';
let selectedId = '';
const selection = () => craftMode() ? (view?.recipes ?? []).find(r => r.id === craftFilter.recipe) : view?.items?.find(entry => entry.id === selectedId);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

async function request(path, method = 'GET', data) {
  if(embedded){try{return await sharedRequest(path,method,data);}catch(e){throw Object.assign(Error(errors[e.message]??e.message),{status:e.status});}}
  const headers = token ? {Authorization: 'Bearer ' + token} : {};
  if (data) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, {method, headers, body: data ? JSON.stringify(data) : undefined});
  const payload = await response.json();
  if (!response.ok) throw Object.assign(Error(errors[payload.error] ?? 'Serwer nie mógł wykonać operacji.'), {status: response.status});
  return payload;
}

const itemArt = path => { const src=artSource(path); return src?`<img class="dbi-item-image" src="${esc(src)}" alt="" draggable="false">`:''; };
const qualityIndex = id => Math.max(0, qualityOrder.indexOf(id));

function statRows(current,next,rowClass){
  if(!current)return '';
  const num=(obj,key)=>Number.isFinite(Number(obj?.[key]))?Number(obj[key]):0;
  const display=(obj,keys,unit)=>{
    if(!obj)return '—';
    if(unit==='range')return '+'+displayNumber(num(obj,keys[0]))+'–'+displayNumber(num(obj,keys[1]));
    const key=keys.find(k=>num(current,k)!==0||num(next,k)!==0)||keys[0];
    return (num(obj,key)>=0?'+':'')+(unit==='%'?num(obj,key).toLocaleString('pl-PL')+'%':displayNumber(num(obj,key)));
  };
  const rows=[];
  for(const [label,keys,unit] of statDefs){
    if(!keys.some(key=>num(current,key)!==0||num(next,key)!==0))continue;
    if(label==='Atak'&&(num(current,'attackMin')||num(current,'attackMax')))continue;
    if(label==='Atak technik'&&(num(current,'techniqueAttackMin')||num(current,'techniqueAttackMax')))continue;
    rows.push(rowClass==='upgrade'
      ?`<div class="dbi-upgrade-stat-row"><span class="dbi-upgrade-stat-name">${esc(label)}</span><span class="dbi-upgrade-stat-before">${esc(display(current,keys,unit))}</span><span class="dbi-upgrade-stat-arrow" aria-hidden="true">»</span><strong class="dbi-upgrade-stat-after">${esc(display(next,keys,unit))}</strong></div>`
      :`<div class="dbi-forge-stat"><span>${esc(label)}</span><b>${esc(display(current,keys,unit))}</b><i aria-hidden="true">»</i><strong>${esc(display(next,keys,unit))}</strong></div>`);
  }
  return rows.join('');
}

// ---------- Plecak: 6 zakładek po 60 pól, jak w głównej wersji gry ----------
function inventoryHtml(eligible){
  const capacity=inventory?.capacity??60;
  const page=bagPage(inventory?.items??[],inventoryTab+1,capacity);
  const bySlot=new Map(page.items.map(row=>[row.bag_slot,row]));
  const cells=[];
  for(let i=0;i<60;i++){
    const position=page.start+i;
    if(page.covered.has(position))continue;
    const row=bySlot.get(position);
    const place=`grid-column:${i%6+1};grid-row:${Math.floor(i/6)+1}`;
    if(!row){cells.push(`<span class="inv-cell inv-empty" data-cell="${i}" style="${place}" aria-label="Puste miejsce"></span>`);continue;}
    const tall=page.covered.has(position+6)&&isTallItem(row.definition?.slot);
    const name=(row.definition?.name??row.definition_id)+(row.upgrade_level?' +'+row.upgrade_level:'');
    const usable=eligible.has(row.id)||row.definition_id===WISH_ID;
    cells.push(`<button type="button" draggable="${!locked()}" data-cell="${i}" class="inv-cell has-item ${tall?'inv-tall':''} quality-${qualityIndex(row.quality_id)}${row.id===selectedId?' selected-upgrade':''}${usable?'':' is-locked'}" data-item="${esc(row.id)}" style="grid-column:${i%6+1};grid-row:${Math.floor(i/6)+1} / span ${tall?2:1}" aria-label="${esc(name+' · '+(qualityNames[row.quality_id]??row.quality_id))}" title="${esc(name+' · '+(qualityNames[row.quality_id]??row.quality_id))}"><span class="${tall?'':'dbi-inventory-full-art'}">${itemArtMarkup(row)}</span>${page.counts.get(position)>1n?`<b class="dbi-stack-count">×${page.counts.get(position)}</b>`:''}</button>`);
  }
  const tabs=['I','II','III','IV','V','VI'].slice(0,Math.max(1,Math.min(6,page.maxPage))).map((label,i)=>`<button type="button" class="inv-tab ${i===inventoryTab?'active':''}" data-tab="${i}">${label}</button>`).join('');
  return {tabs,grid:cells.join('')};
}
// Plecak zostaje na ekranie między przerysowaniami: poprawiamy tylko to, co się zmieniło, więc ikony nie mrugają.
function morph(from,to){
  if(from.nodeName!==to.nodeName){from.replaceWith(to);return;}
  if(from.nodeType!==1){if(from.nodeValue!==to.nodeValue)from.nodeValue=to.nodeValue;return;}
  for(const {name} of [...from.attributes])if(!to.hasAttribute(name))from.removeAttribute(name);
  for(const {name,value} of to.attributes)if(from.getAttribute(name)!==value)from.setAttribute(name,value);
  // Węzły z to są przenoszone, więc listę i długość bierzemy przed zmianami.
  const old=[...from.childNodes],next=[...to.childNodes];
  next.forEach((node,i)=>old[i]?morph(old[i],node):from.append(node));
  for(const extra of old.slice(next.length))extra.remove();
}
function renderKeeping(host,selector,html){
  const kept=host.querySelector(selector);
  host.innerHTML=html;
  if(!kept)return;
  const fresh=host.querySelector(selector),next=fresh.cloneNode(true);
  fresh.replaceWith(kept);morph(kept,next);
}
const locked = () => busy || Boolean(pending);
// Wygląd (jak w main) nie zmienia się w trakcie akcji; wyszarzamy tylko, gdy wynik nie dotarł.
const lost = () => Boolean(pending) && !busy;
// Smocze Życzenie: przeciągnięte na przedmiot PvP w plecaku kowala (Ulepszanie i Kowalstwo) chroni go przed spaleniem.
const wishWindow=createWishWindow();
let wishDrag=null;
// Odpowiedź /upgrades dla dymka. W Ulepszaniu to ten sam odczyt, z którego powstaje widok; w Kowalstwie pierwszy
// odczyt po zmianie plecaka. refresh() i run() ją kasują, więc po akcji dymek nie pokaże starych liczb.
let wishRead=null;
async function loadWishTargets(){
  wishDrag={list:null};
  const read=wishRead??=request('/api/v1/characters/'+character.value+'/upgrades');
  try{const data=await read;if(wishDrag)wishDrag={list:new Map(data.items.map(entry=>[entry.id,entry])),gold:data.gold,wishes:data.wishes};}catch{if(wishRead===read)wishRead=null;}
}
function applyWish(entry){
  run(async()=>{
    const operationId=crypto.randomUUID();
    let message;
    try{
      const result=await request('/api/v1/characters/'+character.value+'/upgrades','POST',{itemId:entry.id,operationId,expectedQuote:entry.quoteKey,useWish:true});
      message=result.success?entry.name+': ulepszenie udane, poziom +'+result.level+'. Zużyto Smocze Życzenie.':entry.name+': ulepszenie się nie udało, ale przedmiot jest bezpieczny. Zużyto Smocze Życzenie, materiały i złoto.';
    }catch(error){
      message=error.status?error.message:'Brak odpowiedzi serwera. Spróbuj ponownie.';
      if(error.status===409)await refresh();
    }
    view=undefined;
    try{await refresh();}catch{if(!view)view={items:[],gold:'0'};}
    if(upgradeMode())upgradeMessage=message;else forgeMessage=message;
    if(embedded)window.parent.postMessage({type:'dbo-smith-changed'},location.origin);
  });
}
// Układanie plecaka (jak w Postać → Ekwipunek): przeciągnięcie na wolne pole przesuwa przedmiot, także nieulepszalny.
let bagDrag=null,tabTimer=null;
function endBagDrag(){bagDrag=null;clearTimeout(tabTimer);tabTimer=null;for(const x of document.querySelectorAll('.inv-drop-preview'))x.hidden=true;for(const x of document.querySelectorAll('.tab-loading'))x.classList.remove('tab-loading');}
// Gdy przeciągany węzeł zniknie przy zmianie karty, przeglądarka może nie wysłać dragend; ruch wskaźnika po upuszczeniu kończy przeciąganie.
window.addEventListener('dragend',endBagDrag,true);
window.addEventListener('drop',()=>setTimeout(endBagDrag),true);
window.addEventListener('pointermove',()=>{if(bagDrag)endBagDrag();},true);
function bagDestination(event,grid){
  const box=grid.getBoundingClientRect(),style=getComputedStyle(grid);
  const cols=style.gridTemplateColumns.split(' ').map(parseFloat),rows=style.gridTemplateRows.split(' ').map(parseFloat);
  const gap=parseFloat(style.columnGap)||4,rowGap=parseFloat(style.rowGap)||4,stepX=cols[0]+gap,stepY=rows[0]+rowGap;
  const tall=isTallItem(rowById(bagDrag.itemId)?.definition?.slot);
  const col=Math.max(0,Math.min(5,Math.round((event.clientX-box.left-bagDrag.offset.x)/stepX)));
  const row=Math.max(0,Math.min(tall?8:9,Math.round((event.clientY-box.top-bagDrag.offset.y)/stepY)));
  return {cell:row*6+col,col,row,tall,stepX,stepY,width:cols[0],height:rows[0],rowGap};
}
function bagCellFits(cell,tall){
  const start=inventoryTab*60,dragged=rowById(bagDrag.itemId),capacity=inventory?.capacity??60;
  const {used}=bagOccupancy((inventory?.items??[]).filter(i=>Number.isSafeInteger(i.bag_slot)&&i.bag_slot>=start&&i.bag_slot<start+60&&i.bag_slot!==dragged?.bag_slot),capacity);
  return cell>=0&&cell<60&&(!tall||cell<54)&&inBagSection(start+cell,isMaterialItem(dragged?.definition_id,dragged?.definition),capacity)&&fitsBag(used,start+cell,tall,capacity);
}
function bindBagMove(grid,setMessage){
  if(!grid)return;
  const preview=()=>grid.querySelector('.inv-drop-preview')??grid.appendChild(Object.assign(document.createElement('div'),{className:'inv-drop-preview',hidden:true}));
  const overWishTarget=event=>bagDrag?.wish&&event.target.closest?.('.inv-cell.has-item');
  grid.ondragover=event=>{
    if(!bagDrag||locked())return;
    if(overWishTarget(event)){preview().hidden=true;return;}
    event.preventDefault();event.dataTransfer.dropEffect='move';
    const d=bagDestination(event,grid),ok=bagCellFits(d.cell,d.tall),box=preview();
    box.hidden=false;box.classList.toggle('invalid',!ok);
    Object.assign(box.style,{left:d.col*d.stepX+'px',top:d.row*d.stepY+'px',width:d.width+'px',height:(d.height*(d.tall?2:1)+d.rowGap*(d.tall?1:0))+'px'});
  };
  grid.ondragleave=event=>{if(!grid.contains(event.relatedTarget))preview().hidden=true;};
  grid.ondrop=event=>{
    if(!bagDrag||locked()||overWishTarget(event))return;
    event.preventDefault();
    const drag=bagDrag,d=bagDestination(event,grid);preview().hidden=true;
    if(!bagCellFits(d.cell,d.tall)){setMessage('Nie można umieścić przedmiotu tutaj. Wymagane są wolne kratki.');return;}
    const slot=inventoryTab*60+d.cell;
    if(rowById(drag.itemId)?.bag_slot===slot)return;
    run(async()=>{
      await request('/api/v1/characters/'+character.value+'/inventory','POST',{action:'move',itemId:drag.itemId,destination:slot});
      const note='Przesunięto przedmiot na kartę '+(inventoryTab+1)+'.';
      if(upgradeMode())upgradeMessage=note;else forgeMessage=note;
      await refresh();
      if(embedded)window.parent.postMessage({type:'dbo-smith-changed'},location.origin);
    });
  };
}
function bindInventory(host,pick,setMessage){
  const clearTab=()=>{clearTimeout(tabTimer);tabTimer=null;for(const x of host.querySelectorAll('.tab-loading'))x.classList.remove('tab-loading');};
  for(const tab of host.querySelectorAll('[data-tab]')){
    tab.onclick=()=>{if(locked())return;inventoryTab=Number(tab.dataset.tab);render();};
    // Najechanie przeciąganym przedmiotem na kartę przełącza ją po chwili, jak w ekwipunku.
    tab.ondragenter=event=>{if(!bagDrag||Number(tab.dataset.tab)===inventoryTab)return;event.preventDefault();clearTab();tab.classList.add('tab-loading');tabTimer=setTimeout(()=>{clearTab();inventoryTab=Number(tab.dataset.tab);render();},650);};
    tab.ondragover=event=>{if(!bagDrag)return;event.preventDefault();event.dataTransfer.dropEffect='move';};
    tab.ondragleave=event=>{if(!tab.contains(event.relatedTarget))clearTab();};
    tab.ondrop=event=>{if(!bagDrag)return;event.preventDefault();clearTab();};
  }
  bindBagMove(host.querySelector('.inv-grid'),setMessage);
  for(const cell of host.querySelectorAll('[data-item]')){
    const itemId=cell.dataset.item;
    cell.ondblclick=()=>{if(!locked())pick(itemId);};
    const isWish=rowById(itemId)?.definition_id===WISH_ID;
    cell.ondragstart=event=>{
      if(locked()){event.preventDefault();return;}
      const box=cell.getBoundingClientRect();
      bagDrag={itemId,wish:isWish,offset:{x:event.clientX-box.left,y:event.clientY-box.top}};
      setDragging(true);event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('application/x-dbo-item',itemId);setItemDragImage(event,cell);
      if(isWish){event.dataTransfer.setData('application/x-dbo-wish',itemId);void loadWishTargets();}
      else if(!cell.classList.contains('is-locked'))event.dataTransfer.setData('application/x-dbo-smith',itemId);
    };
    cell.ondragend=()=>{endBagDrag();setDragging(false);wishWindow.hide();wishDrag=null;for(const mark of host.querySelectorAll('[data-reinforcement-target]'))delete mark.dataset.reinforcementTarget;};
    cell.ondragover=event=>{
      if(!wishDrag||isWish||!event.dataTransfer.types.includes('application/x-dbo-wish'))return;
      event.preventDefault();
      const entry=wishDrag.list?.get(itemId);
      if(cell.dataset.wishShown!==itemId||!document.getElementById('wishWindow')){
        for(const other of host.querySelectorAll('[data-wish-shown]'))delete other.dataset.wishShown;
        cell.dataset.wishShown=itemId;
        if(entry)wishWindow.open(entry,{gold:wishDrag.gold,wishes:wishDrag.wishes,anchor:cell});else wishWindow.hide();
      }
    };
    cell.ondragleave=()=>{delete cell.dataset.wishShown;wishWindow.hide();};
    cell.ondrop=event=>{
      if(!wishDrag||isWish||!event.dataTransfer.types.includes('application/x-dbo-wish'))return;
      event.preventDefault();wishWindow.hide();
      const entry=wishDrag.list?.get(itemId);
      if(entry?.pvp&&!locked())applyWish(entry);
    };
  }
  for(const button of host.querySelectorAll('.inv-actions button'))button.onclick=()=>setMessage((button.dataset.upgradeAction??button.dataset.smithAction)+' — opcja do późniejszego wdrożenia.');
}
function bindDropTarget(target,pick){
  if(!target)return;
  target.ondragover=event=>{if(!locked()&&event.dataTransfer.types.includes('application/x-dbo-smith')){event.preventDefault();target.classList.add('drop-target');}};
  target.ondragleave=()=>target.classList.remove('drop-target');
  target.ondrop=event=>{event.preventDefault();target.classList.remove('drop-target');const itemId=event.dataTransfer.getData('application/x-dbo-smith');if(itemId&&!locked())pick(itemId);};
}
function pickItem(itemId){
  const entry=view?.items?.find(row=>row.id===itemId);
  smithVisual=null;
  if(!entry){
    const message=upgradeMode()?'Tego przedmiotu nie można teraz ulepszyć.':'Jakości tego przedmiotu nie można podnieść.';
    if(upgradeMode())upgradeMessage=message;else forgeMessage=message;
    render();return;
  }
  selectedId=itemId;upgradeMessage=forgeMessage='';render();
}

// ---------- Ulepszanie ----------
function renderUpgrade(){
  const host=find('upgradeView'),entry=selection();
  const quote=entry?.quote,reforge=Boolean(entry?.targetName);
  const level=Number(entry?.level??0);
  const rank=entry?'+'+level+' » '+(reforge?'+0':'+'+(level+1)):'—';
  const enoughGold=!entry||balanceOf(quote)>=BigInt(quote.gold);
  const materials=entry?.materials??[];
  const ready=!lost()&&entry&&view?.smithRank&&enoughGold&&materials.every(m=>BigInt(m.available)>=BigInt(m.count));
  const visual=smithVisual?.operation==='upgrades'?smithVisual:null;
  const cards=(materials.length?materials:[{name:'Smoczy pył',image:'assets/items/pyl-smoczych-kul.png',count:null,available:null}]).map(m=>m);
  while(cards.length<3)cards.push(null);
  const materialHtml=cards.map((m,index)=>m
    ?`<div class="dbi-upgrade-mat-tile${index===0?' dbi-upgrade-dust':' dbi-material-slot'}" title="${esc(m.name)}${m.count===null?'':': '+esc(m.available)+' / '+esc(m.count)}">${m.name?.endsWith(" +")?itemArtMarkup({slot:"materiał",name:m.name,image:m.image}):itemArt(m.image)||'<span class="dbi-upgrade-mat-no-icon" aria-hidden="true">✧</span>'}<span class="dbi-upgrade-mat-meta"><b>${esc(m.name)}</b><small class="${m.count!==null&&BigInt(m.available)<BigInt(m.count)?'is-missing':''}">${m.count===null?'—':esc(displayNumber(BigInt(m.available)))+' / '+esc(displayNumber(BigInt(m.count)))}</small></span></div>`
    :`<div class="dbi-upgrade-mat-tile dbi-upgrade-mat-blank" aria-label="Dodatkowy materiał nie jest wymagany"><span class="dbi-upgrade-mat-no-icon" aria-hidden="true">—</span><span class="dbi-upgrade-mat-meta"><b>Nie wymagany</b><small>—</small></span></div>`).join('');
  const chance=quote?Math.max(0,Math.min(100,Number(quote.chance))):0;
  const success=visual?.result==='success';
  const stats=entry?(reforge
      ?`<div class="dbi-reforge-result">${itemArt(entry.targetImage)}<p><strong>${esc(entry.targetName)} +0</strong><small>Przekucie na nowy przedmiot</small></p></div>`
      :(statRows(entry.preview?.current,entry.preview?.next,'upgrade')||'<div class="dbi-upgrade-params-empty">Ten przedmiot nie ma przypisanych bonusów bazowych.</div>'))
    :'<div class="dbi-upgrade-params-empty">Włóż przedmiot, aby zobaczyć jego bazowe bonusy.</div>';
  const title=!view?.smithRank?'Wymaga Podstawowego Kowalstwa':!enoughGold?'Brakuje: '+currencyName(quote):!ready&&entry?'Brakuje wymaganych materiałów':reforge?'Przekuj na '+entry.targetName+' +0':'Ulepsz przedmiot';
  const message=lost()?'Wynik próby nie dotarł. Kliknij ponownie, aby go sprawdzić.':visual?.result==='pending'?'Trwa ulepszanie…':upgradeMessage||'Wybierz wyposażenie dwuklikiem albo przeciągnij je do kapsuły.';
  const bag=inventoryHtml(new Set((view?.items??[]).map(row=>row.id)));
  host.className='dbi-upgrade'+(success?' dbi-upgrade-success':'')+(visual?.result==='pending'?' dbi-upgrade-working':'');
  renderKeeping(host,'.dbi-upgrade-inv',`<h2>Ulepszanie</h2><hr><div class="dbi-upgrade-layout">
 <div class="dbi-upgrade-work">
  <div class="dbi-upgrade-main">
   <div class="dbi-upgrade-target">
    <div class="dbi-upgrade-slot${entry?' occupied':''}" id="upgradeTarget" title="Przeciągnij przedmiot, użyj dwukliku lub kliknij włożony przedmiot, aby go wyjąć">
     ${entry?`<span class="dbi-upgrade-float">${smithTargetArt(entry,visual)}</span>`:'<span class="dbi-upgrade-empty">Włóż przedmiot</span>'}
     <span class="dbi-upgrade-rank" aria-hidden="true">${esc(rank)}</span>
    </div>
    ${entry?`<strong class="dbi-upgrade-item-name">${esc(visual?.name??entry.name)}</strong>`:'<strong class="dbi-upgrade-item-name dbi-upgrade-item-name-empty">Wybierz wyposażenie</strong>'}
   </div>
   <div class="dbi-upgrade-info">
    <section class="dbi-upgrade-card dbi-upgrade-params">
     <h3><span>Parametry</span></h3>
     <div class="dbi-upgrade-params-levels"><span>Bonusy bazowe przedmiotu</span><strong>${esc(rank)}</strong></div>
     <div class="dbi-upgrade-stat-list">${stats}</div>
    </section>
    <section class="dbi-upgrade-card dbi-upgrade-chance">
     <h3><span>Szansa powodzenia</span><strong>${quote?esc(displayNumber(quote.chance))+'%':'—'}</strong></h3>
     <div class="dbi-upgrade-progress" role="meter" aria-label="Szansa powodzenia" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${displayNumber(chance)}"><span style="width:${chance}%"></span></div>
    </section>
    <section class="dbi-upgrade-card dbi-upgrade-cost">
     <h3><span>Koszt ulepszenia</span></h3>
     <div class="dbi-upgrade-cost-row"><span><img src="/engine-art/ui/gold.png" alt=""> ${esc(currencyName(quote))}</span><strong style="${enoughGold?'':'color:#ffad96!important'}">${quote&&BigInt(quote.gold)>0n?esc(displayNumber(BigInt(quote.gold)))+(enoughGold?'':' · Za mało środków'):'Nie jest wymagane'}</strong></div>
    </section>
    <section class="dbi-upgrade-card dbi-upgrade-materials-card">
     <h3><span>Wymagane materiały</span></h3>
     <div class="dbi-upgrade-material-list${cards.length>3?' dbi-upgrade-four-materials':''}">${materialHtml}</div>
    </section>
   </div>
  </div>
  <button class="dbi-upgrade-action" id="upgradeAction" ${ready||lost()?'':'disabled'} title="${esc(title)}">${lost()?'Sprawdź wynik':visual?.result==='pending'?'Ulepszanie…':reforge?'Przekuj':'Ulepsz'} <span aria-hidden="true">»</span></button>
  <p class="dbi-upgrade-note" role="status" id="upgradeStatus">${esc(message)}</p>
 </div>
 <aside class="dbi-upgrade-inv"><h3>Ekwipunek</h3><div class="inv-tabs">${bag.tabs}</div><div class="inv-scroll"><div class="inv-grid">${bag.grid}</div></div><div class="inv-actions"><button type="button" data-upgrade-action="Sortuj">Sortuj</button><button type="button" data-upgrade-action="Zaznacz">Zaznacz</button><button type="button" data-upgrade-action="Zablokuj">Zablokuj</button></div></aside>
</div>`);
  const setMessage=text=>{upgradeMessage=text;const el=find('upgradeStatus');if(el)el.textContent=text;};
  bindInventory(host.querySelector('.dbi-upgrade-inv'),pickItem,setMessage);
  const target=find('upgradeTarget');bindDropTarget(target,pickItem);
  target.onclick=()=>{if(!locked()&&entry){selectedId='';smithVisual=null;upgradeMessage='Przedmiot wrócił do ekwipunku.';render();}};
  find('upgradeAction').onclick=attempt;
  bindItemTooltips(host);
}

// ---------- Kowalstwo: Kowalstwo (wytwarzanie) i Podnoszenie jakości ----------
function craftOptions(){
  const recipes=view?.recipes??[];
  const types=[...new Set(recipes.flatMap(r=>r.outputSlots??[]))];
  const levels=[...new Set(recipes.filter(r=>!craftFilter.type||r.outputSlots?.includes(craftFilter.type)).map(r=>r.level))].sort((a,b)=>a-b).map(String);
  if(craftFilter.type&&!types.includes(craftFilter.type))craftFilter.type='';
  if(craftFilter.level&&!levels.includes(craftFilter.level))craftFilter.level='';
  const matching=recipes.filter(r=>(!craftFilter.type||r.outputSlots?.includes(craftFilter.type))&&(!craftFilter.level||String(r.level)===craftFilter.level));
  if(craftFilter.recipe&&!matching.some(r=>r.id===craftFilter.recipe))craftFilter.recipe='';
  if(!craftFilter.recipe&&craftFilter.type&&craftFilter.level&&matching.length===1)craftFilter.recipe=matching[0].id;
  return {types,levels,matching};
}
function renderForge(){
  const craft=craftMode(),options=craft?craftOptions():null;
  const host=find('forgeView'),entry=selection();
  const p=view?.profession,visual=smithVisual&&smithVisual.operation===operation.value?smithVisual:null;
  const percent=p?.needed?Number(p.experience)/Number(p.needed)*100:100;
  const crafted=craft?view?.pending:null;
  const quote=craft?entry:entry?.quote;
  const materials=craft?(entry?.materials??[]).map(m=>({...m,name:m.name??m.id})):(entry?.materials??[]);
  const enoughGold=!quote||balanceOf(quote)>=BigInt(quote.gold);
  const ready=!lost()&&quote&&!crafted&&enoughGold&&materials.every(m=>m.available===undefined||BigInt(m.available)>=BigInt(m.count));
  const fxSuccess=!craft&&visual?.result==='success',fxAttempt=!craft&&(visual?.result==='success'||visual?.result==='failure'||visual?.result==='pending');
  const tier=entry?qualityIndex(entry.qualityId):0;
  let side;
  if(craft){
    const {types,levels,matching}=options;
    const select=(key,label,entries,placeholder)=>`<label>${esc(label)}<select data-craft-select="${key}" aria-label="${esc(label)}" ${lost()?'disabled':''}><option value="">${esc(placeholder)}</option>${entries.map(([value,name])=>`<option value="${esc(value)}" ${craftFilter[key]===String(value)?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`;
    side=`<h3><span aria-hidden="true">⚙</span> Wybierz specyfikację</h3>
     <div class="dbi-smith-selects dbi-forge-selects">
      ${select('type','Rodzaj przedmiotu',types.map(t=>[t,craftTypeNames[t]??t]),'Rodzaj przedmiotu')}
      ${select('level','Poziom przedmiotu',levels.map(l=>[l,l]),'Poziom przedmiotu')}
      <label>Dla kogo<select aria-label="Dla kogo" disabled><option>${esc(raceNames[view?.race]??view?.race??'Aktualna postać')}</option></select></label>
      ${matching.length&&(craftFilter.type||craftFilter.level)?select('recipe','Przedmiot',matching.map(r=>[r.id,r.name]),'Wybierz przedmiot'):''}
     </div>
     ${entry?.outputs?.length>1?`<div class="dbi-forge-mode-note">Po udanej próbie: ${entry.outputs.map(name=>esc(name)).join(' lub ')}.</div>`:''}
     <div class="dbi-forge-bonus-prob"><span aria-hidden="true">✦</span> Szansa na większą ilość bonusów <strong>${entry?'0%':'—'}</strong></div>
     ${!matching.length&&craftFilter.type&&craftFilter.level?'<div class="dbi-forge-mode-note">Brak receptury dla tej specyfikacji.</div>':''}`;
  }else{
    const nextTier=entry?.quote?.qualityId?qualityIndex(entry.quote.qualityId):null;
    side=`<h3><span aria-hidden="true">◇</span> Podnoszenie jakości</h3>
     <div class="dbi-forge-quality-name">${entry?esc(entry.name):'Wybierz przedmiot z Ekwipunku'}</div>
     <div class="dbi-forge-quality-steps"><b class="dbi-forge-tier-${entry?tier:'none'}">${entry?esc(qualityNames[entry.qualityId]??entry.qualityId):'—'}</b><span aria-hidden="true">»</span><b class="dbi-forge-tier-${nextTier??'none'}">${nextTier!==null?esc(qualityNames[entry.quote.qualityId]):entry?'MAX':'—'}</b></div>
     <h4>Zmiana parametrów bazowych</h4>
     <div class="dbi-forge-stat-header"><span>Parametr</span><span>Teraz</span><span>»</span><span>Po zmianie</span></div>
     <div class="dbi-forge-stats">${entry?(statRows(entry.preview?.current,entry.preview?.next,'forge')||'<p class="dbi-forge-no-params">Ten przedmiot nie ma przypisanych parametrów bazowych.</p>'):'<p class="dbi-forge-no-params">Wybierz przedmiot z Ekwipunku, aby zobaczyć jego parametry bazowe.</p>'}</div>
     <div class="dbi-forge-quality-note">Podnoszenie jakości dotyczy parametrów bazowych; bonusy specjalne z planów i czipów nie są tutaj doliczane.</div>`;
  }
  const stage=craft
    ?`<div id="forgePreview" class="dbi-smith-preview dbi-forge-item dbi-forge-item-craft">${crafted?`<div class="dbi-forge-item-content">${itemArt(crafted.image)}<span class="dbi-forge-item-caption">${esc(crafted.name)} +0</span></div>`:entry?`<div class="dbi-forge-item-content">${itemArt(entry.image)}<span class="dbi-forge-item-caption">${esc(entry.name)} +0</span></div>`:`<span class="dbi-forge-placeholder">${(view?.recipes??[]).length?'Wybierz specyfikację przedmiotu':'Brak dostępnych receptur'}</span>`}</div>`
    :`<div class="dbi-smith-quality-target dbi-forge-item" id="forgeTarget" title="Dwuklik w ekwipunku lub przeciągnij przedmiot" aria-label="Okienko jakości">${entry?smithTargetArt(entry,visual):'<span class="dbi-forge-placeholder">Włóż przedmiot do kapsuły</span>'}</div>`;
  const slots=Array.from({length:Math.max(3,materials.length)},(_,i)=>materials[i]||null).map(m=>`
     <div class="dbi-forge-material ${m?(m.available===undefined||BigInt(m.available)>=BigInt(m.count)?'is-ready':'is-missing'):'is-empty'}">
      <div class="dbi-smith-slot">${m?(itemArt(m.image)||'<span class="dbi-forge-blank-slot" aria-hidden="true">✧</span>'):'<span class="dbi-forge-blank-slot" aria-hidden="true">+</span>'}</div>
      <span class="dbi-forge-material-name">${m?esc(m.name):'—'}</span>
      <strong class="dbi-forge-material-count">${m?(m.available===undefined?esc(m.count):esc(displayNumber(BigInt(m.available)))+' / '+esc(displayNumber(BigInt(m.count)))):'—'}</strong>
     </div>`).join('');
  const message=lost()?'Wynik próby nie dotarł. Kliknij ponownie, aby go sprawdzić.':forgeMessage||(craft?'':'Kliknij przedmiot dwukrotnie lub przeciągnij go do okienka jakości.');
  const bag=inventoryHtml(new Set(craft?[]:(view?.items??[]).map(row=>row.id)));
  host.className='dbi-smith dbi-forge-v2'+(fxSuccess||(craft&&visual?.result==='success')?' dbi-forge-success':'')+(fxAttempt?' dbi-forge-quality-attempt':'')+(fxSuccess?' dbi-forge-quality-success dbi-forge-result-tier-'+qualityIndex(visual.quality):'');
  host.dataset.smithView=craft?'craft':'quality';
  renderKeeping(host,'.dbi-smith-inventory',`<header class="dbi-smith-header dbi-forge-header"><span class="dbi-smith-anvil" aria-hidden="true">⚒</span><div><h2>Kowalstwo</h2><p>Wytwarzanie przedmiotów i podnoszenie ich jakości</p></div></header>
  <nav class="dbi-forge-tabs" aria-label="Tryb Kowalstwa">
   <button type="button" class="dbi-forge-tab ${craft?'is-active':''}" data-forge-tab="crafting" aria-pressed="${craft}" ${lost()?'disabled':''}><span aria-hidden="true">⚒</span> Kowalstwo</button>
   <button type="button" class="dbi-forge-tab ${!craft?'is-active':''}" data-forge-tab="quality" aria-pressed="${!craft}" ${lost()?'disabled':''}><span aria-hidden="true">◇</span> Podnoszenie jakości</button>
  </nav>
  <section class="dbi-smith-panel dbi-forge-progress" aria-label="Poziom Kowalstwa">
   <div class="dbi-smith-level-line"><span class="dbi-smith-level">⚒ Poziom Kowalstwa: ${esc(p?.level??1)}</span>
    <div class="dbi-smith-milestones">${(view?.checkpoints??[]).map(c=>`<button type="button" data-smith-checkpoint="${esc(c.level)}" data-label="${esc(c.label+': +'+displayNumber(c.bonus)+c.unit)}" class="${p?.level>=c.level?'is-earned':''}" aria-label="Poziom ${esc(c.level)}. ${esc(c.label+': +'+displayNumber(c.bonus)+c.unit)}. ${p?.level>=c.level?'Zdobyty':'Do zdobycia'}">${esc(c.level)}</button>`).join('')}</div></div>
   <div class="dbi-smith-progress-line"><strong>Pasek postępu:</strong><div class="dbi-smith-progress" aria-label="Postęp Kowalstwa"><span style="width:${Math.max(0,Math.min(100,percent))}%"></span><small>${p?.needed?esc(displayNumber(p.experience))+' / '+esc(displayNumber(p.needed))+' ('+displayNumber(percent)+'%)':'Maksymalny poziom'}</small></div></div>
  </section>
  <div class="dbi-smith-main dbi-forge-grid">
   <div class="dbi-smith-work dbi-forge-work">
    <section class="dbi-smith-panel dbi-forge-side" aria-label="Wybierz specyfikację lub podnoszenie jakości">${side}</section>
    <div class="dbi-forge-center">
     <section class="dbi-forge-stage" aria-label="Kapsuła Kowalstwa">
      <div class="dbi-forge-capsule" aria-hidden="true"></div>
      ${fxSuccess?'<span class="dbi-forge-quality-aura" aria-hidden="true"></span>':''}
      ${fxAttempt?'<span class="dbi-forge-hammer-impact" aria-hidden="true"></span><span class="dbi-forge-hammer" aria-hidden="true"></span>':''}
      ${stage}
      <div class="dbi-forge-stage-footer">${!craft&&entry?esc(entry.name):crafted?esc(crafted.name):craft?'Wynik wytwarzania':'Warsztat Kowalstwa'}</div>
     </section>
     <section class="dbi-forge-resources dbi-smith-panel" aria-label="Wymagane materiały i koszt">
      <h3><span aria-hidden="true">⬡</span> Wymagane materiały</h3>
      <div class="dbi-forge-resource-line">
       <div class="dbi-smith-materials dbi-forge-materials">${slots}</div>
       <div class="dbi-forge-costs">
        <div class="dbi-forge-cost"><span>${quote?.currency?'Koszt: '+esc(currencyName(quote)):'Koszt złota'}</span><strong>${quote?esc(displayNumber(BigInt(quote.gold))):'—'}</strong></div>
        <div class="dbi-forge-cost"><span>Szansa powodzenia</span><strong>${quote?esc(displayNumber(quote.chance))+'%':'—'}</strong></div>
       </div>
      </div>
     </section>
     <div class="dbi-forge-actions">
      <button type="button" id="forgeAction" class="dbi-forge-primary ${ready||lost()?'gold-button':'dbi-smith-disabled'}" ${ready||lost()?'':'disabled'}>${lost()?'Sprawdź wynik':craft?'⚒ Wytwórz':'◇ Podnieś jakość'}</button>
      ${crafted?`<div class="dbi-smith-preview-buttons dbi-forge-resolve"><button type="button" id="forgeClaim" class="gold-button" ${lost()?'disabled':''}>Akceptuj</button><button type="button" id="forgeDiscard" class="ghost-button" ${lost()?'disabled':''}>Usuń</button></div>`:''}
      <p class="dbi-smith-status" id="forgeStatus" role="status">${esc(message)}</p>
     </div>
    </div>
   </div>
   <aside class="dbi-smith-inventory dbi-smith-panel dbi-forge-inventory"><h3>▣ Ekwipunek</h3>
    <div class="inv-tabs">${bag.tabs}</div>
    <div class="inv-scroll"><div class="inv-grid">${bag.grid}</div></div>
    <div class="inv-actions"><button type="button" data-smith-action="Sortuj">Sortuj</button><button type="button" data-smith-action="Zaznacz">Zaznacz</button><button type="button" data-smith-action="Zablokuj">Zablokuj</button></div>
   </aside>
  </div>`);
  const setMessage=text=>{forgeMessage=text;const el=find('forgeStatus');if(el)el.textContent=text;};
  bindInventory(host.querySelector('.dbi-smith-inventory'),craft?()=>setMessage('W trybie Kowalstwa wybierz specyfikację po lewej stronie.'):pickItem,setMessage);
  for(const tab of host.querySelectorAll('[data-forge-tab]'))tab.onclick=()=>{if(locked()||operation.value===tab.dataset.forgeTab)return;operation.value=tab.dataset.forgeTab;operation.dispatchEvent(new Event('change'));};
  for(const select of host.querySelectorAll('[data-craft-select]'))select.onchange=()=>{if(locked())return;craftFilter[select.dataset.craftSelect]=select.value;if(select.dataset.craftSelect!=='recipe')craftFilter.recipe='';smithVisual=null;forgeMessage='';render();};
  bindCheckpointTips(host,Number(p?.level??1));
  bindItemTooltips(host);
  const target=find('forgeTarget');
  if(target){bindDropTarget(target,pickItem);target.onclick=()=>{if(!locked()&&entry){selectedId='';smithVisual=null;forgeMessage='Przedmiot wrócił do ekwipunku.';render();}};}
  find('forgeAction').onclick=attempt;
  if(find('forgeClaim'))find('forgeClaim').onclick=()=>resolveCraft('claim');
  if(find('forgeDiscard'))find('forgeDiscard').onclick=()=>resolveCraft('discard');
}

function render(){
  if(!view)return;
  hideItemPopups();
  find('upgradeView').hidden=!upgradeMode();
  find('forgeView').hidden=upgradeMode();
  if(upgradeMode())renderUpgrade();else renderForge();
}

async function refresh() {
  const characterId=character.value;
  if(inventoryCharacter!==characterId){inventoryCharacter=characterId;inventoryTab=0;inventory=null;selectedId='';}
  const read=characterId?request(endpoint()):null;
  wishRead=upgradeMode()?read:null;
  const [next,nextInventory]=characterId?await Promise.all([
    read,
    request('/api/v1/characters/'+characterId+'/inventory')
  ]):[{items:[],gold:'0',smithRank:0},null];
  view=next;
  if(nextInventory)inventory=nextInventory;
  if(!craftMode()&&selectedId&&!view.items.some(row=>row.id===selectedId))selectedId='';
}

function reset() {
  smithVisual=null;token = view = pending = undefined;
  find('smithApp').hidden = true;
  find('standalone').hidden = false;
  login.hidden = false;
  login.reset();
}

function notifySmithState(){if(embedded)window.parent.postMessage({type:'dbo-smith-state',busy,pending:Boolean(pending)},location.origin);}
async function run(action) {
  if (busy) return;
  busy = true;notifySmithState();
  wishRead=null;
  status.textContent = '';
  login.querySelector('button').disabled = true;
  render();
  try { await action(); }
  catch (error) {
    if (error.status === 401 && token) reset();
    if (error.status === 401 && embedded) window.parent.postMessage({type:'dbo-smith-expired'},location.origin);
    const message = error.status ? error.message : 'Brak odpowiedzi serwera. Spróbuj ponownie.';
    if(upgradeMode())upgradeMessage=message;else forgeMessage=message;
    status.textContent = view ? '' : message;
  } finally {
    busy = false;notifySmithState();
    login.querySelector('button').disabled = false;
    render();
  }
}

login.addEventListener('submit', event => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(login));
  run(async () => {
    ({token} = await request('/api/v1/auth/login', 'POST', body));
    login.reset();
    const characters = await request('/api/v1/characters');
    character.replaceChildren(...characters.map(entry => new Option(entry.name, entry.id)));
    await refresh();
    find('standalone').hidden = true;
    find('smithApp').hidden = false;
    if (!characters.length) status.textContent = 'Na tym koncie nie ma jeszcze postaci Engine v3.';
  });
});
const refreshSelection = () => run(async () => {
  smithVisual=null;view = undefined;selectedId='';upgradeMessage=forgeMessage='';
  await refresh();
});
character.addEventListener('change', refreshSelection);
operation.addEventListener('change', refreshSelection);

function attempt(){
  // Przedmiot PvP spłonie przy nieudanej próbie, więc najpierw drugie kliknięcie jako potwierdzenie.
  const chosen=selection();
  if(upgradeMode()&&chosen?.pvp&&!pending&&!confirmClick('Przedmiot PvP spłonie, jeśli ulepszenie się nie uda! Smocze Życzenie go chroni (przeciągnij je na przedmiot). Kliknij jeszcze raz, żeby ryzykować.'))return;
  run(async () => {
    const entry = selection();
    if(!pending&&!entry)return;
    pending ??= {[craftMode()?'recipeId':'itemId']: entry.id, operationId: crypto.randomUUID(), expectedQuote: entry.quoteKey};
    let outcome;
    smithVisual={operation:operation.value,character:character.value,name:entry?.name,image:entry?.image,quality:entry?.qualityId,result:'pending'};render();
    try {
      const animation=(!craftMode()&&!matchMedia('(prefers-reduced-motion: reduce)').matches)?new Promise(resolve=>setTimeout(resolve,1260)):Promise.resolve();
      [outcome]=await Promise.all([request(endpoint(),'POST',pending),animation]);
    } catch (error) {
      smithVisual=null;
      if (error.status && error.status < 500) {
        pending = undefined;
        if (error.status === 409 || error.status === 404) await refresh();
      }
      throw error;
    }
    pending = undefined;
    smithVisual={...smithVisual,level:outcome.level??entry?.level,result:outcome.success?'success':'failure',quality:outcome.success?(outcome.qualityId??entry?.qualityId):entry?.qualityId,name:outcome.name??entry?.name};
    const result = (outcome.success ? craftMode() ? 'Wytworzono: ' + outcome.name + '. Zaakceptuj lub usuń przedmiot.' : qualityMode() ?
      'Nowa jakość: ' + (qualityNames[outcome.qualityId] ?? outcome.qualityId) + '.' :
      'Ulepszenie udane! Poziom +' + outcome.level + '.' :
      outcome.burned ? 'Ulepszenie się nie udało. Przedmiot spłonął.' : 'Próba nieudana. Koszt został pobrany.') +
      (outcome.experienceGained ? ' +' + outcome.experienceGained + ' EXP Kowalstwa.' : '');
    view = undefined;
    try { await refresh(); } catch { if(!view)view={items:[],gold:'0'}; }
    if(upgradeMode())upgradeMessage=result;else forgeMessage=result;
    if(embedded)window.parent.postMessage({type:'dbo-smith-changed'},location.origin);
  });
}
function resolveCraft(action){
  run(async () => {
    await request(endpoint(),'POST',{operationId:view.pending.operationId,action});
    forgeMessage=action==='claim'?'Przedmiot trafił do plecaka.':'Przedmiot usunięty.';
    smithVisual=null;
    await refresh();
    if(embedded)window.parent.postMessage({type:'dbo-smith-changed'},location.origin);
  });
}
find('logout').addEventListener('click', () => run(async () => {
  await request('/api/v1/auth/logout', 'POST');
  reset();
}));

// Embedded mode uses the parent's authenticated transport without exposing the bearer token.
if(new URLSearchParams(location.search).get('embedded')==='1'&&window.parent!==window){
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==window.parent)return;
    if(event.data?.type==='dbo-smith-mode'&&embedded&&!busy&&!pending&&['upgrades','crafting'].includes(event.data.mode)){
      if(event.data.mode==='crafting'&&operation.value==='quality')return;
      operation.value=event.data.mode;operation.dispatchEvent(new Event('change'));return;
    }
    if(event.data?.type==='dbo-smith-refresh'&&embedded&&view&&!busy&&!pending){
      // Cicho: widok zostaje na ekranie do czasu nadejścia świeżych danych.
      void refresh().then(render,()=>{});return;
    }
    if(event.data?.type!=='dbo-smith-connect'||embedded)return;
    const id=event.data.characterId;
    if(typeof id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))return;
    embedded=true;document.documentElement.classList.add('embedded');
    if(Number.isSafeInteger(event.data.level))characterLevel=event.data.level;
    if(['upgrades','crafting'].includes(event.data.mode))operation.value=event.data.mode;
    sharedRequest=(path,method,data)=>window.parent.dboSmithRequest(id,path,method,data);
    find('standalone').hidden=true;
    character.replaceChildren(new Option('Aktualna postać',id));
    find('smithApp').hidden=false;
    void run(refresh);
  });
  window.parent.postMessage({type:'dbo-smith-ready'},location.origin);
}
// Wysokość ramki dopasowana do treści, aby strona przewijała się jak w głównej wersji gry.
if(window.parent!==window)new ResizeObserver(()=>window.parent.postMessage({type:'dbo-smith-height',height:document.documentElement.scrollHeight},location.origin)).observe(document.body);
