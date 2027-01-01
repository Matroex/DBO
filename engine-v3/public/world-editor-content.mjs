import {confirmClick} from './confirm-click.mjs';
import {multiButton,listLimits} from './creator-multi.mjs';
import {saveSections} from './creator-save.mjs';
import {raceLabels} from './race-labels.mjs';
// Zakładki kreatora jak w main: questy i dialogi, moby i bossowie, przedmioty na mapie.
// Edycje trafiają wyłącznie do szkicu Content Studio; przypisanie NPC idzie do szkicu świata (app.changeMap).
const root='/api/v1/gm/content-studio';
export const requirementLabels={none:'Rozmowa / dotarcie na miejsce',story:'Walka fabularna',level:'Wymagany poziom',kill:'Pokonaj moby',boss:'Pokonaj bossa',item:'Zbierz i oddaj przedmiot',loot:'Zdobądź przedmiot z potwora',upgrade:'Ulepsz przedmiot',quest:'Ukończona inna misja',climb:'Wspinaczka','quest-victory':'Wygrana walka z innej misji','spirit-point':'Punkty rozwoju duchowego','white-belt':'Wymiana białego pasa',training:'Trenuj x godzin','catch-monkey':'Złap małpę','hit-grasshopper':'Uderz pasikonika'};
export const rewardLabels={none:'Brak','random-orb':'Losowa kula',item:'Przedmiot',gold:'Złoto',premium:'Zeni',exp:'Doświadczenie postaci','stat-all':'Wszystkie pięć statystyk','stat-defense':'Obrona','stat-strength':'Siła','stat-speed':'Szybkość','stat-endurance':'Wytrzymałość','stat-intelligence':'Inteligencja','stat-ki':'KI','divine-ki':'Boska KI','max-hp':'Maksymalne HP','max-ki':'Maksymalne KI (pula na techniki)','attack-speed-pct':'Szybkość ataku (%)','technique-damage-pct':'Obrażenia technik (%)','missing-exp-pct':'Brakujące doświadczenie (%)','level-exp-pct':'Doświadczenie jako % bieżącego poziomu','dragon-coins':'Smocze Monety','technique-unlock':'Odblokowanie techniki','technique-ascension':'Wyniesienie techniki'};
const countLabels={level:'Wymagany poziom',kill:'Liczba pokonanych',boss:'Liczba zwycięstw',item:'Liczba sztuk',story:'Liczba wygranych walk',training:'Ile godzin treningu','spirit-point':'Ile punktów rozwoju duchowego'};
const whenLabels={always:'Zawsze',accepted:'Po przyjęciu etapu (w trakcie)',after:'Po ukończeniu etapu',complete:'Po ukończeniu całego questa'};
const variantNames=['Zwykły','Silny','Super'];
const statLabels={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI',attack:'Atak',defense:'Obrona',hp:'HP'};
const errorLabels={content_definition_conflict:'Ktoś zmienił tę definicję. Wczytaj kreator ponownie.',content_not_draft:'Ta wersja nie jest już szkicem. Wczytaj kreator ponownie.',content_revision_conflict:'Opublikowano nowszą wersję. Wczytaj kreator ponownie.',content_definition_referenced:'Nie można usunąć: coś nadal z tego korzysta (przedmiot na mapie, inny quest lub zapisany NPC na mapie).',content_definition_owned:'Nie można usunąć: gracze mają już postęp w tym queście.',invalid_content_definition:'Serwer odrzucił dane: sprawdź wymagane pola i zakresy liczb.',invalid_pickup_definition:'Serwer odrzucił przedmiot: sprawdź pola.',invalid_content_identity:'Nieprawidłowy identyfikator.'};

export function slugId(name,taken=[]){
 const base=String(name).toLowerCase().replaceAll('ł','l').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100)||'quest';
 const used=new Set(taken);let id=base;
 for(let n=2;used.has(id);n++)id=base+'-'+n;
 return id;
}
export const enemyId=(mapId,variant)=>mapId.toLowerCase()+(variant===null?':boss':':mob:'+(variant-1));
export const newEnemy=(mapId,variant)=>variant===null?{mode:'boss',mapId,name:'',level:1,stats:{strength:0,speed:0,endurance:0,intelligence:0,ki:0,attack:0,defense:0,hp:1},gold:0,exp:0,drops:[]}:{mode:'mob',mapId,name:'',level:1,variant};
export const blankStep=mapId=>({mapId,dialog:'',button:'Dalej',requirement:'none',target:'',count:1,rewards:[]});
// Ta sama reguła co w Content Studio: do etapów odwołują się inne misje po numerze.
export const structureLocked=(quests,questId)=>quests.some(q=>q.data.steps?.some(s=>s.requirement==='quest-victory'&&s.requiredQuestId===questId)||q.data.legacyPrerequisite?.kind===questId&&q.data.legacyPrerequisite.stage!==undefined);
export function setRequirement(step,requirement){
 if(step.requirement===requirement)return step;
 for(const key of ['climb','inventoryOnly','killVariants','upgradePolicy','upgradeFrom','upgradeTo','requiredQuestId','requiredStepIndex','scriptedDefeat','drop','game'])delete step[key];
 Object.assign(step,{requirement,target:'',count:1});
 if(requirement==='loot'){delete step.additionalItems;delete step.teleport;step.drop={mapId:step.mapId,enemyId:''};}
 if(requirement==='story')step.enemy??={name:'Nowy przeciwnik fabularny',race:'Człowiek',level:1,strength:10,speed:10,endurance:10,intelligence:10,ki:10,attack:10,defense:10,hp:100,maxKi:10};
 if(requirement==='climb')Object.assign(step,{target:'high-tower',climb:{startButton:'Wchodzimy',goal:'Dotrzyj na szczyt wieży',rewardOnClear:true}});
 if(requirement==='catch-monkey'||requirement==='hit-grasshopper')step.game={seconds:60,speed:100};
 if(requirement==='white-belt')Object.assign(step,{target:'starter-white-belt',inventoryOnly:true});
 if(requirement==='upgrade')step.upgradePolicy={selection:'any',mode:'absolute',value:1,slots:['bron']};
 if(requirement==='quest-victory')step.requiredStepIndex=0;
 return step;
}
// Czytelny komunikat zamiast ogólnego „invalid_content_definition” z serwera.
export function stepProblem(s){
 if(!String(s.button??'').trim()||s.button.length>200)return 'uzupełnij tekst przycisku (do 200 znaków)';
 if(String(s.dialog??'').length>20000)return 'dialog jest za długi';
 if(!Number.isSafeInteger(s.count)||s.count<1)return 'liczba musi być dodatnią liczbą całkowitą';
 if(s.requirement==='item'&&!s.target)return 'wybierz przedmiot';
 if(s.requirement==='loot'&&!s.target)return 'wybierz przedmiot';
 if(s.requirement==='boss'&&!s.target)return 'wybierz bossa';
 if(s.drop&&(!s.drop.enemyId||!(s.drop.chancePct>=0&&s.drop.chancePct<=100)))return 'uzupełnij drop: potwora i szansę od 0 do 100%';
 if(s.requirement==='kill'&&!s.target)return 'wybierz przeciwnika';
 if(['quest','quest-victory'].includes(s.requirement)&&!s.requiredQuestId)return 'wybierz wymagany quest';
 if(s.requirement==='story'&&!String(s.enemy?.name??'').trim())return 'nazwij przeciwnika fabularnego';
 if(s.game&&!(Number.isSafeInteger(s.game.seconds)&&s.game.seconds>=10&&s.game.seconds<=600))return 'czas minigry: od 10 do 600 sekund';
 if(s.game&&!(Number.isSafeInteger(s.game.speed)&&s.game.speed>=50&&s.game.speed<=150))return 'szybkość zwierzaka: od 50 do 150%';
 if(s.requirement==='upgrade'){
  const p=s.upgradePolicy;
  if(p?.selection==='any'?!p.slots?.length:!s.target)return p?.selection==='any'?'zaznacz rodzaje wyposażenia':'wybierz przedmiot do ulepszenia';
 }
 if(s.additionalItems?.some(r=>!r.itemId||!Number.isSafeInteger(r.quantity)||r.quantity<1))return 'uzupełnij dodatkowe przedmioty';
 for(const r of s.rewards??[]){
  if(['item','technique-unlock'].includes(r.type)&&!r.item)return r.type==='item'?'wybierz przedmiot nagrody':'wybierz technikę';
  if(!Number.isFinite(r.amount)||r.type==='item'&&r.amount<1)return 'uzupełnij ilość nagrody';
 }
 return null;
}
// Podgląd nagród etapu w kreatorze: wszystkie, z dopiskiem rasy.
export const rewardPreview=(r,name=id=>id)=>'Nagroda'+(r.race?' ('+(raceLabels[r.race]??r.race)+')':'')+': '+(r.type==='item'?name(r.item)+' ×'+r.amount+(r.enhancement?' +'+r.enhancement:''):r.type==='technique-unlock'?rewardLabels[r.type]+' – '+name(r.item):(rewardLabels[r.type]??r.type)+' ×'+r.amount);
export function pickupProblem(p){
 if(!p.itemId)return 'Wybierz przedmiot.';
 if(![p.x,p.y].every(n=>Number.isFinite(n)&&n>=0))return 'Kliknij mapę, aby wskazać miejsce.';
 if(!Number.isSafeInteger(p.amount)||p.amount<1||p.amount>100)return 'Ilość musi być od 1 do 100.';
 if(p.when!=='always'&&!p.questId)return 'Wybierz quest.';
 if(['accepted','after'].includes(p.when)&&!Number.isSafeInteger(p.stage))return 'Wybierz etap.';
 return null;
}
export function previewTargets(map){
 const rows=[];
 const add=(kind,x,y,label)=>{if(Number.isFinite(x)&&Number.isFinite(y))rows.push({targetKind:kind,x,y,label});};
 (map.npc??[]).forEach((n,i)=>add('npc',n.x,n.y,n.label||'NPC '+(i+1)+(n.hidden?' (punkt)':'')));
 if(map.spawn)add('spawn',map.spawn.x,map.spawn.y,map.spawn.label||'Start');
 // Dekoracje bez nazwy i questa nie dostają kropek (setki kafli zasłoniłyby mapę).
 for(const o of map.scenery??[])if(!o.edgeTile&&(o.label||o.questId))add('scenery',o.x+(o.width||0)/2,o.y+(o.height||0)/2,o.label||'Obiekt');
 for(const p of map.portals??[])add('portal',p.x,p.y,p.label||'Portal');
 for(const [kind,label] of [['mobs','Expowisko'],['boss','Boss'],['dungeon','Loch']])if(map[kind])add(kind,map[kind].x,map[kind].y,map[kind].label||label);
 return rows;
}
// Kliknięcie w kropkę bierze jej punkt, kliknięcie obok — dowolne miejsce w granicach mapy.
export function pickPoint(map,x,y,radius,keepLabel){
 const hit=previewTargets(map).map(t=>[Math.hypot(t.x-x,t.y-y),t]).filter(([d])=>d<=radius).sort((a,b)=>a[0]-b[0])[0]?.[1];
 const clamp=(v,tiles)=>Math.round(Math.max(0,Math.min(tiles*32,v)));
 return {x:clamp(hit?.x??x,map.sizeX),y:clamp(hit?.y??y,map.sizeY),label:hit?.label??keepLabel??'Punkt fabularny',targetKind:hit?.targetKind??'free'};
}

