import {bagPage,placeBagCell} from '/inventory-view.mjs';
const find = id => document.getElementById(id);
const login = find('login');
const character = find('character');
const item = find('item');
const operation = find('operation');
const upgrade = find('upgrade');
const status = find('status');
const errors = {
  unauthorized: 'Sesja wygasła. Zaloguj się ponownie.',
  invalid_credentials: 'Sprawdź login i hasło.',
  insufficient_gold: 'Brakuje złota.',
  insufficient_materials: 'Brakuje materiałów.',
  quote_changed: 'Warunki próby się zmieniły. Sprawdź nowy koszt.',
  craft_pending: 'Odbierz lub odrzuć wcześniej wytworzony przedmiot.',
  inventory_full: 'Brakuje miejsca w plecaku. Przedmiot nadal czeka na odbiór.',
  upgrade_unavailable: 'Ulepszanie tego przedmiotu jest niedostępne.',
  not_found: 'Postać lub przedmiot są niedostępne.',
  plan_unavailable: 'Operacja nie jest już dostępna dla tego przedmiotu.',
  plan_item_unavailable: 'Materiał lub wyposażenie nie jest już dostępne.',
  operation_conflict: 'Identyfikator operacji został już użyty dla innej próby.',
  rate_limited: 'Odczekaj minutę przed następną próbą logowania.'
};
let token, view, pending, busy = false, embedded = false, sharedRequest = null;
const endpoint = () => '/api/v1/characters/' + character.value + '/' + operation.value;
const qualityMode = () => operation.value === 'quality';
const craftMode = () => operation.value === 'crafting';
const planMode = () => operation.value === 'plans';
const planSource = find('plan-source');
const chosenSource = () => view?.sources?.find(s => s.id === planSource.value);
const chosenPlan = () => selection()?.operations?.find(o => o.sourceId === chosenSource()?.definitionId);
function filterPlanTargets(previous = item.value) {
  const source = chosenSource();
  view.items = (view.targets ?? []).filter(t => t.operations.some(o => o.sourceId === source?.definitionId));
  item.replaceChildren(...view.items.map(t => new Option(t.name + ' +' + t.level + ' · ' + (qualityNames[t.qualityId] ?? t.qualityId) + ' · slot ' + (t.bagSlot+1),t.id)));
  if (view.items.some(t=>t.id===previous)) item.value=previous;
}
const qualityNames = {common:'Pospolity',uncommon:'Zwyczajny',rare:'Rzadki',epic:'Epicki',legendary:'Legendarny'};
const selection = () => view?.items?.find(entry => entry.id === item.value);
const number = new Intl.NumberFormat('pl-PL');

async function request(path, method = 'GET', data) {
  if(embedded){try{return await sharedRequest(path,method,data);}catch(e){throw Object.assign(Error(errors[e.message]??e.message),{status:e.status});}}
  const headers = token ? {Authorization: 'Bearer ' + token} : {};
  if (data) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, {method, headers, body: data ? JSON.stringify(data) : undefined});
  const payload = await response.json();
  if (!response.ok) throw Object.assign(Error(errors[payload.error] ?? 'Serwer nie mógł wykonać operacji.'), {status: response.status});
  return payload;
}

function text(tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}


let draggedPlanSource=null;
function clearPlanDrag(){
 draggedPlanSource=null;
 for(const tile of find('plan-target-grid').children){delete tile.dataset.drop;delete tile.dataset.hover;}
 find('plan-drag-hint').textContent='';
}
function renderPlanBoard(){
 clearPlanDrag();
 const board=find('plan-board'),materials=find('plan-material-grid'),targets=find('plan-target-grid');
 board.hidden=!planMode();materials.replaceChildren();targets.replaceChildren();
 if(!planMode()||!view)return;
 const locked=busy||Boolean(pending);
 for(const source of view.sources??[]){
  const tile=text('button',source.name);
  tile.type='button';tile.className='plan-tile';tile.disabled=locked;tile.draggable=!locked;
  tile.setAttribute('aria-pressed',String(source.id===planSource.value));
  tile.append(text('small','× '+source.quantity+' · slot '+(Number(source.bagSlot)+1)));
  tile.onclick=()=>{if(locked)return;planSource.value=source.id;filterPlanTargets();render();};
  tile.addEventListener('dragstart',event=>{
   if(busy||pending||!event.dataTransfer){event.preventDefault();return;}
   draggedPlanSource=source.id;event.dataTransfer.effectAllowed='copy';event.dataTransfer.setData('text/plain',source.id);
   for(const targetTile of targets.children)targetTile.dataset.drop=(view.targets??[]).find(t=>t.id===targetTile.dataset.itemId)?.operations.some(o=>o.sourceId===source.definitionId)?'valid':'invalid';
   find('plan-drag-hint').textContent='Upuść materiał na zielono oznaczonym wyposażeniu.';
  });
  tile.addEventListener('dragend',clearPlanDrag);
  materials.append(tile);
 }
 for(const target of view.targets??[]){
  const tile=text('button',target.name+' +'+target.level);
  tile.type='button';tile.className='plan-tile';tile.disabled=locked;tile.dataset.itemId=target.id;tile.dataset.quality=target.qualityId;
  tile.setAttribute('aria-pressed',String(target.id===item.value));
  tile.append(text('small',(qualityNames[target.qualityId]??target.qualityId)+' · slot '+(Number(target.bagSlot)+1)));
  const compatible=()=>!busy&&!pending&&draggedPlanSource&&(view.sources??[]).find(s=>s.id===draggedPlanSource&&target.operations.some(o=>o.sourceId===s.definitionId));
  tile.onclick=()=>{
   if(locked)return;
   if(!target.operations.some(o=>o.sourceId===chosenSource()?.definitionId)){
    const source=(view.sources??[]).find(s=>target.operations.some(o=>o.sourceId===s.definitionId));if(!source)return;planSource.value=source.id;
   }
   filterPlanTargets(target.id);render();
  };
  tile.addEventListener('dragover',event=>{if(!compatible())return;event.preventDefault();event.dataTransfer.dropEffect='copy';tile.dataset.hover='true';});
  tile.addEventListener('dragleave',()=>{delete tile.dataset.hover;});
  tile.addEventListener('drop',event=>{
   event.preventDefault();
   const source=compatible();
   if(!source||event.dataTransfer?.getData('text/plain')!==source.id){clearPlanDrag();return;}
   const quote=target.operations.find(o=>o.sourceId===source.definitionId);
   clearPlanDrag();planSource.value=source.id;filterPlanTargets(target.id);render();
   if(confirm('Użyć 1 × '+source.name+' na '+target.name+'? Szansa: '+quote.chance+'%. Materiał zostanie zużyty również przy niepowodzeniu.'))upgrade.click();
  });
  targets.append(tile);
 }
}