function h(tag,props={},...children){
 const node=Object.assign(document.createElement(tag),props);
 node.append(...children.filter(c=>c!==null&&c!==undefined&&c!==false));
 return node;
}
const button=(text,onclick,props={})=>h('button',{type:'button',textContent:text,onclick,...props});
const help=text=>h('p',{className:'gme-help',textContent:text});
const options=(select,choices,value)=>{
 if(value!==''&&!choices.some(([v])=>String(v)===String(value)))choices=[...choices,[value,'Brak w katalogu: '+value]];
 select.append(...choices.map(([v,text])=>h('option',{value:v,textContent:text})));select.value=value;
};
function field(label,value,write,{choices,type='text',area=false,min,max,disabled=false,pictures}={}){
 const input=h(choices?'select':area?'textarea':'input',{disabled});
 if(choices){options(input,choices,value??'');input.onchange=()=>write(input.value);}
 else{
  if(!area)input.type=type;
  if(area)input.rows=4;
  if(min!==undefined)input.min=min;
  if(max!==undefined)input.max=max;
  if(type==='number')input.step='any';
  input.value=value??'';
  input.oninput=()=>write(type==='number'?(input.value===''?undefined:Number(input.value)):input.value);
 }
 const box=h('label',{className:'gme-field'},h('span',{textContent:label}),input);
 // pictures(select) daje rozwijaną galerię obrazków pod listą wyboru.
 return pictures?h('div',{},box,pictures(input)):box;
}
function check(label,checked,write,disabled=false){
 const input=h('input',{type:'checkbox',checked,disabled});input.onchange=()=>write(input.checked);
 return h('label',{},input,' '+label);
}
const fields=(...children)=>h('div',{className:'gme-fields'},...children);
const row=(...children)=>h('div',{className:'gme-row'},...children);
const frozen=(disabled,...children)=>{const box=h('fieldset',{disabled},...children);box.style.cssText='border:0;padding:0;margin:0;min-width:0';return box;};