function smithArt(path){
 if(typeof path!=='string'||!/^assets\/items\/[A-Za-z0-9_.-]+\.(png|webp|jpe?g|gif)$/i.test(path))return null;
 const img=document.createElement('img');img.src='/engine-art/'+path.slice(7);img.alt='';img.onerror=()=>img.remove();return img;
}
const craftTypeNames={chi:'Chi',symbol:'Symbol',stroj:'Strój treningowy',esencja:'Esencja',scouter:'Scouter'};
const craftRaceNames={saiyan:'Saiyan',human:'Ziemianin',earthling:'Ziemianin',namekian:'Nameczanin',majin:'Majin',frost:'Demon mrozu'};
function applyCraftFilters(previous=item.value){
 const recipes=view?.recipes??[];
 const type=find('craftType').value,level=find('craftLevel').value;
 view.items=recipes.filter(r=>(!type||r.outputSlots?.includes(type))&&(!level||String(r.level)===level)).map(r=>({...r,quote:r}));
 item.replaceChildren(...view.items.map(r=>new Option(r.name+' · poz. '+r.level,r.id)));
 if(view.items.some(r=>r.id===previous))item.value=previous;
}
function configureCraftFilters(){
 const recipes=view.recipes??[];
 for(const [key,values,label] of [['craftType',[...new Set(recipes.flatMap(r=>r.outputSlots??[]))],v=>craftTypeNames[v]??v],['craftLevel',[...new Set(recipes.map(r=>r.level))].sort((a,b)=>a-b).map(String),v=>v]]){
  const select=find(key),previous=select.value;select.replaceChildren(new Option('Wszystkie',''),...values.map(v=>new Option(label(v),v)));if(values.includes(previous))select.value=previous;
 }
 find('craftRace').textContent=craftRaceNames[view.race]??view.race??'Aktualna postać';
}
for(const key of ['craftType','craftLevel'])find(key).onchange=()=>{if(!busy&&!pending&&craftMode()&&view){smithVisual=null;applyCraftFilters();render();}};
let smithVisual=null,inventory=null,inventoryPage=1,inventoryCharacter=null;
function renderSmithBag(locked){
 const grid=find('smithItems'),page=bagPage(inventory?.items??[],inventoryPage,inventory?.capacity??60);
 inventoryPage=page.page;
 const bySlot=new Map(page.items.map(row=>[row.bag_slot,row]));
 const eligible=new Map((view?.items??[]).map(row=>[row.id,row]));
 for(let i=0;i<Math.min(60,(inventory?.capacity??60)-page.start);i++){
  const position=page.start+i;
  if(page.covered.has(position))continue;
  const row=bySlot.get(position);
  if(!row){const cell=document.createElement('span');cell.className='smith-bag-tile empty';cell.setAttribute('aria-hidden','true');placeBagCell(cell,i);grid.append(cell);continue;}
  const entry=eligible.get(row.id);
  const title=(row.definition?.name??row.definition_id)+(row.upgrade_level?' +'+row.upgrade_level:'')+' · '+(qualityNames[row.quality_id]??row.quality_id);
  const tile=document.createElement('button');tile.type='button';tile.className='smith-bag-tile';tile.dataset.quality=row.quality_id;
  tile.title=title;tile.setAttribute('aria-label',title);tile.setAttribute('aria-pressed',String(row.id===item.value));tile.disabled=locked||craftMode()||!entry;
  const art=smithArt(row.definition?.image);
  if(art)tile.append(art);else tile.textContent=(row.definition?.name??row.definition_id).slice(0,2);
  if(Number(row.quantity)>1)tile.append(text('small','×'+row.quantity));
  tile.onclick=()=>{smithVisual=null;item.value=row.id;render();};
  placeBagCell(tile,i,page.covered.has(position+6));
  grid.append(tile);
 }
 find('smithBagPage').textContent=page.page+' / '+page.maxPage;
 find('smithBagPrev').disabled=locked||page.page===1;
 find('smithBagNext').disabled=locked||page.page===page.maxPage;
}
find('smithBagPrev').onclick=()=>{inventoryPage--;render();};
find('smithBagNext').onclick=()=>{inventoryPage++;render();};
function quoteGroup(title,body){
 const group=document.createElement('section');group.className='smith-quote-group';group.append(text('h4',title),body);return group;
}
function renderWorkstation(){
 const entry=selection(),locked=busy||Boolean(pending);
 find('smith').dataset.operation=operation.value;
 find('smithHeading').textContent=operation.value==='upgrades'?'Ulepszanie':'Kowalstwo';
 find('smithSubtitle').textContent=operation.value==='upgrades'?'Ulepszanie wyposażenia':operation.value==='plans'?'Dodawanie i zmiana bonusów':'Wytwarzanie przedmiotów i podnoszenie ich jakości';
 find('smithSettingsTitle').textContent=craftMode()?'Wybierz specyfikację':qualityMode()?'Podnoszenie jakości':'Wybierz przedmiot';
 find('smithInventory').hidden=planMode();
 find('smithInventoryTitle').textContent='Ekwipunek';
 find('craftFilters').hidden=!craftMode();for(const key of ['craftType','craftLevel'])find(key).disabled=locked;
 for(const button of find('smithTabs').children){button.disabled=locked;button.setAttribute('aria-pressed',String(button.dataset.operation===operation.value));}
 const p=view?.profession;find('smithLevel').textContent=p?'Poziom kowalstwa: '+p.level:'Profesja kowalstwa';
 find('smithXp').max=p?.needed||1;find('smithXp').value=p?(p.needed?Math.min(p.needed,p.experience):1):0;
 find('smithMilestones').replaceChildren();
 // Checkpoint levels are from the legacy layout; configured levels are provided when available.
 for(const checkpoint of view?.checkpoints??[]){
  const badge=text('button',String(checkpoint.level));badge.type='button';badge.className=p?.level>=checkpoint.level?'earned':'';
  const description=checkpoint.label+': +'+checkpoint.bonus+checkpoint.unit;
  badge.title=description;badge.setAttribute('aria-label','Poziom '+checkpoint.level+' — '+description);
  badge.onclick=()=>{find('smithCheckpointHint').textContent=description;};
  badge.onfocus=()=>{find('smithCheckpointHint').textContent=description;};
  badge.onmouseenter=()=>{find('smithCheckpointHint').textContent=description;};
  find('smithMilestones').append(badge);
 }
 const grid=find('smithItems'),capsule=find('smithCapsule');grid.replaceChildren();capsule.replaceChildren();grid.hidden=planMode();capsule.hidden=planMode();
 if(!planMode()){
  renderSmithBag(locked);
  const visual=smithVisual?.operation===operation.value&&smithVisual?.character===character.value?smithVisual:null;
  capsule.dataset.quality=visual?.quality??entry?.qualityId??'';capsule.dataset.result=visual?.result??'';
  const art=smithArt(visual?.image??entry?.image);if(art)capsule.append(art);
  capsule.append(text('strong',visual?.name??entry?.name??'Wybierz przedmiot lub recepturę'));if(visual?.result==='pending'&&!craftMode()){const hammer=document.createElement('div');hammer.className='smith-hammer';hammer.setAttribute('aria-hidden','true');capsule.append(hammer);}if(visual?.result)capsule.append(text('small',visual.result==='success'?'Powodzenie':visual.result==='failure'?'Niepowodzenie':'Oczekiwanie na serwer'));

 }
}
for(const button of find('smithTabs').children)button.onclick=()=>{if(busy||pending||operation.value===button.dataset.operation)return;operation.value=button.dataset.operation;operation.dispatchEvent(new Event('change'));};
function render() {
  const entry = selection();
  const area = find('quote');
  const crafted = craftMode() ? view?.pending : null;
  find('selection-label').textContent = craftMode() ? 'Receptura' : 'Przedmiot';
  find('craft-result').hidden = !crafted;
  find('crafted-item').textContent = crafted ? 'Czeka na odbiór: ' + crafted.name : '';
  find('claim').disabled = find('discard').disabled = busy || Boolean(pending);
  area.replaceChildren();
  find('plan-source-label').hidden = !planMode();
  planSource.disabled = busy || Boolean(pending) || !view?.sources?.length;
  renderPlanBoard();
  renderWorkstation();
  if(planMode()) {
    character.disabled = busy || Boolean(pending) || !character.options.length;
    operation.disabled = busy || Boolean(pending);
    item.disabled = busy || Boolean(pending) || !view?.items?.length;
    const source=chosenSource(), quote=chosenPlan();
    upgrade.textContent=pending?'Sprawdź wynik próby':source?.definitionId==='change-scroll'||source?.definitionId==='updating-chip'?'Zmień bonusy':'Dodaj bonus';
    upgrade.disabled=busy||(!pending&&(!entry||!source||!quote));
    if(entry&&quote&&source){
      area.append(text('p','Szansa powodzenia: '+quote.chance+'%'),text('p','Zajęte miejsca: '+quote.count+' / 4'),text('p','Koszt: 1 × '+source.name+' (posiadane: '+source.quantity+')'));
      const current=entry.attributes?.plans??[];
      if(current.length||entry.attributes?.reinforced){const list=document.createElement('ul');if(entry.attributes?.reinforced)list.append(text('li','Wzmocnienie: +5 wszystkich statystyk'));for(const p of current)if(Array.isArray(p))list.append(text('li',p[0]+': '+p.slice(1).join(' / ')));area.append(text('p','Obecne bonusy:'),list);}
      const list=document.createElement('ul');for(const k of quote.pool)list.append(text('li',k));area.append(text('p','Możliwe bonusy:'),list);
    }else area.append(text('p','Brak pasujących materiałów lub wyposażenia.'));
    return;
  }
  character.disabled = busy || Boolean(pending) || !character.options.length;
  operation.disabled = busy || Boolean(pending);
  item.disabled = busy || Boolean(pending) || !view?.items?.length;
  upgrade.textContent = pending ? 'Sprawdź wynik próby' : craftMode() ? 'Wytwórz' : qualityMode() ? 'Podnieś jakość' : 'Ulepsz przedmiot';
  upgrade.disabled = busy || !entry || (!pending && (Boolean(crafted) || ((!craftMode() && !qualityMode()) && !view.smithRank) || BigInt(view.gold) < BigInt(entry.quote.gold) ||
    entry.materials.some(material => BigInt(material.available) < BigInt(material.count))));
  if (!entry) {
    if(operation.value==='upgrades')area.append(
      quoteGroup('Parametry',text('p','Wybierz wyposażenie z plecaka.')),
      quoteGroup('Szansa powodzenia',text('p','—')),
      quoteGroup('Koszt ulepszenia',text('p','—')),
      quoteGroup('Wymagane materiały',text('p','—'))
    );
    return;
  }
  const {quote, materials} = entry;
  const target = craftMode() ? 'Możliwe wyniki: ' + entry.outputs.join(', ') : qualityMode() ? (qualityNames[quote.qualityId] ?? quote.qualityId) :
    entry.targetName ? entry.targetName + ' +0' : entry.name + ' +' + (entry.level + 1);
  area.append(
    quoteGroup(craftMode()?'Wynik wytwarzania':'Parametry',text('p',target)),
    quoteGroup('Szansa powodzenia',text('p',number.format(quote.chance)+'%')),
    quoteGroup(craftMode()?'Koszt wytworzenia':'Koszt ulepszenia',text('p',number.format(quote.gold)+' złota'))
  );
  const list=document.createElement('ul');
  for(const material of materials)list.append(text('li',material.name+' — '+number.format(material.count)+' / '+number.format(BigInt(material.available))));
  area.append(quoteGroup('Wymagane materiały',list.children.length?list:text('p','Brak wymaganych materiałów.')));
}