export function createContentTabs(app){
 let revision=null,publishedId=null,definitions=[],legacySpot=null,markAt=null,busy=false;
 let questId=null,quest=null,questDirty=false,search='',newName='';
 let enemyMap=null,pickupMap=null,pickup=null,pickupId=null,pickupDirty=false;
 const enemyEdits=new Map(),openSteps=new WeakSet();
 const editable=()=>revision?.status==='draft';
 const ofKind=kind=>definitions.filter(d=>d.kind===kind);
 const find=(kind,id)=>definitions.find(d=>d.kind===kind&&d.id===id);
 const mapOf=id=>app.maps().find(m=>m.id===id);
 const mapName=id=>mapOf(id)?.name??id;
 const mapChoices=()=>app.maps().map(m=>[m.id,m.name]);
 // Obrazki dostarcza kreator w przeglądarce; bez nich (testy w Node) zostają same nazwy.
 const art=app.pictures;
 const itemArt=id=>art?.artUrl(find('item',id)?.data.image);
 const mapArt=id=>art?.artUrl(mapOf(id)?.art);
 const questArt=id=>art?.questPicture(app.maps(),id,find('quest',id)?.data.mapId);
 const gallery=(lookup,icon,title)=>art&&(select=>art.pictureList(select,{art:lookup,icon,title,collapsed:true}));
 art?.installItemPicker?.(id=>!!find('item',id)||!!find('combat_rules','particles')?.data.particles?.some(p=>'particle:'+p.id===id),id=>itemArt(id)??art?.artUrl(find('combat_rules','particles')?.data.particles?.find(p=>'particle:'+p.id===id)?.image),id=>find('item',id)?.data??(find('combat_rules','particles')?.data.particles?.some(p=>'particle:'+p.id===id)?{slot:'particle'}:undefined),()=>{
  const items=new Map(ofKind('item').map(d=>[d.id,d.data])),parts=new Map((find('combat_rules','particles')?.data.particles??[]).map(p=>['particle:'+p.id,p]));
  return {art:id=>art.artUrl((items.get(id)??parts.get(id))?.image),definition:id=>items.get(id)??(parts.has(id)?{slot:'particle'}:undefined)};
 });
 const mapPictures=gallery(mapArt,'🗺️','Wybierz mapę z obrazków');
 // Przycisk listy z miniaturą obok nazwy.
 const withPicture=(node,source,icon)=>{
  if(!art)return node;
  const img=art.picture(source,icon);img.classList.add('gme-thumb');node.classList.add('gme-list-pic');node.prepend(img);return node;
 };
 const particleRows=()=>(find('combat_rules','particles')?.data.particles??[]).map(p=>({id:'particle:'+p.id,data:{name:p.name}}));
 const named=rows=>rows.map(d=>[d.id,d.data.name??d.id]).sort((a,b)=>a[1].localeCompare(b[1],'pl'));
 const choose=rows=>[['','Wybierz'],...rows];
 const enemiesOn=(mapId,mode)=>ofKind('enemy').filter(d=>d.data.mapId===mapId&&d.data.mode===mode);
 const defaultMap=id=>[id,app.selectedMapId(),app.maps()[0]?.id].find(v=>v&&mapOf(v))??null;
 const changed=()=>app.onContentChanged(revision.id,definitions);
 const hosts=()=>Object.values(app.hosts);

 async function run(fn){
  if(busy)return;busy=true;for(const host of hosts())host.inert=true;
  try{return await fn();}catch(e){app.status('Błąd: '+(errorLabels[e.message]??e.message));}
  finally{busy=false;for(const host of hosts())host.inert=false;}
 }
 const send=(path,kind,id,extra)=>app.request(root+path,{revisionId:revision.id,kind,id,...extra});
 async function write(kind,id,data){
  const old=find(kind,id);
  const {definition}=await send(old?'/edit':'/create',kind,id,old?{expectedData:old.data,data}:{data});
  if(old)old.data=definition.data;else definitions.push(definition);
  changed();return definition;
 }
 async function remove(kind,id){
  await send('/remove',kind,id,{expectedData:find(kind,id).data});
  definitions.splice(definitions.indexOf(find(kind,id)),1);changed();
 }

 function clearState(){
  questId=null;quest=null;questDirty=false;pickup=null;pickupId=null;pickupDirty=false;enemyEdits.clear();
 }
 function use(data,status){
  revision={...data.revision,status};definitions=data.definitions;
  const keep=questId;clearState();selectQuest(keep);changed();renderAll();
 }
 async function load(){
  try{legacySpot=(await import('/legacy-quest-spots.mjs')).legacyQuestSpot;}catch{legacySpot=null;}
  try{markAt=(await import('/world-visual.mjs')).questMarkPosition;}catch{markAt=null;}
  const published=await app.request(root);
  publishedId=published.revision.id;
  const draft=(await app.request(root+'/drafts')).drafts.find(d=>d.current===true);
  if(draft)use(await app.request(root+'/revision/'+draft.id),'draft');else use(published,'published');
 }
 function reset(){
  revision=null;publishedId=null;definitions=[];clearState();enemyMap=null;pickupMap=null;search='';
  for(const host of hosts())host.replaceChildren();
 }
 function frame(host,...children){
  if(!revision){host.replaceChildren(help('Treść gry nie została jeszcze wczytana.'));return;}
  host.replaceChildren(...[editable()?null:row(help('Podgląd opublikowanej treści (tylko odczyt).'),button('Rozpocznij edycję (utwórz szkic)',()=>run(async()=>{
   use(await app.request(root+'/draft',{expectedPublishedId:publishedId}),'draft');app.status('Utworzono szkic treści.');
  }))),...children].filter(Boolean));
 }
 const renderers={quests:renderQuests,enemies:renderEnemies,pickups:renderPickups};
 function renderAll(){for(const render of Object.values(renderers))render();}

 // ---- mini-mapa ----
 function preview(map,dots,onPick){
  const canvas=h('canvas',{className:'gme-preview'});canvas.style.cssText='max-width:100%;height:auto;cursor:crosshair';
  canvas.setAttribute('aria-label','Mini-mapa: '+map.name);
  let scale=1;
  const draw=()=>{
   scale=app.drawPreview(canvas,map,{maxWidth:640,redraw:draw});
   const ctx=canvas.getContext('2d');ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.font='12px system-ui';ctx.lineWidth=2;ctx.strokeStyle='#14202c';
   for(const d of dots){
    ctx.fillStyle=d.color??'#9fd8ff';ctx.beginPath();ctx.arc(d.x*scale,d.y*scale,d.big?8:5,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(d.label){ctx.strokeText(d.label,d.x*scale+8,d.y*scale-6);ctx.fillText(d.label,d.x*scale+8,d.y*scale-6);}
   }
   ctx.restore();
  };
  draw();
  canvas.onclick=e=>{
   const r=canvas.getBoundingClientRect();
   if(!onPick||!editable()||!r.width||!r.height||!scale)return;
   onPick((e.clientX-r.left)*canvas.width/r.width/scale,(e.clientY-r.top)*canvas.height/r.height/scale,10/scale);
  };
  return canvas;
 }

 // ---- questy ----
 function selectQuest(id){
  const found=find('quest',id)??ofKind('quest')[0];
  questId=found?.id??null;quest=found?structuredClone(found.data):null;questDirty=false;
  if(quest?.steps?.[0])openSteps.add(quest.steps[0]);
 }
 const discardQuest=()=>!questDirty||confirmClick('Odrzucić niezapisane zmiany questa?');
 let dirtyNote=null,saveButton=null;
 function touchQuest(){questDirty=true;if(dirtyNote)dirtyNote.textContent=app.saveHint;if(saveButton)saveButton.disabled=false;}
 // Zmiana wymagająca przerysowania (inne pola, inna mapa).
 const redo=fn=>{fn();touchQuest();renderQuests();};
 const bindings=id=>app.maps().flatMap(m=>['npc','scenery'].flatMap(kind=>(m[kind]??[]).map((o,index)=>({map:m,kind,index,o})).filter(b=>b.o.questId===id)));
 function unbind(list){
  for(const b of list)app.changeMap(b.map.id,m=>{delete m[b.kind][b.index].questId;});
 }
 function bindNpc(mapId,index){
  const npc=mapOf(mapId)?.npc?.[index];
  if(!npc||npc.questId===questId)return;
  const replaced=npc.questId?find('quest',npc.questId)?.data.name??npc.questId:null;
  const others=bindings(questId);
  if(!app.changeMap(mapId,m=>{m.npc[index].questId=questId;}))return renderQuests();
  app.status('Przypisano NPC.'+(replaced?' Zastąpił quest „'+replaced+'”.':'')+(others.length?' Ten quest jest też u: '+others.map(b=>b.map.name+': '+(b.o.label||'obiekt')).join(', ')+' (odepniesz go, zaznaczając tam NPC na mapie).':'')+' Zapisz mapę, aby zachować zmianę.');renderQuests();
 }
 function giverControl(){
  const map=mapOf(quest.mapId),bound=bindings(questId);
  const choices=[['','Wybierz NPC z mapy powiązanej'],...(map?.npc??[]).map((n,i)=>[String(i),(n.label||'NPC '+(i+1)+(n.hidden?' (punkt)':''))+(n.questId&&n.questId!==questId?' — ma inny quest':'')])];
  const giverPictures=gallery(value=>art.npcPicture(map,map?.npc?.[Number(value)]),'🧍','Wybierz postać z obrazków');
 return h('div',{},fields(field('NPC dający zadanie',(()=>{const b=bound.find(b=>b.map.id===quest.mapId&&b.kind==='npc');return b?String(b.index):'';})(),v=>{if(v!=='')bindNpc(quest.mapId,Number(v));},{choices,pictures:giverPictures})),
   ...bound.map(b=>row(h('span',{textContent:'Przypisany: '+(b.o.label||'obiekt')+' ('+b.map.name+')'}),button('Odepnij',()=>{unbind([b]);app.status('Odpięto. Zapisz mapę, aby zachować zmianę.');renderQuests();}))));
 }
 function summary(s,i){
  const dialog=String(s.dialog??'').replace(/\s+/g,' ').trim();
  // Znaczniki pokazują ustawienia schowane w formularzu etapu, bez jego rozwijania.
  const rewards=(s.rewards??[]).filter(r=>r.type!=='none').length;
  const marks=[s.point&&'📍 punkt',s.teleport?.mapId&&'🚪 → '+mapName(s.teleport.mapId),rewards&&'🎁 nagrody: '+rewards].filter(Boolean).join(' · ');
  return ['Etap '+(i+1),mapName(s.mapId),requirementLabels[s.requirement]??s.requirement,dialog.length>60?dialog.slice(0,60)+'…':dialog,marks&&'['+marks+']'].filter(Boolean).join(' · ');
 }
 function requirementFields(s){
  const out=[],items=named(ofKind('item')),others=ofKind('quest').filter(d=>d.id!==questId),set=key=>v=>{s[key]=v;touchQuest();};
  if(s.requirement==='item')out.push(field('Przedmiot do oddania',s.target,set('target'),{choices:choose(items)}));
  if(s.requirement==='boss')out.push(field('Boss na mapie etapu',s.target,set('target'),{choices:choose(named(enemiesOn(s.mapId,'boss')))}));
  if(s.requirement==='kill'){
   const mobs=enemiesOn(s.mapId,'mob').sort((a,b)=>a.data.variant-b.data.variant);
   out.push(field('Przeciwnik (mapa etapu)',s.target,v=>redo(()=>{s.target=v;}),{choices:choose([...new Set(mobs.map(d=>d.data.name))].map(n=>[n,n]))}));
   out.push(h('div',{},h('span',{textContent:'Zaliczane warianty'}),...variantNames.map((name,v)=>{
    const mob=mobs.find(d=>d.data.variant===v+1);
    return check(name+(mob?' — '+mob.data.name:' — brak'),s.killVariants?.includes(v)===true,on=>{
     const next=[0,1,2].filter(n=>n===v?on:s.killVariants?.includes(n));
     if(next.length)s.killVariants=next;else delete s.killVariants;touchQuest();
    },!mob&&!s.killVariants?.includes(v));
   }),help('Bez zaznaczenia liczy się sama nazwa (nazwa zwykłego moba obejmuje też Silnego i Super).')));
  }
  if(s.requirement==='loot')out.push(field('Przedmiot do zdobycia',s.target,set('target'),{choices:choose(items)}),help('Po odebraniu przedmiotu z łupu quest sam przejdzie do następnego etapu.'));
  if(countLabels[s.requirement]&&!s.drop)out.push(field(countLabels[s.requirement],s.count,set('count'),{type:'number',min:1}));
  if(s.requirement==='quest'||s.requirement==='quest-victory'){
   const victory=s.requirement==='quest-victory';
   out.push(field('Wymagany quest',s.requiredQuestId,v=>redo(()=>{s.requiredQuestId=v;if(victory)s.requiredStepIndex=find('quest',v)?.data.steps.findIndex(x=>x.requirement==='story')??0;}),{choices:choose(named(victory?others.filter(d=>d.data.steps?.some(x=>x.requirement==='story')):others))}));
   if(victory)out.push(field('Etap z walką',s.requiredStepIndex,v=>{s.requiredStepIndex=Number(v);touchQuest();},{choices:(find('quest',s.requiredQuestId)?.data.steps??[]).flatMap((x,i)=>x.requirement==='story'?[[i,'Etap '+(i+1)+' · '+(x.enemy?.name??'')]]:[])}));
  }
  if(s.requirement==='climb'&&s.climb)out.push(field('Przycisk startu wspinaczki',s.climb.startButton,v=>{s.climb.startButton=v;touchQuest();}),field('Cel wspinaczki',s.climb.goal,v=>{s.climb.goal=v;touchQuest();}));
  if(s.game)out.push(field('Czas na próbę (s)',s.game.seconds,v=>{s.game.seconds=Number(v);touchQuest();},{type:'number',min:10,max:600}),field('Szybkość zwierzaka (%)',s.game.speed,v=>{s.game.speed=Number(v);touchQuest();},{type:'number',min:50,max:150}));
  if(s.requirement==='upgrade'){
   // Starsze etapy bez reguły oznaczają: konkretny przedmiot z poziomu na poziom.
   const p=s.upgradePolicy??{selection:'specific',mode:'exact'},policy=(key,v)=>redo(()=>{
    const next={...p,[key]:v};if(next.selection==='any'){next.slots??=['bron'];if(next.mode==='exact')next.mode='absolute';}
    if(next.mode==='exact'){s.upgradeFrom??=0;s.upgradeTo??=s.upgradeFrom+1;}else next.value??=1;
    s.upgradePolicy=next;
   });
   out.push(field('Wybór przedmiotu',p.selection??'specific',v=>policy('selection',v),{choices:[['specific','Konkretny przedmiot'],['any','Dowolne wyposażenie wybrane przez gracza']]}),
    field('Sposób ulepszenia',p.mode??'exact',v=>policy('mode',v),{choices:[...(p.selection==='any'?[]:[['exact','Z konkretnego poziomu na wyższy']]),['relative','Zwiększ o liczbę poziomów'],['absolute','Ulepsz do poziomu']]}));
   if(p.selection==='any'){
    const slots=[...new Set(['bron',...ofKind('item').filter(d=>d.data.stackable===false).map(d=>d.data.slot),...(p.slots??[])])];
    out.push(h('div',{},h('span',{textContent:'Dozwolone rodzaje wyposażenia'}),...slots.map(slot=>check(slot,p.slots?.includes(slot)===true,on=>{p.slots=on?[...(p.slots??[]),slot]:(p.slots??[]).filter(x=>x!==slot);s.upgradePolicy=p;touchQuest();}))));
   }else out.push(field('Przedmiot do ulepszenia',s.target,set('target'),{choices:choose(named(ofKind('item').filter(d=>d.data.stackable===false)))}));
   if((p.mode??'exact')==='exact')out.push(field('Poziom początkowy',s.upgradeFrom??0,set('upgradeFrom'),{type:'number',min:0,max:9}),field('Poziom docelowy',s.upgradeTo??1,set('upgradeTo'),{type:'number',min:1,max:10}));
   else out.push(field(p.mode==='relative'?'Liczba dodawanych poziomów':'Poziom docelowy',p.value,v=>{p.value=v;s.upgradePolicy=p;touchQuest();},{type:'number',min:1,max:10}));
  }
  return h('div',{},fields(...out),['item','loot'].includes(s.requirement)&&dropFields(s));
 }
 // Przedmiot fabularny z potwora: tylko na tym etapie, jedna sztuka.
 function dropFields(s){
  const d=s.drop,mobs=d?[...enemiesOn(d.mapId,'mob').sort((a,b)=>a.data.variant-b.data.variant),...enemiesOn(d.mapId,'boss')]:[];
  return h('div',{},h('h4',{textContent:'Drop z potwora'}),
   s.requirement==='item'&&check('Przedmiot wypada z potwora (gracz oddaje 1 sztukę)',!!d,on=>redo(()=>{if(on){s.drop={mapId:s.mapId,enemyId:''};s.count=1;}else delete s.drop;})),
   d&&fields(field('Mapa dropu',d.mapId,v=>redo(()=>{d.mapId=v;d.enemyId='';}),{choices:mapChoices()}),
    field('Potwór',d.enemyId,v=>{d.enemyId=v;touchQuest();},{choices:choose(mobs.map(e=>[e.id,(e.data.mode==='boss'?'Boss: ':variantNames[e.data.variant-1]+': ')+e.data.name]))}),
    field('Szansa dropu (%)',d.chancePct,v=>{d.chancePct=v;touchQuest();},{type:'number',min:0,max:100})));
 }
 function storyFields(s){
  const labels={name:'Nazwa',race:'Rasa',level:'Poziom',...statLabels,maxKi:'Maks. KI'};
  return h('div',{},h('h4',{textContent:'Przeciwnik fabularny'}),fields(...Object.entries(labels).map(([key,label])=>field(label,s.enemy?.[key],v=>{(s.enemy??={})[key]=v;touchQuest();},{type:['name','race'].includes(key)?'text':'number',min:['hp','level'].includes(key)?1:0}))));
 }
 function rewardFields(s){
  const list=Array.isArray(s.rewards)?s.rewards:s.rewardType&&s.rewardType!=='none'?[{type:s.rewardType,item:s.rewardItem,amount:s.rewardAmount}]:[];
  // Stary zapis pojedynczej nagrody zamieniamy na listę dopiero przy zmianie.
  const promote=()=>{if(!Array.isArray(s.rewards)){s.rewards=list;delete s.rewardType;delete s.rewardItem;delete s.rewardAmount;}};
  const edit=(r,key)=>v=>{promote();r[key]=v;touchQuest();};
  return h('div',{},h('h4',{textContent:'Nagrody'}),...list.map((r,i)=>row(
   field('Typ',r.type,v=>redo(()=>{promote();r.type=v;if(!['item','technique-unlock'].includes(v)){delete r.item;delete r.enhancement;}else{r.item='';delete r.enhancement;r.amount=1;}r.amount??=1;if(v==='random-orb'||v==='technique-ascension')r.amount=1;}),{choices:Object.entries(rewardLabels)}),
   r.type==='item'&&field('Przedmiot',r.item,edit(r,'item'),{choices:choose(named(ofKind('item')))}),
   r.type==='technique-unlock'&&field('Technika',r.item,edit(r,'item'),{choices:choose(named(ofKind('technique')))}),
   !['none','technique-unlock','technique-ascension','random-orb'].includes(r.type)&&field('Ilość',r.amount,edit(r,'amount'),{type:'number'}),
   r.type==='item'&&field('Ulepszenie (+0…10)',r.enhancement??0,edit(r,'enhancement'),{type:'number',min:0,max:10}),
   field('Rasa',r.race??'',v=>redo(()=>{promote();if(v)r.race=v;else delete r.race;}),{choices:[['','Wszystkie rasy'],...Object.entries(raceLabels)]}),
   button('Usuń nagrodę',()=>redo(()=>{promote();s.rewards.splice(i,1);}),{className:'danger'}))),
   ...list.filter(r=>r.type!=='none').map(r=>help(rewardPreview(r,id=>[...ofKind('item'),...ofKind('technique')].find(d=>d.id===id)?.data.name??id))),
   row(button('+ Dodaj nagrodę',()=>redo(()=>{promote();s.rewards.push({type:'gold',amount:1});}),{disabled:list.length>=100}),
    list.length<100&&multiButton(()=>({options:named(ofKind('item')),taken:list.filter(r=>r.type==='item').map(r=>r.item),limit:100-list.length,
     fields:[{key:'amount',label:'Ilość',value:1,min:1,step:1}],
     add:(ids,{amount})=>redo(()=>{promote();s.rewards.push(...ids.map(item=>({type:'item',item,amount})));})}),'+ Dodaj wiele nagród-przedmiotów')));
 }
 function itemFields(s){
  return h('div',{},h('h4',{textContent:'Dodatkowe wymagane przedmioty'}),...(s.additionalItems??[]).map((r,i)=>row(
   field('Przedmiot',r.itemId,v=>{r.itemId=v;touchQuest();},{choices:choose(named(ofKind('item')))}),
   field('Ilość',r.quantity,v=>{r.quantity=v;touchQuest();},{type:'number',min:1}),
   button('Usuń wymaganie',()=>redo(()=>{s.additionalItems.splice(i,1);if(!s.additionalItems.length)delete s.additionalItems;}),{className:'danger'}))),
   row(button('+ Dodaj wymagany przedmiot',()=>redo(()=>{(s.additionalItems??=[]).push({itemId:'',quantity:1});})),
    multiButton(()=>({options:named(ofKind('item')),taken:(s.additionalItems??[]).map(r=>r.itemId),
     fields:[{key:'quantity',label:'Ilość',value:1,min:1,step:1}],
     add:(ids,{quantity})=>redo(()=>{(s.additionalItems??=[]).push(...ids.map(itemId=>({itemId,quantity})));})}))));
 }
 function pointFields(s,i){
  const map=mapOf(s.mapId);
  if(!map)return help('Mapa etapu nie występuje w szkicu świata.');
  const builtin=!s.point&&legacySpot?.(questId,i,s,s.mapId);
  // Kropka stoi tam, gdzie gra rysuje wykrzyknik; wbudowane miejsca mają go nad NPC jak w main.
  const spot=builtin&&markAt?markAt({id:s.mapId},{...builtin,legacy:true}):builtin;
  const targets=previewTargets(map),shown=s.point??(builtin&&{...builtin,x:spot.x,y:spot.y});
  const dots=[...targets,...(shown?[{x:shown.x,y:shown.y,label:'! '+(shown.label??''),color:'#ffc45d',big:true}]:[])];
  const setPoint=(x,y,radius)=>redo(()=>{s.point=pickPoint(map,x,y,radius,s.point?.label);});
  return h('div',{},h('h4',{textContent:'Punkt interakcji'}),
   help(s.point?'Punkt ustawiony: '+(s.point.label??'')+' (X '+s.point.x+', Y '+s.point.y+'). Kliknij kropkę lub mapę, aby go przenieść.':builtin?'Etap używa wbudowanego miejsca rozmowy „'+builtin.label+'”. Aby je przenieść, ustaw punkt: kliknij mapę.':'Brak punktu — kliknij kropkę (NPC, obiekt, expowisko, boss, portal) lub dowolne miejsce.'),
   fields(field('Wskaż obiekt z listy','',v=>{const t=targets[Number(v)];if(v!==''&&t)setPoint(t.x,t.y,0.5);},{choices:[['','—'],...targets.map((t,n)=>[String(n),t.label])]}),
    s.point&&field('Nazwa punktu',s.point.label,v=>{s.point.label=v;touchQuest();})),
   preview(map,dots,setPoint),
   s.point&&row(button('Usuń punkt',()=>redo(()=>{delete s.point;}))));
 }
 function teleportFields(s){
  const toSpawn=mapId=>{const spawn=mapOf(mapId)?.spawn;return {...s.teleport,mapId,mode:'spawn',x:spawn?.x??0,y:spawn?.y??0};};
  return h('div',{},h('h4',{textContent:'Przeniesienie na następną mapę'}),check('Po ukończeniu etapu przenieś na punkt startowy mapy',!!s.teleport,on=>redo(()=>{if(on)s.teleport=toSpawn(s.mapId);else delete s.teleport;})),
   s.teleport&&fields(field('Mapa docelowa',s.teleport.mapId,v=>redo(()=>{s.teleport=toSpawn(v);}),{choices:mapChoices()})));
 }
 function stepCard(s,i,locked){
  const title=h('summary',{textContent:summary(s,i)}),card=h('details',{className:'gme-step',open:openSteps.has(s)},title);
  title.onclick=e=>{e.preventDefault();if(openSteps.has(s))openSteps.delete(s);else openSteps.add(s);renderQuests();};
  if(!card.open)return card;
  const steps=quest.steps,staged=ofKind('pickup').some(p=>p.data.questId===questId&&p.data.stage!==undefined)||app.maps().some(m=>m.portals?.some(p=>p.requiredQuestId===questId&&p.requiredQuestStep!==undefined));
  const warning=staged?'Przedmioty na mapie lub portale są przypisane do numerów etapów tego questa i nie przesuną się razem z etapami. ':'';
  const restructure=fn=>{if(!staged||confirmClick(warning+'Kontynuować?'))redo(fn);};
  const move=by=>restructure(()=>{steps.splice(i,1);steps.splice(i+by,0,s);});
  card.append(frozen(!editable(),
   row(button('W górę',()=>move(-1),{disabled:locked||i===0}),button('W dół',()=>move(1),{disabled:locked||i===steps.length-1}),
    button('Kopiuj etap',()=>restructure(()=>{const copy=structuredClone(s);steps.splice(i+1,0,copy);openSteps.add(copy);}),{disabled:locked||steps.length>=500}),
    button('Usuń etap',()=>{if(confirmClick(warning+'Usunąć etap '+(i+1)+'?'))redo(()=>{steps.splice(i,1);});},{className:'danger',disabled:locked||steps.length<=1})),
   field('Treść dialogu ({gracz} = nick; wypowiedź zacznij od [Nazwa NPC])',s.dialog,v=>{s.dialog=v;touchQuest();title.textContent=summary(s,i);},{area:true}),
   fields(field(s.requirement==='story'?'Tekst przycisku po wygranej walce (przed walką gracz widzi „Walcz”)':'Tekst przycisku',s.button,v=>{s.button=v;touchQuest();}),
    field('Mapa etapu',s.mapId,v=>redo(()=>{s.mapId=v;if(s.point){delete s.point;app.status('Usunięto punkt z poprzedniej mapy.');}}),{choices:mapChoices(),pictures:mapPictures}),
    field('Wymaganie',s.requirement,v=>redo(()=>setRequirement(s,v)),{choices:Object.entries(requirementLabels)})),
   requirementFields(s),s.requirement==='story'&&storyFields(s),s.requirement!=='loot'&&itemFields(s),rewardFields(s),s.requirement!=='loot'&&teleportFields(s)),
   // Płótno działa mimo disabled; kliknięcia blokuje preview() w trybie tylko do odczytu.
   frozen(!editable(),pointFields(s,i)));
  return card;
 }
 // Co jest nie tak z questem, zanim pójdzie na serwer (null = nic).
 const questProblem=()=>!quest.name?.trim()?'Podaj nazwę questa.':quest.steps.map((s,i)=>{const problem=stepProblem(s);return problem?'Etap '+(i+1)+': '+problem+'.':null;}).find(Boolean)??null;
 async function persistQuest(){
  const {data}=await write('quest',questId,quest);
  // Zachowujemy rozwinięte etapy po zapisie.
  const open=quest.steps.map(s=>openSteps.has(s));
  quest=structuredClone(data);questDirty=false;quest.steps.forEach((s,i)=>{if(open[i])openSteps.add(s);});
  renderAll();app.status('Zapisano quest w szkicu treści.');
 }
 async function saveQuest(){
  const problem=questProblem();if(problem)return app.status(problem);
  await run(persistQuest);
 }
 // Zapis wszystkiego naraz (przycisk „Zapisz wszystko”): quest, każdy zmieniony przeciwnik i przedmiot na mapie.
 // Błędny element nie blokuje pozostałych; opis błędu trafia do wyniku.
 function sections(){
  const quests=[{label:'quest „'+(quest?.name??'')+'”',dirty:()=>questDirty&&!!quest,save:async()=>{const problem=questProblem();if(problem)throw Error(problem);await run(persistQuest);}}];
  const enemies=[...enemyEdits].map(([id,working])=>({label:'przeciwnik „'+(working.name??id)+'”',dirty:()=>enemyEdits.has(id),save:async()=>{
   if(!working.name?.trim())throw Error('Podaj nazwę przeciwnika.');
   await run(async()=>{await write('enemy',id,working);enemyEdits.delete(id);});
  }}));
  const pickups=[{label:'przedmiot na mapie',dirty:()=>pickupDirty&&!!pickup,save:async()=>{
   const problem=pickupProblem(pickup);if(problem)throw Error(problem);
   await run(async()=>{await write('pickup',pickup.id,pickup);selectPickup(pickup.id);});
  }}];
  return [...quests,...enemies,...pickups];
 }
 async function saveAll(){
  if(!revision||!editable())return {ok:!hasUnsaved(),saved:[],problems:hasUnsaved()?['Treść jest tylko do odczytu (brak szkicu).']:[]};
  const result=await saveSections(sections(),{failure:()=>app.lastStatus?.()??''});
  renderAll();return result;
 }
 const hasUnsaved=()=>questDirty||pickupDirty||enemyEdits.size>0;
 const unsaved=()=>sections().filter(s=>s.dirty()).map(s=>s.label);
 async function deleteQuest(){
  const used=ofKind('pickup').filter(p=>p.data.questId===questId&&p.data.when!=='always');
  if(used.length)return app.status('Najpierw zmień przedmioty na mapie zależne od tego questa: '+used.map(p=>p.id).join(', '));
  const bound=bindings(questId);
  if(bound.length){
   if(confirmClick('Quest jest przypisany do NPC/obiektów ('+bound.map(b=>b.map.name).join(', ')+'). Odpiąć teraz? Potem zapisz mapę i usuń quest.')){unbind(bound);renderQuests();app.status('Odpięto. Zapisz mapę, a potem usuń quest.');}
   return;
  }
  if(!confirmClick('Usunąć quest „'+find('quest',questId).data.name+'”?'))return;
  await run(async()=>{await remove('quest',questId);selectQuest(null);renderAll();app.status('Usunięto quest ze szkicu.');});
 }
 async function newQuest(mapId){
  if(!editable()){app.status('Najpierw kliknij „Rozpocznij edycję (utwórz szkic)”.');return null;}
  if(!discardQuest())return null;
  const map=defaultMap(mapId);
  if(!map){app.status('Najpierw utwórz mapę.');return null;}
  // Nazwę można wpisać przed kliknięciem; bez niej powstaje robocza do zmiany w formularzu.
  const name=newName.trim()||'Nowy quest · '+mapName(map);newName='';
  return await run(async()=>{
   const id=slugId(name,ofKind('quest').map(d=>d.id));
   await write('quest',id,{id,name:name.slice(0,200),mapId:map,steps:[{...blankStep(map),dialog:'Witaj, podróżniku!'}]});
   search='';selectQuest(id);renderAll();app.status('Dodano quest. Uzupełnij etapy i przypisz NPC.');return id;
  })??null;
 }
 function renderQuests(){
  if(!revision)return frame(app.hosts.quests);
  const all=ofKind('quest'),list=h('div',{className:'gme-side'});
  const fill=()=>list.replaceChildren(...all.filter(d=>(d.data.name+' '+d.id).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>String(a.data.name).localeCompare(String(b.data.name),'pl'))
   // Powtarzające się nazwy rozróżnia ID.
   .map(d=>withPicture(button(all.some(o=>o.id!==d.id&&o.data.name===d.data.name)?d.data.name+' ['+d.id+']':d.data.name,()=>{if(d.id!==questId&&discardQuest()){selectQuest(d.id);renderQuests();}},{className:d.id===questId?'active':''}),questArt(d.id),'📜')));
  fill();
  const searchBox=h('input',{type:'search',placeholder:'Szukaj questa',value:search,oninput:e=>{search=e.target.value;fill();}});
  searchBox.setAttribute('aria-label','Szukaj questa');
  const side=h('div',{className:'gme-side'},h('input',{placeholder:'Nazwa nowego questa (opcjonalnie)',value:newName,maxLength:200,oninput:e=>{newName=e.target.value;},disabled:!editable()}),button('+ Nowy quest',()=>newQuest(app.selectedMapId()),{disabled:!editable()}),h('strong',{textContent:'Istniejące questy ('+all.length+')'}),searchBox,list);
  let editor=help('Dodaj pierwszy quest.');dirtyNote=null;saveButton=null;
  if(quest){
   const locked=structureLocked(all,questId),pre=quest.legacyPrerequisite?.kind??'';
   const addStep=()=>button('+ Dodaj etap',()=>redo(()=>{const s=blankStep(quest.steps.at(-1)?.mapId??quest.mapId);quest.steps.push(s);openSteps.add(s);}),{disabled:!editable()||locked||quest.steps.length>=500});
   dirtyNote=help(questDirty?app.saveHint:'');dirtyNote.setAttribute('role','status');
   saveButton=button('Zapisz quest',saveQuest,{disabled:!editable()||!questDirty});
   editor=h('div',{},frozen(!editable(),fields(
     field('ID questa',questId,()=>{},{disabled:true}),field('Nazwa questa',quest.name,v=>{quest.name=v;touchQuest();}),
     field('Mapa powiązana',quest.mapId,v=>redo(()=>{quest.mapId=v;}),{choices:mapChoices()}),
     field('Wymagany wcześniejszy quest',pre,v=>redo(()=>{if(v)quest.legacyPrerequisite={kind:v};else delete quest.legacyPrerequisite;}),{choices:[['','Brak'],...named(all.filter(d=>d.id!==questId))]})),
     giverControl()),
    row(saveButton,addStep(),button('Zwiń wszystkie',()=>{for(const s of quest.steps)openSteps.delete(s);renderQuests();}),button('Rozwiń wszystkie',()=>{for(const s of quest.steps)openSteps.add(s);renderQuests();}),button('Usuń quest',deleteQuest,{className:'danger',disabled:!editable()})),
    dirtyNote,locked&&help('Inne misje odwołują się do numerów etapów: nie można dodawać, usuwać ani przestawiać etapów.'),
    ...quest.steps.map((s,i)=>stepCard(s,i,locked)),
    row(addStep()));
  }
  frame(app.hosts.quests,h('div',{className:'gme-split'},side,h('div',{className:'gme-card'},editor)));
 }

 // ---- moby i bossowie ----
 function enemyCard(mapId,variant){
  const boss=variant===null,id=enemyId(mapId,variant),saved=find('enemy',id),data=enemyEdits.get(id)??saved?.data;
  const card=h('div',{className:'gme-card'},h('h3',{textContent:boss?'Boss':'Expowisko · '+variantNames[variant-1]}));
  if(!data){
   card.append(help('Nie utworzono.'),row(button('Utwórz',()=>{
    const next=newEnemy(mapId,variant),base=find('enemy',enemyId(mapId,1))?.data.name;
    if(variant>1&&base)next.name=base+' ('+variantNames[variant-1]+')';
    enemyEdits.set(id,next);renderEnemies();
   },{disabled:!editable()})));
   return card;
  }
  const note=help(enemyEdits.has(id)?app.saveHint:'');
  // Kopia powstaje przy pierwszej zmianie; pola zapisują zawsze do tej samej.
  let working=enemyEdits.get(id);
  const touch=()=>{if(!working){working=structuredClone(saved.data);}enemyEdits.set(id,working);note.textContent=app.saveHint;saveEnemy.disabled=discard.disabled=false;return working;};
  const redraw=fn=>{fn(touch());renderEnemies();};
  const number=(label,value,write,extra={})=>field(label,value,v=>write(touch(),v),{type:'number',min:0,...extra});
  const optional=(group,key,label)=>number(label,data[group]?.[key],(d,v)=>{
   if(v!==undefined)(d[group]??={})[key]=v;else if(d[group]){delete d[group][key];if(group!=='stats'&&!Object.keys(d[group]).length)delete d[group];}
  });
  const group=boss?'stats':'combat';
 if(art){const portrait=art.picture(art.portraitUrl(data.name),'👾');portrait.className='gme-portrait';card.append(portrait);}
  const saveEnemy=button('Zapisz',()=>{
   if(!working.name?.trim())return app.status('Podaj nazwę przeciwnika.');
   const old=saved?.data.name,quests=!boss&&old&&old!==working.name?ofKind('quest').filter(q=>q.data.steps?.some(s=>s.requirement==='kill'&&s.mapId===mapId&&s.target===old)):[];
   return run(async()=>{await write('enemy',id,working);enemyEdits.delete(id);renderAll();app.status(quests.length?'Zapisano. Popraw cel „'+old+'” w questach: '+quests.map(q=>q.data.name).join(', '):'Zapisano przeciwnika w szkicu.');});
  },{disabled:!enemyEdits.has(id)});
  const discard=button('Odrzuć',()=>{enemyEdits.delete(id);renderEnemies();},{disabled:!enemyEdits.has(id)});
  const drops=data.drops;
  card.append(frozen(!editable(),
   fields(field('Nazwa',data.name,v=>{touch().name=v;}),number('Poziom',data.level,(d,v)=>{d.level=v;},{min:1}),
    boss&&number('Złoto',data.gold,(d,v)=>{d.gold=v;}),boss&&number('Doświadczenie',data.exp,(d,v)=>{d.exp=v;})),
   h('h4',{textContent:boss?'Statystyki':'Własne statystyki (puste = według poziomu mapy)'}),
   fields(...Object.entries({...statLabels,stunResistancePct:'Odporność na ogłuszenie (%)',...(boss?{}:{gold:'Złoto'})}).map(([key,label])=>optional(group,key,label))),
   boss&&h('h4',{textContent:'Zdolności specjalne (opcjonalne)'}),
   boss&&fields(optional('special','firstHalfHpAttackMultiplier','Mnożnik ataku w pierwszej połowie HP'),optional('special','healAmount','Regenerowane HP'),optional('special','healIntervalMs','Odstęp regeneracji (ms)')),
   h('h4',{textContent:'Łupy'}),
   !boss&&check('Własna tabela łupów (bez niej: standardowa)',Array.isArray(drops),on=>redraw(d=>{if(on)d.drops=[];else delete d.drops;})),
   ...(drops??[]).map((r,i)=>row(
    field('Przedmiot lub cząsteczka',r.itemId,v=>{touch().drops[i].itemId=v;},{choices:choose(named([...ofKind('item'),...particleRows()]))}),
    number('Szansa (%)',r.chancePct,(d,v)=>{d.drops[i].chancePct=v;},{max:100}),
    number('Ilość',r.quantity,(d,v)=>{d.drops[i].quantity=v;},{min:1}),
    button('Usuń z łupów',()=>redraw(d=>{d.drops.splice(i,1);}),{className:'danger'}))),
   Array.isArray(drops)&&row(button('+ Dodaj przedmiot',()=>redraw(d=>{d.drops.push({itemId:'',quantity:1,chancePct:100});})),
    multiButton(()=>({options:named([...ofKind('item'),...particleRows()]),taken:drops.map(r=>r.itemId),limit:listLimits.enemyDrops-drops.length,
     fields:[{key:'chancePct',label:'Szansa (%)',value:100,min:0,max:100},{key:'quantity',label:'Ilość',value:1,min:1,step:1}],
     add:(ids,{chancePct,quantity})=>redraw(d=>{d.drops.push(...ids.map(itemId=>({itemId,quantity,chancePct})));})}))),
   note,row(saveEnemy,discard)));
  return card;
 }
 function renderEnemies(){
  if(!revision)return frame(app.hosts.enemies);
  enemyMap=defaultMap(enemyMap);
  const map=mapOf(enemyMap);
  const picker=fields(field('Mapa',enemyMap??'',v=>{enemyMap=v;renderEnemies();},{choices:mapChoices()}));
  frame(app.hosts.enemies,picker,...(map?[
   !map.mobs&&help('Na tej mapie nie ma znacznika expowiska — moby nie pojawią się, dopóki go nie dodasz.'),
   !map.boss&&help('Na tej mapie nie ma znacznika bossa — boss nie pojawi się, dopóki go nie dodasz.'),
   ...[1,2,3,null].map(variant=>enemyCard(map.id,variant))]:[help('Brak map.')]));
 }

 // ---- przedmioty na mapie ----
 const discardPickup=()=>!pickupDirty||confirmClick('Odrzucić niezapisane zmiany przedmiotu?');
 function selectPickup(id){
  const d=find('pickup',id);
  pickupId=d?.id??null;pickup=d?structuredClone(d.data):null;pickupDirty=false;
 }
 const itemName=id=>find('item',id)?.data.name??id;
 function renderPickups(){
  if(!revision)return frame(app.hosts.pickups);
  pickupMap=defaultMap(pickupMap);
  const map=mapOf(pickupMap),list=ofKind('pickup').filter(d=>d.data.mapId===pickupMap);
  const picker=fields(field('Mapa',pickupMap??'',v=>{if(discardPickup()){pickupMap=v;selectPickup(null);}renderPickups();},{choices:mapChoices()}));
  if(!map)return frame(app.hosts.pickups,picker,help('Brak map.'));
  const side=h('div',{className:'gme-side'},...list.map(d=>withPicture(button(itemName(d.data.itemId)+' ×'+d.data.amount,()=>{if(d.id!==pickupId&&discardPickup()){selectPickup(d.id);renderPickups();}},{className:d.id===pickupId?'active':''}),itemArt(d.data.itemId),'📦')),
   button('+ Dodaj przedmiot',()=>{
    if(!discardPickup())return;
    pickupId=null;pickup={id:slugId('pickup-'+map.id,ofKind('pickup').map(d=>d.id)),mapId:map.id,itemId:'',amount:1,when:'always'};pickupDirty=true;renderPickups();
   },{disabled:!editable()}));
  const p=pickup;
  const touch=()=>{pickupDirty=true;save.disabled=false;note.textContent=app.saveHint;};
  const redraw=fn=>{fn();pickupDirty=true;renderPickups();};
  const note=help(pickupDirty?app.saveHint:'');
  const save=button('Zapisz przedmiot',()=>{
   const problem=pickupProblem(p);if(problem)return app.status(problem);
   return run(async()=>{await write('pickup',p.id,p);selectPickup(p.id);renderAll();app.status('Zapisano przedmiot na mapie w szkicu.');});
  },{disabled:!pickupDirty});
  const dots=[...list.filter(d=>d.id!==pickupId).map(d=>({x:d.data.x,y:d.data.y,color:'#b9c8d2',label:itemName(d.data.itemId)})),
   ...(p&&Number.isFinite(p.x)?[{x:p.x,y:p.y,color:'#ffc45d',big:true,label:itemName(p.itemId)}]:[])];
  const canvas=preview(map,dots,p&&((x,y)=>redraw(()=>{const at=pickPoint(map,x,y,0);p.x=at.x;p.y=at.y;})));
  let form=help('Wybierz przedmiot z listy albo dodaj nowy.');
  if(p){
   const steps=find('quest',p.questId)?.data.steps??[];
   form=frozen(!editable(),fields(
    field('Przedmiot',p.itemId,v=>redraw(()=>{p.itemId=v;}),{choices:choose(named(ofKind('item')))}),
    field('Ilość (1–100)',p.amount,v=>{p.amount=v;touch();},{type:'number',min:1,max:100}),
    field('X (px)',p.x,v=>{p.x=v;touch();},{type:'number',min:0,max:map.sizeX*32}),
    field('Y (px)',p.y,v=>{p.y=v;touch();},{type:'number',min:0,max:map.sizeY*32}),
    field('Kiedy się pojawia',p.when,v=>redraw(()=>{p.when=v;if(v==='always')delete p.questId;if(['always','complete'].includes(v))delete p.stage;else p.stage??=0;}),{choices:Object.entries(whenLabels)}),
    p.when!=='always'&&field('Quest',p.questId,v=>redraw(()=>{p.questId=v;if(p.stage!==undefined)p.stage=0;}),{choices:choose(named(ofKind('quest')))}),
    ['accepted','after'].includes(p.when)&&field('Etap',p.stage,v=>{p.stage=Number(v);touch();},{choices:steps.map((s,i)=>[i,summary(s,i)])})),
    note,row(save,button('Usuń przedmiot',()=>{
     if(!pickupId){selectPickup(null);return renderPickups();}
     if(confirmClick('Usunąć ten przedmiot z mapy?'))return run(async()=>{await remove('pickup',pickupId);selectPickup(null);renderAll();app.status('Usunięto przedmiot ze szkicu.');});
    },{className:'danger'})));
  }
  frame(app.hosts.pickups,picker,h('div',{className:'gme-split'},side,h('div',{className:'gme-card'},form,p&&help('Kliknij mapę, aby ustawić miejsce.'),canvas)));
 }

 function show(tab,{mapId,questId:wanted,enemyMode}={}){
  if(tab==='quests'){
   if(wanted&&wanted!==questId&&find('quest',wanted)&&discardQuest())selectQuest(wanted);
  }else if(tab==='enemies'){
   if(mapId)enemyMap=mapId;
  }else if(mapId&&mapId!==pickupMap&&discardPickup()){pickupMap=mapId;selectPickup(null);}
  renderers[tab]?.();
  if(tab==='enemies'&&enemyMode==='boss')app.hosts.enemies.lastElementChild?.scrollIntoView({block:'start'});
 }
 const rows=kind=>()=>ofKind(kind).map(({id,data})=>({id,data}));
 return {load,show,newQuest,reset,quests:rows('quest'),traders:()=>ofKind('combat_rules').find(d=>d.id==='shops')?.data.traders??[],smiths:()=>ofKind('combat_rules').find(d=>d.id==='blacksmiths')?.data.smiths??[],markTraders:()=>ofKind('combat_rules').find(d=>d.id==='mark_rules')?.data.keepers??[],keepers:()=>ofKind('combat_rules').find(d=>d.id==='keepers')?.data.keepers??[],hunters:()=>ofKind('combat_rules').find(d=>d.id==='headhunters')?.data.hunters??[],enemies:rows('enemy'),pickups:rows('pickup'),hasUnsaved,unsaved,saveAll};
}