async function refresh() {
  const previous = item.value;
  const characterId=character.value;
  if(inventoryCharacter!==characterId){inventoryCharacter=characterId;inventoryPage=1;inventory=null;}
  const [next,nextInventory]=characterId?await Promise.all([
    request(endpoint()),
    planMode()?null:request('/api/v1/characters/'+characterId+'/inventory')
  ]):[{items:[],gold:'0',smithRank:0},null];
  view=next;
  if(nextInventory)inventory=nextInventory;
  if(planMode()){
    const previousSource=planSource.value;
    view.sources??=[];view.targets??=[];
    planSource.replaceChildren(...view.sources.map(s=>new Option(s.name+' × '+s.quantity+' · slot '+(s.bagSlot+1),s.id)));
    if(view.sources.some(s=>s.id===previousSource))planSource.value=previousSource;
    filterPlanTargets(previous);
    for(const id of ['gold','rank','profession'])find(id).textContent='';
    return;
  }
  if(craftMode()&&view.recipes){configureCraftFilters();applyCraftFilters(previous);}
  item.replaceChildren(...view.items.map(entry => new Option(craftMode() ? entry.name + ' · poz. ' + entry.level :
    entry.name + ' +' + entry.level + (qualityMode() ? ' · ' + (qualityNames[entry.qualityId] ?? entry.qualityId) : ''), entry.id)));
  if (view.items.some(entry => entry.id === previous)) item.value = previous;
  find('gold').textContent = 'Złoto: ' + number.format(BigInt(view.gold));
  find('rank').textContent = qualityMode() || craftMode() ? '' :
    view.smithRank ? 'Podstawowe kowalstwo: ' + view.smithRank : 'Wymagana umiejętność Podstawowe kowalstwo.';
  const profession = view.profession;
  find('profession').textContent = profession ? 'Profesja kowalstwa · poziom ' + profession.level +
    (profession.needed ? ' · ' + number.format(profession.experience) + ' / ' + number.format(profession.needed) + ' EXP' : ' · maksymalny poziom') +
    (profession.upgradeBonus ? ' · +' + profession.upgradeBonus + '% do szansy ulepszenia' : '') : '';
}

function reset() {
  clearPlanDrag();
  smithVisual=null;token = view = pending = undefined;
  find('smith').hidden = true;
  login.hidden = false;
  login.reset();
}

function notifySmithState(){if(embedded)window.parent.postMessage({type:'dbo-smith-state',busy,pending:Boolean(pending)},location.origin);}
async function run(action) {
  if (busy) return;
  busy = true;notifySmithState();
  status.textContent = '';
  login.querySelector('button').disabled = true;
  render();
  try { await action(); }
  catch (error) {
    if (error.status === 401 && token) reset();
    if (error.status === 401 && embedded) window.parent.postMessage({type:'dbo-smith-expired'},location.origin);
    status.textContent = error.status ? error.message : 'Brak odpowiedzi serwera. Spróbuj ponownie.';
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
    login.hidden = true;
    find('smith').hidden = false;
    if (!characters.length) status.textContent = 'Na tym koncie nie ma jeszcze postaci Engine v2.';
    else if (!view.items.length) status.textContent = 'Brak przedmiotów do ulepszenia w plecaku.';
  });
});
const refreshSelection = () => run(async () => {
  smithVisual=null;view = undefined;
  await refresh();
  if (!view.items.length) status.textContent = craftMode() ? 'Brak dostępnych receptur.' : 'Brak przedmiotów do ulepszenia w plecaku.';
});
character.addEventListener('change', refreshSelection);
operation.addEventListener('change', refreshSelection);
item.addEventListener('change',()=>{smithVisual=null;render();});
planSource.addEventListener('change',()=>{if(planMode()&&view&&!pending&&!busy){filterPlanTargets();render();}});
upgrade.addEventListener('click', () => run(async () => {
  const entry = selection();
  if(planMode()){
    if(!pending&&(!entry||!chosenSource()||!chosenPlan()))return;
    pending ??= {operationId:crypto.randomUUID(),sourceItemId:chosenSource().id,targetItemId:entry.id};
  }else pending ??= {[craftMode()?'recipeId':'itemId']: entry.id, operationId: crypto.randomUUID(), expectedQuote: entry.quoteKey};
  let outcome;
  smithVisual={operation:operation.value,character:character.value,name:entry?.name,image:entry?.image,quality:entry?.qualityId,result:'pending'};renderWorkstation();
  try { const animation=(!planMode()&&!craftMode()&&!matchMedia('(prefers-reduced-motion: reduce)').matches)?new Promise(resolve=>setTimeout(resolve,1260)):Promise.resolve();
   [outcome]=await Promise.all([request(endpoint(),'POST',pending),animation]); }
  catch (error) {
    smithVisual=null;
    if (error.status && error.status < 500) {
      pending = undefined;
      if (error.status === 409 || error.status === 404) await refresh();
    }
    throw error;
  }
  pending = undefined;
  smithVisual={...smithVisual,result:outcome.success?'success':'failure',quality:outcome.success?(outcome.qualityId??entry?.qualityId):entry?.qualityId,name:outcome.name??entry?.name};
  view = undefined;
  const result = planMode() ? (outcome.success ? 'Bonusy zapisane na serwerze. Materiał zużyty.' : 'Próba nieudana. Materiał zużyty.') : (outcome.success ? craftMode() ? 'Wytworzono: ' + outcome.name + '. Odbierz przedmiot.' : qualityMode() ?
    'Nowa jakość: ' + (qualityNames[outcome.qualityId] ?? outcome.qualityId) + '.' :
    'Ulepszenie udane. Poziom +' + outcome.level + '.' :
    'Próba nieudana. Koszt został pobrany.') +
    (outcome.experienceGained ? ' +' + outcome.experienceGained + ' EXP kowalstwa.' : '');
  try { await refresh(); status.textContent = result; }
  catch { status.textContent = result + ' Nie udało się odświeżyć plecaka.'; }
  if(embedded)window.parent.postMessage({type:'dbo-smith-changed'},location.origin);
}));
for (const action of ['claim','discard']) find(action).addEventListener('click', () => run(async () => {
  await request(endpoint(),'POST',{operationId:view.pending.operationId,action});
  const result=action==='claim'?'Przedmiot trafił do plecaka.':'Przedmiot odrzucony.';
  try { await refresh(); status.textContent=result; }
  catch { status.textContent=result+' Nie udało się odświeżyć panelu.'; }
  if(embedded)window.parent.postMessage({type:'dbo-smith-changed'},location.origin);
}));
find('logout').addEventListener('click', () => run(async () => {
  await request('/api/v1/auth/logout', 'POST');
  reset();
}));

// Embedded mode uses the parent's authenticated transport without exposing the bearer token.
if(new URLSearchParams(location.search).get('embedded')==='1'&&window.parent!==window){
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==window.parent)return;
  if(event.data?.type==='dbo-smith-mode'&&embedded&&!busy&&!pending&&['upgrades','crafting'].includes(event.data.mode)){operation.value=event.data.mode;operation.dispatchEvent(new Event('change'));return;}
  if(event.data?.type!=='dbo-smith-connect'||embedded)return;
  const id=event.data.characterId;
  if(typeof id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))return;
  embedded=true;document.documentElement.classList.add('embedded');
  if(['upgrades','crafting'].includes(event.data.mode))operation.value=event.data.mode;
  sharedRequest=(path,method,data)=>window.parent.dboSmithRequest(id,path,method,data);
  login.hidden=true;find('logout').hidden=true;
  character.replaceChildren(new Option('Aktualna postać',id));
  character.closest('label').hidden=true;
  find('smith').hidden=false;
  void run(refresh);
 });
 window.parent.postMessage({type:'dbo-smith-ready'},location.origin);
}
