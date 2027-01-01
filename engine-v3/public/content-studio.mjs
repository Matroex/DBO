import {fitsItemRace,allowedItemRaces} from './item-categories.mjs';
import {itemCategoryLabels,itemCategories,isEquipmentSlot} from './item-categories.mjs';
import {saveSections,saveSummary,unsavedText} from '/creator-save.mjs';
import {displayNumber} from './display-number.mjs';
import {bonusName,creatorBonuses} from './bonus-labels.mjs';
import {confirmClick} from '/confirm-click.mjs';
import {requiredExperience,validateExperienceRules} from '/progression.js';
import {createShell} from '/creator-shell.mjs';
import {raceLabels} from './race-labels.mjs';
import {picture} from '/creator-gallery.mjs';
import {pickMany,multiButton,listLimits} from '/creator-multi.mjs';
import {createMedalPanel} from '/creator-medals.mjs';
import {creatorSections} from '/creator-sections.mjs';
import {createParticlePanel} from '/creator-particles.mjs';
import {createSetPanel} from '/set-panel.mjs';
import {createBossPanel,createGroupBossPanel} from '/boss-panel.mjs';
import {uploadPng} from '/asset-upload.mjs';
import {createTechniquePanel} from '/creator-techniques.mjs';
import {itemStatuses,stateText} from '/item-status.mjs';
let bossDailyDirty=false,coreRulesDirty=false,signRulesDirty=false;
let enemySelected=null,enemyWorking=null,enemyDirty=false;
let smithWorking=null,smithDirty=false;
let upWorking=null,upSelection=null,upDirty=false,reforgeTargetLevel=null,reforgeDefaults=[];
let craftSelected=null,craftWorking=null,craftDirty=false;
let itemArtCatalog=[];
let itemWorking=null,itemSelected=null,itemDirty=false;
let planCatalog={},planPools={pvp:{},lost:[]},planWorking=null,planDirty=false;
import {jsonForm} from './json-form.mjs';
import {travelOrderForm} from './travel-order-form.mjs';
import {shopForm} from './shop-form.mjs';
import {forgeForm} from './forge-form.mjs';
import {hunterForm} from './hunter-form.mjs';
import {storageForm} from './storage-form.mjs';
import {markForm} from './mark-form.mjs';
import {chestForm} from './chest-form.mjs';
import {knowledgeForm} from './knowledge-form.mjs';
import {knowledgeEntries,bonusDepartments,effectName} from './knowledge-bonuses.mjs';
import {knowledgeRuleId,defaultKnowledgeRules,commonLayers} from './knowledge-rules.mjs';
import {zeniPackForm} from './zeni-pack-form.mjs';
import {cardForm} from './card-form.mjs';
import {abilityPatterns,badSentence} from '/card-abilities.mjs';
import {createCreatorTools} from './creator-tools.mjs';
const el=id=>document.getElementById(id),root='/api/v1/gm/content-studio';
const requirements=['none','story','level','kill','boss','item','upgrade','quest','climb','quest-victory','spirit-point','white-belt','training','loot','catch-monkey','hit-grasshopper'];
const requirementLabels={'catch-monkey':'Złap małpę','hit-grasshopper':'Uderz pasikonika',loot:'Zdobądź przedmiot z potwora',none:'Rozmowa / dotarcie na miejsce',training:'Trenuj x godzin',story:'Walka fabularna',level:'Wymagany poziom',kill:'Pokonaj moby',boss:'Pokonaj bossa',item:'Zbierz i oddaj przedmiot',upgrade:'Ulepsz przedmiot',quest:'Ukończona inna misja',climb:'Wspinaczka','quest-victory':'Wygrana walka z innej misji','spirit-point':'Punkty rozwoju duchowego (ilość w polu „Liczba”)','white-belt':'Wymiana białego pasa'};
el('requirement').replaceChildren(...requirements.map(v=>new Option(requirementLabels[v],v)));
// Podpowiedzi celu z katalogu zależnie od rodzaju wymagania.
function targetOptions(s){
 const enemies=mode=>definitions.filter(d=>d.kind==='enemy'&&d.data.mode===mode&&d.data.mapId===s.mapId);
 const rows=s.requirement==='item'||s.requirement==='loot'||s.requirement==='upgrade'?definitions.filter(d=>d.kind==='item').map(d=>[d.id,d.data.name]):s.requirement==='boss'?enemies('boss').map(d=>[d.id,d.data.name]):s.requirement==='kill'?enemies('mob').map(d=>[d.data.name,d.data.name]):[];
 el('targetOptions').replaceChildren(...Array.from(new Map(rows),([value,label])=>new Option(label??value,value)));
}
function renderPrerequisite(){
 const select=el('questRequires');
 select.replaceChildren(new Option('Brak',''),...definitions.filter(d=>d.kind==='quest'&&d.id!==selected).map(d=>new Option(d.data.name+' ['+d.id+']',d.id)));
 select.value=working?.legacyPrerequisite?.kind??'';
}
let maps=[],review=null,publishedId=null,canPublish=false;
let techniquePanel;
let pickupId=null,pickupDirty=false;
let token=null,revision=null,definitions=[],selected=null,working=null,index=0,busy=false,dirty=false,rawDirty=false;
const status=s=>el('status').textContent=s;
async function request(path,payload){
 const response=await fetch(path,{method:payload===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(payload===undefined?{}:{'Content-Type':'application/json'})},...(payload===undefined?{}:{body:JSON.stringify(payload)}),cache:'no-store'});
 const data=await response.json();if(!response.ok)throw Object.assign(Error(data.error??'request_failed'),{details:data.details});return data;
}
const editable=()=>revision?.status==='draft';
// Kreator map w ramce korzysta z tej samej sesji.
window.dboCreatorRequest=(path,payload)=>request(path,payload);
// Kreator map zapisał treść: wczytaj ją tylko bez własnych zmian. Inaczej zostaje stara podstawa,
// więc zapis z panelu da konflikt zamiast po cichu nadpisać pracę z kreatora.
window.dboCreatorContentChanged=revisionId=>{
 if(!hasUnsavedChanges())void run(async()=>load(await request(root+'/revision/'+encodeURIComponent(revisionId)),true));
};
// Klik w narzędziu czeka na odświeżenie w tle: samo `run` porzuca pracę, gdy trwa inna, więc klik by przepadł.
const creator=createCreatorTools({el,root,request,run:fn=>idle().then(()=>run(fn)),status:s=>status(s),
 state:()=>({revision,definitions,publishedId,canPublish,editable:editable(),maps,token,dirty:hasUnsavedChanges()}),
 reload:async data=>{load(data??await request(root),data!==undefined&&data.revision.status!=='published');if(!editable())try{await ensureEditing();}catch(e){status('Błąd: '+e.message);}},
 saveAll:()=>saveAll(),
 hasUnsaved:()=>revision?unsavedLabels().length>0:false,
 item:()=>({id:itemSelected,data:itemWorking}),
 selectItem:id=>{itemSelected=id;itemWorking=itemOriginal()?structuredClone(itemOriginal().data):null;itemDirty=false;itemList();renderItemEditor();controls();},
 newItem:data=>{itemSelected=null;itemWorking=data;el('itemSelect').value='';renderItemEditor();itemChanged();},
 quest:()=>({id:selected,data:working,step:index}),
 selectQuest:id=>{select(id);},
 openMaps:()=>shell.select('mapsPanel'),
 changeQuest:fn=>{if(!mutable()||lockedStructure())return;index=fn(working,index)??index;dirty=true;render();}
});
const mutable=()=>editable()&&working&&!busy&&!rawDirty;
const blankStep=mapId=>({mapId,dialog:'',button:'Dalej',requirement:'none',target:'',count:1,rewards:[]});
const rewardTypes=['none','item','stat-all','stat-defense','exp','gold','premium','technique-damage-pct','missing-exp-pct','level-exp-pct','max-hp','max-ki','attack-speed-pct','dragon-coins','stat-ki','stat-strength','stat-speed','stat-endurance','stat-intelligence','divine-ki','technique-unlock','technique-ascension','random-orb'];
function changed(){el('auditPanel').hidden=true;dirty=true;el('raw').value=JSON.stringify(working.steps[index],null,2);controls();}
function field(parent,label,value,change,{numeric=false,choices=null,list=null}={}){
 const wrap=document.createElement('label');wrap.textContent=label;
 const input=document.createElement(choices?'select':'input');
 if(choices)input.replaceChildren(...choices.map(x=>new Option(x,x)));
 else if(numeric){input.type='number';input.step='any';}
 if(list)input.setAttribute('list',list);
 input.value=value??'';input.disabled=!mutable();
 input.oninput=()=>{if(mutable())change(numeric?Number(input.value):input.value);};
 wrap.append(input);parent.append(wrap);
}
function renderSpecial(){
 renderLocation();
 const s=working.steps[index],e=el('storyEnemyFields'),r=el('rewardFields');e.replaceChildren();r.replaceChildren();
 if(s.requirement==='story'||s.enemy){
  if(!s.enemy){const b=document.createElement('button');b.textContent='Dodaj przeciwnika';b.onclick=()=>{if(mutable()){s.enemy={name:'Nowy przeciwnik',race:'Człowiek',level:1,strength:0,speed:0,endurance:0,intelligence:0,ki:0,attack:0,defense:0,hp:1,maxKi:0};changed();renderSpecial();}};e.append(b);}
  else for(const [k,label] of Object.entries({name:'Nazwa',race:'Rasa',level:'Poziom',strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI',attack:'Atak',defense:'Obrona',hp:'HP',maxKi:'Maks. KI'}))field(e,label,s.enemy[k],v=>{s.enemy[k]=v;changed();},{numeric:!['name','race'].includes(k)});
 }
 const rows=Array.isArray(s.rewards)?s.rewards:s.rewardType&&s.rewardType!=='none'?[{type:s.rewardType,item:s.rewardItem,amount:s.rewardAmount}]:[];
 const promote=()=>{if(!Array.isArray(s.rewards)){s.rewards=rows;delete s.rewardType;delete s.rewardItem;delete s.rewardAmount;}};
 rows.forEach((reward,i)=>{
  const line=document.createElement('div');line.className='fields';
  field(line,'Typ',reward.type,v=>{promote();reward.type=v;if(v==='random-orb'||v==='technique-ascension'){reward.amount=1;delete reward.enhancement;delete reward.item;}if(v==='technique-unlock'){reward.amount=1;delete reward.enhancement;reward.item=definitions.find(d=>d.kind==='technique')?.id??'';}changed();renderSpecial();},{choices:rewardTypes});
  if(reward.type==='technique-unlock'){
   const wrap=document.createElement('label');wrap.textContent='Technika do odblokowania';
   const select=document.createElement('select');select.append(new Option('Wybierz technikę',''));
   for(const d of definitions.filter(d=>d.kind==='technique'))select.append(new Option(d.data.name??d.id,d.id));
   select.value=reward.item??'';select.disabled=!mutable();select.onchange=()=>{if(mutable()){promote();reward.item=select.value;reward.amount=1;changed();}};wrap.append(select);line.append(wrap);
  }else{
   if(reward.type==='item')field(line,'Przedmiot',reward.item,v=>{promote();reward.item=v;changed();},{list:'itemOptions'});
   field(line,'Ilość / wartość',reward.amount,v=>{promote();reward.amount=v;changed();},{numeric:true});
  }
  if(reward.type==='item')field(line,'Ulepszenie',reward.enhancement??0,v=>{promote();reward.enhancement=v;changed();},{numeric:true});
  const wrap=document.createElement('label');wrap.textContent='Rasa';
  const race=document.createElement('select');race.append(new Option('Wszystkie rasy',''),...Object.entries(raceLabels).map(([value,label])=>new Option(label,value)));
  race.value=reward.race??'';race.disabled=!mutable();race.onchange=()=>{if(mutable()){promote();if(race.value)reward.race=race.value;else delete reward.race;changed();}};wrap.append(race);line.append(wrap);
  const remove=document.createElement('button');remove.textContent='Usuń nagrodę';remove.onclick=()=>{if(mutable()){promote();s.rewards.splice(i,1);changed();renderSpecial();}};line.append(remove);r.append(line);
 });
}
function renderLocation(){
 const s=working.steps[index],p=el('locationFields'),r=el('requirementFields');p.replaceChildren();r.replaceChildren();
 const map=maps.find(m=>m.id===s.mapId);
 const info=document.createElement('p');info.textContent=map?'NPC na mapie: '+(map.npc.map(n=>n.label||n.id||'NPC').join(', ')||'brak'):'Mapa nie występuje w aktualnym katalogu';p.append(info);
 const action=(parent,label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>{if(mutable()){fn();changed();renderSpecial();}};parent.append(b);};
 if(s.point){field(p,'Punkt X',s.point.x,v=>{s.point.x=v;changed();},{numeric:true});field(p,'Punkt Y',s.point.y,v=>{s.point.y=v;changed();},{numeric:true});action(p,'Usuń punkt',()=>delete s.point);}
 else action(p,'Dodaj punkt misji',()=>{s.point={x:0,y:0};});
 if(map?.npc.length){const list=document.createElement('select');list.append(new Option('Wybierz pozycję NPC',''));map.npc.forEach((n,i)=>list.append(new Option(n.label||n.id||'NPC',String(i))));list.onchange=()=>{if(mutable()&&list.value!==''){const n=map.npc[Number(list.value)];if(Number.isFinite(n.x)&&Number.isFinite(n.y)){s.point={x:n.x,y:n.y};changed();renderSpecial();}}};p.append(list);}
 if(s.teleport){field(p,'Mapa docelowa',s.teleport.mapId,v=>{s.teleport.mapId=v;changed();},{list:'mapOptions'});action(p,'Usuń teleport',()=>delete s.teleport);}
 else action(p,'Dodaj teleport do punktu startowego',()=>{s.teleport={mapId:s.mapId,mode:'spawn',x:0,y:0};});
 if(['quest','quest-victory'].includes(s.requirement)){
 const ids=definitions.filter(d=>d.kind==='quest'&&d.id!==selected).map(d=>d.id);field(r,'Wymagana misja',s.requiredQuestId,v=>{s.requiredQuestId=v;changed();},{choices:['',...ids]});
 if(s.requirement==='quest-victory')field(r,'Numer etapu (od 0)',s.requiredStepIndex,v=>{s.requiredStepIndex=v;changed();},{numeric:true});}
 if(s.requirement==='climb'){action(r,'Ustaw wspinaczkę',()=>{s.target='high-tower';s.climb??={startButton:'Wchodzimy',goal:'Dotrzyj na szczyt wieży',rewardOnClear:true};el('target').value=s.target;});if(s.climb){field(r,'Przycisk startu',s.climb.startButton,v=>{s.climb.startButton=v;changed();});field(r,'Cel wspinaczki',s.climb.goal,v=>{s.climb.goal=v;changed();});}}
 if(s.requirement==='catch-monkey'||s.requirement==='hit-grasshopper'){action(r,'Ustaw minigrę',()=>{s.target='';s.count=1;s.game??={seconds:60,speed:100};el('target').value='';el('count').value=1;});if(s.game){field(r,'Czas na próbę (s, 10–600)',s.game.seconds,v=>{s.game.seconds=v;changed();},{numeric:true});field(r,'Szybkość zwierzaka (%, 50–150)',s.game.speed,v=>{s.game.speed=v;changed();},{numeric:true});}}
 if(s.requirement==='white-belt')action(r,'Ustaw wymianę pasa',()=>{s.target='starter-white-belt';s.count=1;s.inventoryOnly=true;el('target').value=s.target;el('count').value=1;});
 if(s.requirement==='upgrade'){
  action(r,'Ustaw regułę ulepszenia',()=>{s.upgradePolicy??={selection:'any',mode:'absolute',value:1,slots:['bron']};s.count=1;});
  if(s.upgradePolicy){
   const p=s.upgradePolicy;
   field(r,'Wybór przedmiotu',p.selection,v=>{p.selection=v;if(v==='any'&&p.mode==='exact')p.mode='absolute';changed();renderSpecial();},{choices:['any','specific']});
   field(r,'Tryb ulepszenia',p.mode,v=>{p.mode=v;changed();renderSpecial();},{choices:p.selection==='any'?['absolute','relative']:['absolute','relative','exact']});
   if(p.selection==='specific')field(r,'Przedmiot',s.target,v=>{s.target=v;changed();},{list:'itemOptions'});
   else field(r,'Sloty (oddzielone przecinkiem)',(p.slots??[]).join(','),v=>{p.slots=v.split(',').map(x=>x.trim()).filter(Boolean);changed();});
   if(p.mode==='exact'){
    field(r,'Poziom początkowy',s.upgradeFrom??0,v=>{s.upgradeFrom=v;changed();},{numeric:true});
    field(r,'Poziom docelowy',s.upgradeTo??1,v=>{s.upgradeTo=v;changed();},{numeric:true});
   }else field(r,p.mode==='relative'?'Liczba dodawanych poziomów':'Poziom docelowy',p.value,v=>{p.value=v;changed();},{numeric:true});
  }else{
   field(r,'Przedmiot',s.target,v=>{s.target=v;changed();},{list:'itemOptions'});
   field(r,'Poziom początkowy',s.upgradeFrom??0,v=>{s.upgradeFrom=v;changed();},{numeric:true});
   field(r,'Poziom docelowy',s.upgradeTo??1,v=>{s.upgradeTo=v;changed();},{numeric:true});
  }
 }
 for(const [i,x] of (s.additionalItems??[]).entries()){field(r,'Dodatkowy przedmiot',x.itemId,v=>{x.itemId=v;changed();},{list:'itemOptions'});field(r,'Ilość dodatkowa',x.quantity,v=>{x.quantity=v;changed();},{numeric:true});action(r,'Usuń wymaganie',()=>s.additionalItems.splice(i,1));}
 action(r,'Dodaj wymagany przedmiot',()=>{(s.additionalItems??=[]).push({itemId:'',quantity:1});});
 r.append(multiButton(()=>({options:itemOptionPairs(),taken:(s.additionalItems??[]).map(x=>x.itemId),
  fields:[{key:'quantity',label:'Ilość',value:1,min:1,step:1}],
  add:(ids,{quantity})=>{(s.additionalItems??=[]).push(...ids.map(itemId=>({itemId,quantity})));changed();renderSpecial();}})));
}
function lockedStructure(){return definitions.some(d=>d.kind==='quest'&&d.data.steps?.some(s=>s.requirement==='quest-victory'&&s.requiredQuestId===selected))||definitions.some(d=>d.kind==='quest'&&d.data.legacyPrerequisite?.kind===selected&&d.data.legacyPrerequisite.stage!==undefined);}

const sections=()=>creatorSections({
 raw:()=>rawDirty,quest:()=>dirty,questName:()=>working?.name,technique:()=>techniquePanel.isDirty(),pickup:()=>pickupDirty,plan:()=>planDirty,
 item:()=>itemDirty,itemName:()=>itemWorking?.name,craft:()=>craftDirty,craftName:()=>craftWorking?.name,upgrade:()=>upDirty,smith:()=>smithDirty,
 particles:()=>particlePanel.isDirty(),medals:()=>medals.isDirty(),enemy:()=>enemyDirty,enemyName:()=>enemyWorking?.name,
 bossDaily:()=>bossDailyDirty,coreRules:()=>coreRulesDirty,signRules:()=>signRulesDirty,sets:()=>setPanel.isDirty(),
 bosses:()=>bossPanel.isDirty(),groupBosses:()=>groupBossPanel.isDirty()
});
function hasUnsavedChanges(){return sections().some(s=>s.dirty());}
function controls(){
 bossDailyControls();medals.controls();setPanel.controls();bossPanel.controls();groupBossPanel.controls();particlePanel.controls();coreRulesControls();signRulesControls();
 enemyControls();
 smithControls();
 upControls();
 craftControls();
 itemControls();
 planControls();
 pickupControls();
 techniquePanel.controls();
 el('workspace').hidden=!revision;el('logout').hidden=!token;el('login').hidden=!!token;
 for(const n of el('login').elements)n.disabled=busy;
 for(const id of ['draft','resume','resumeId','search','quests','steps','logout'])el(id).disabled=busy;
 el('draft').disabled=busy||!publishedId;
 el('audit').disabled=busy||!revision;
 const reviewed=review?.revisionId===revision?.id&&review?.ok&&typeof review.fingerprint==='string'&&!hasUnsavedChanges()&&!el('auditPanel').hidden;
 el('publish').disabled=!canPublish||busy||!reviewed||!editable()||!publishedId;
 el('restore').disabled=!canPublish||busy||!reviewed||revision?.status!=='archived'||!publishedId;
 el('history').disabled=busy||!revision;
 el('historyList').disabled=busy;el('openHistory').disabled=busy||!el('historyList').value;
 el('draft').disabled=busy||editable();el('draft').hidden=!revision||editable();el('save').disabled=busy||!editable()||!dirty||rawDirty;
 for(const id of ['name','mapId','dialog','button','stepMap','requirement','target','count','raw','applyRaw'])el(id).disabled=busy||!editable()||!working;
 el('applyRaw').disabled=busy||!editable()||!rawDirty;
 for(const id of ['newId','newName','newMap','createQuest'])el(id).disabled=busy||!editable()||dirty||rawDirty;
 for(const id of ['addStep','removeStep','addReward','addRewards','questRequires'])el(id).disabled=!mutable();
 el('addStep').disabled=!mutable()||working.steps.length>=500||lockedStructure();
 el('removeStep').disabled=!mutable()||working.steps.length<=1||lockedStructure();
 for(const id of ['name','mapId','dialog','button','stepMap','requirement','target','count'])el(id).disabled=!mutable();
 for(const n of document.querySelectorAll('#storyEnemyFields input,#storyEnemyFields button,#rewardFields input,#rewardFields select,#rewardFields button,#locationFields input,#locationFields button,#locationFields select,#requirementFields input,#requirementFields select,#requirementFields button'))n.disabled=!mutable();
 el('revision').textContent=revision?'Wersja '+revision.revision+' · '+(editable()?'szkic':'tylko odczyt')+' · '+revision.id+(dirty?' · niezapisane zmiany':''):'';
 refreshSaveBar();
}
function list(){
 const q=el('search').value.toLowerCase();el('quests').replaceChildren(...definitions.filter(d=>d.kind==='quest'&&(d.id===selected||(d.data.name+' '+d.id).toLowerCase().includes(q))).map(d=>new Option(d.data.name+' ['+d.id+']',d.id)));
 el('quests').value=selected??'';
}
function render(){
 if(dirty||rawDirty)el('auditPanel').hidden=true;
 if(!working)return;
 el('title').textContent=working.name+' ['+working.id+']';el('name').value=working.name;el('mapId').value=working.mapId;
 el('steps').replaceChildren(...working.steps.map((s,i)=>new Option((i+1)+'. '+s.button,String(i))));el('steps').value=String(index);
 const s=working.steps[index];el('stepTitle').textContent='Etap '+(index+1);
 for(const [id,key] of Object.entries({dialog:'dialog',button:'button',stepMap:'mapId',requirement:'requirement',target:'target',count:'count'}))el(id).value=s[key]??'';
 el('raw').value=JSON.stringify(s,null,2);rawDirty=false;renderPrerequisite();targetOptions(s);renderSpecial();controls();
}
el('questRequires').onchange=()=>{if(!mutable())return;const kind=el('questRequires').value;if(kind)working.legacyPrerequisite={kind};else delete working.legacyPrerequisite;changed();};
function select(id){el('auditPanel').hidden=true;const d=definitions.find(d=>d.kind==='quest'&&d.id===id);selected=d?.id??null;working=d?structuredClone(d.data):null;index=0;dirty=false;rawDirty=false;list();render();controls();}
let shell=null;
function load(data,isDraft=false){creator.loaded();review=null;revision={...data.revision,status:data.revision.status??(isDraft?'draft':'published')};if(revision.status==='published')publishedId=revision.id;definitions=data.definitions;loadBossDaily();medals.load();setPanel.load();bossPanel.load();groupBossPanel.load();particlePanel.load();loadCoreRules();loadSignRules();loadEnemyEditor();loadSmithEditor();loadItems();loadCrafts();loadUpgrades();loadPlanRules();techniquePanel.load();loadPickups();el('itemOptions').replaceChildren(...definitions.filter(d=>d.kind==='item').map(d=>new Option(d.data.name??d.id,d.id)));select((definitions.find(d=>d.kind==='quest'&&d.id===selected)??definitions.find(d=>d.kind==='quest'))?.id);}
// [57n] Odrzucony opis karty: serwer wskazuje kartę i zdanie, którego silnik nie zna.
const errorText=e=>e.details?.cards?.map(c=>'karta „'+c.name+'” ['+c.id+']: nierozpoznane zdanie „'+c.sentence+'”').join('; ')??e.message;
async function run(fn){if(busy)return;busy=true;controls();try{await fn();}catch(e){status('Błąd: '+errorText(e));}finally{busy=false;controls();}}
const discard=()=>!hasUnsavedChanges()||confirmClick('Odrzucić niezapisane zmiany? (Albo kliknij „Zapisz wszystko” u góry, żeby je zachować.)');

// ---- Jeden zapis dla wszystkiego ----
// Szkic roboczy jest zawsze otwarty do edycji: nie trzeba osobno klikać „Rozpocznij edycję”.
async function ensureEditing(){
 if(editable()||!publishedId||!canPublish)return false;
 const current=(await request(root+'/drafts')).drafts.find(d=>d.current);
 const data=await request(current?root+'/revision/'+encodeURIComponent(current.id):root+'/draft',current?undefined:{expectedPublishedId:publishedId});
 load(data,true);
 el('mapsFrame').contentWindow?.dboContentRefresh?.();
 return true;
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const idle=async()=>{for(let i=0;i<400&&busy;i++)await sleep(25);};
// Przycisk zapisu danej sekcji: klika go (tak jak człowiek) i czeka, aż skończy.
const press=id=>async()=>{await idle();const b=el(id);if(b.disabled)throw Error('zapis jest teraz niedostępny');b.click();await idle();};
const outerSections=()=>sections().map(s=>({...s,save:s.button==='applyRaw'?async()=>{el('applyRaw').click();}:press(s.button)}));
const frameWindow=()=>{try{return el('mapsFrame').contentWindow;}catch{return null;}};
function unsavedLabels(){
 let inner=[];try{inner=frameWindow()?.dboUnsaved?.().what??[];}catch{}
 return [...inner,...outerSections().filter(s=>s.dirty()).map(s=>s.label)];
}
let saving=null;
function refreshSaveBar(){
 const labels=revision?unsavedLabels():[];
 const state=el('saveState'),button=el('saveAll');
 state.textContent=revision?(saving?'⏳ Zapisuję…':unsavedText(labels)):'';
 state.classList.toggle('pending',labels.length>0);
 button.disabled=!revision||!!saving||!labels.length;
 button.textContent=saving?'⏳ Zapisuję…':labels.length?'💾 Zapisz wszystko ('+labels.length+')':'💾 Wszystko zapisane';
 button.title=labels.length?'Zapisuje wszystkie zmiany naraz: '+labels.join(', ')+' (Ctrl+S).':'Nie ma nic do zapisania.';
 button.classList.toggle('pending',labels.length>0);
}
// Zapisuje mapy, questy, przeciwników, przedmioty i wszystkie formularze, jednym kliknięciem.
function saveAll(){
 if(saving)return saving;
 saving=(async()=>{
  try{
   await idle();
   refreshSaveBar();
   const inner=frameWindow()?.dboSaveEverything?await frameWindow().dboSaveEverything():{ok:true,saved:[],problems:[]};
   const outer=await saveSections(outerSections(),{failure:()=>el('status').textContent});
   const result={ok:inner.ok&&outer.ok,saved:[...inner.saved,...outer.saved],problems:[...inner.problems,...outer.problems]};
   // Jedno, dokończone odświeżenie definicji po zapisie: kolejne zapisy i publikacja nie trafią w nieaktualne dane ani w trwający reload.
   if(result.saved.length&&result.ok){
    await frameWindow()?.dboContentRefresh?.();
    await idle();
    load(await request(root+'/revision/'+encodeURIComponent(revision.id)),true);
   }
   await idle();
   status(saveSummary(result));
   return result;
  }catch(e){const result={ok:false,saved:[],problems:[e.message]};status(saveSummary(result));return result;}
  finally{saving=null;controls();}
 })();
 refreshSaveBar();
 return saving;
}
window.dboSaveAll=saveAll;
el('saveAll').onclick=()=>void saveAll();
// Opublikuj: najpierw zapisz wszystko, potem otwórz Publikację i od razu sprawdź zmiany.
el('goRelease').onclick=async()=>{
 const result=await saveAll();if(!result.ok)return;
 shell.select('releasePanel');await idle();el('releaseReview').click();
};
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();document.activeElement?.blur?.();void saveAll();}
});
// Zmiany w kreatorze map nie zgłaszają się same, więc pasek stanu odświeża się co chwilę.
setInterval(refreshSaveBar,400);
async function openStudio(){
 const [data,catalog,account]=await Promise.all([request(root),request(root+'/catalog'),request('/api/v1/auth/me')]);
 canPublish=account.roles?.includes('admin')===true;
 maps=catalog.maps;
 medals.load({metrics:catalog.medalMetrics??{},bonuses:catalog.medalBonuses??{},tiers:catalog.medalTierNames??[]});
 transformationForms=catalog.transformationForms??[];
 reforgeTargetLevel=catalog.reforgeTargetLevel;reforgeDefaults=catalog.reforgeTargets??[];
 planCatalog=catalog.planBonuses??{};planPools=catalog.planPools??planPools;
 itemArtCatalog=Array.isArray(catalog.itemArt)?catalog.itemArt:[];
 const uploaded=await request('/api/v1/gm/assets');
 itemArtCatalog=[...uploaded.assets.map(a=>a.path),...itemArtCatalog];
 el('mapOptions').replaceChildren(...maps.map(m=>new Option(m.name,m.id)));
 // Od razu otwieramy szkic roboczy (bieżący albo nowy), żeby panel nie pokazał najpierw wersji tylko do odczytu.
 publishedId=data.revision.id;
 try{
  const current=canPublish?(await request(root+'/drafts')).drafts.find(d=>d.current):null;
  if(!canPublish)load(data);
  else load(await request(current?root+'/revision/'+encodeURIComponent(current.id):root+'/draft',current?undefined:{expectedPublishedId:publishedId}),true);
 }catch(e){load(data);status('Nie udało się otworzyć szkicu do edycji: '+e.message);}
 el('studioTabs').hidden=false;document.body.classList.add('logged');shell.loaded();
 await creator.refresh();
}
el('login').addEventListener('submit',e=>{
 e.preventDefault();
 void run(async()=>{
  try{
   const password=el('password').value;el('password').value='';
   const code=el('totp').value.replaceAll(' ','');el('totp').value='';
   token=(await request('/api/v1/auth/login',{login:el('username').value,password,code})).token;
   if(!(await request('/api/v1/auth/me')).roles?.includes('admin'))throw Error('panel jest tylko dla konta administratora');
   await openStudio();status('Zalogowano.');
  }catch(e){
   if(token)try{await request('/api/v1/auth/logout',{});}catch{}
   token=null;revision=null;canPublish=false;throw e;
  }
 });
});
el('logout').onclick=()=>{if(discard())void run(async()=>{try{await request('/api/v1/auth/logout',{});}finally{token=null;revision=null;canPublish=false;review=null;publishedId=null;el('historyPanel').hidden=true;definitions=[];loadBossDaily();medals.load();setPanel.load();bossPanel.load();groupBossPanel.load();particlePanel.load();loadCoreRules();loadSignRules();loadEnemyEditor();loadSmithEditor();upWorking=null;upSelection=null;upDirty=false;loadUpgrades();craftSelected=null;craftWorking=null;craftDirty=false;loadCrafts();itemSelected=null;itemWorking=null;itemDirty=false;loadItems();planWorking=null;planDirty=false;loadPlanRules();pickupDirty=false;pickupId=null;techniquePanel.load();working=null;el('auditPanel').hidden=true;dirty=false;rawDirty=false;el('raw').value='';}});};
el('draft').onclick=()=>{if(publishedId&&discard())void run(async()=>{load(await request(root+'/draft',{expectedPublishedId:publishedId}),true);el('mapsFrame').contentWindow?.dboContentRefresh?.();status('Utworzono szkic.');});};
el('resume').onclick=()=>{if(discard())void run(async()=>{load(await request(root+'/revision/'+encodeURIComponent(el('resumeId').value.trim())));status('Otwarto wersję.');});};
el('search').oninput=list;
el('quests').onchange=()=>{if(discard())select(el('quests').value);else el('quests').value=selected;};
el('steps').onchange=()=>{if(rawDirty&&!confirmClick('Odrzucić niezastosowany JSON?')){el('steps').value=String(index);return;}index=Number(el('steps').value);render();};
for(const [id,key] of Object.entries({name:'name',mapId:'mapId',dialog:'dialog',button:'button',stepMap:'mapId',requirement:'requirement',target:'target',count:'count'}))el(id).oninput=()=>{
 if(!editable()||!working)return;
 if(rawDirty){status('Najpierw zastosuj lub odrzuć JSON etapu.');return;}
 const target=['name','mapId'].includes(id)?working:working.steps[index];target[key]=id==='count'?Number(el(id).value):el(id).value;if(id==='requirement'){if(!['item','loot'].includes(target.requirement))delete target.drop;if(target.requirement!=='climb')delete target.climb;if(!['catch-monkey','hit-grasshopper'].includes(target.requirement))delete target.game;}changed();if(['requirement','stepMap'].includes(id)){targetOptions(working.steps[index]);renderSpecial();}
};
el('raw').oninput=()=>{el('auditPanel').hidden=true;rawDirty=true;controls();};
el('applyRaw').onclick=()=>{try{const s=JSON.parse(el('raw').value);if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Nieprawidłowy etap');working.steps[index]=s;dirty=true;render();}catch(e){status(e.message);}};
el('save').onclick=()=>void run(async()=>{const d=definitions.find(d=>d.kind==='quest'&&d.id===selected);const result=await request(root+'/edit',{revisionId:revision.id,kind:'quest',id:selected,expectedData:d.data,data:working});d.data=result.definition.data;working=structuredClone(d.data);dirty=false;render();status('Zapisano szkic misji.');});
el('createQuest').onclick=()=>void run(async()=>{
 const id=el('newId').value.trim(),name=el('newName').value.trim(),mapId=el('newMap').value.trim();
 if(!id||!name||!mapId)throw Error('Uzupełnij ID, nazwę i mapę.');
 const data={id,name,mapId,steps:[blankStep(mapId)]};
 const result=await request(root+'/create',{revisionId:revision.id,kind:'quest',id,data});
 definitions.push(result.definition);select(id);for(const k of ['newId','newName','newMap'])el(k).value='';status('Dodano misję do szkicu.');
});
el('addStep').onclick=()=>{if(mutable()&&!lockedStructure()&&working.steps.length<500){working.steps.push(blankStep(working.mapId));index=working.steps.length-1;dirty=true;render();}};
el('removeStep').onclick=()=>{if(mutable()&&!lockedStructure()&&working.steps.length>1&&confirmClick('Usunąć ten etap?')){working.steps.splice(index,1);index=Math.min(index,working.steps.length-1);dirty=true;render();}};
el('addRewards').onclick=()=>{
 if(!mutable())return;const s=working.steps[index];
 const current=Array.isArray(s.rewards)?s.rewards:s.rewardType&&s.rewardType!=='none'?[{type:s.rewardType,item:s.rewardItem,amount:s.rewardAmount}]:[];
 pickMany({options:itemOptionPairs(),taken:current.filter(r=>r.type==='item').map(r=>r.item),limit:Math.max(0,100-current.length),
  fields:[{key:'amount',label:'Ilość',value:1,min:1,step:1}],
  add:(ids,{amount})=>{delete s.rewardType;delete s.rewardItem;delete s.rewardAmount;s.rewards=[...current,...ids.map(item=>({type:'item',item,amount}))];changed();renderSpecial();}});
};
el('addReward').onclick=()=>{if(!mutable())return;const s=working.steps[index];if(!Array.isArray(s.rewards)){s.rewards=s.rewardType&&s.rewardType!=='none'?[{type:s.rewardType,item:s.rewardItem,amount:s.rewardAmount}]:[];delete s.rewardType;delete s.rewardItem;delete s.rewardAmount;}if(s.rewards.length>=100)return;s.rewards.push({type:'none',amount:0});changed();renderSpecial();};
const issueLabels={invalid_definition:'Nieprawidłowa definicja',identity_mismatch:'Niezgodne ID',missing_map:'Brak mapy',missing_teleport_map:'Brak mapy docelowej',missing_item:'Brak przedmiotu',missing_reward_item:'Brak przedmiotu nagrody',missing_boss:'Brak bossa',missing_technique:'Brak techniki',missing_quest:'Brak wymaganej misji',missing_story_step:'Brak wymaganej walki',legacy_stage_mismatch:'Niezgodna liczba etapów',dependency_cycle:'Zapętlona zależność'};
el('audit').onclick=async()=>{if(hasUnsavedChanges()&&!(await saveAll()).ok)return;void auditNow();};
const auditNow=()=>run(async()=>{
 if(!revision)return;
 el('auditPanel').hidden=true;
 const report=await request(root+'/audit/'+encodeURIComponent(revision.id));
 review={...report,revisionId:revision.id};
 el('auditSummary').textContent='Sprawdzone misje: '+report.questCount+' · Błędy: '+(report.issues.length+(report.runtimeIssues?.length??0))+' · '+(report.ok?'Brak wykrytych błędów':'Wymagana korekta');
 el('auditIssues').replaceChildren(...report.issues.map(issue=>{
  const li=document.createElement('li');li.textContent=issue.id+(issue.step===null?'':' · etap '+(issue.step+1))+' — '+(issueLabels[issue.code]??issue.code)+' ['+(issue.target??'')+']';
  if(definitions.some(d=>d.kind==='quest'&&d.id===issue.id)){const b=document.createElement('button');b.textContent='Otwórz misję';b.onclick=()=>{if(!busy&&discard()){select(issue.id);if(Number.isInteger(issue.step)&&working.steps[issue.step]){index=issue.step;render();}}};li.append(' ',b);}return li;
 }));
 for(const w of report.warnings??[]){
  const node=document.createElement('li');node.textContent='Ostrzeżenie: '+w.id+' · etap '+(w.step+1)+' — brak nagrody dla rasy ['+w.target+']';el('auditIssues').append(node);
 }
 for(const issue of report.runtimeIssues??[]){
  const node=document.createElement('li');
  node.textContent=issue.message??'Dane graczy: '+(issue.source??issue.kind)+' / '+issue.definition_id+(issue.quality_id?' / '+issue.quality_id:'')+' — '+(issue.reason??'brak definicji')+' (liczba zapisów: '+issue.affected+')';
  el('auditIssues').append(node);
 }
 if(report.story){
  const summary=document.createElement('li');summary.textContent='Fabuła (symulacja logiczna): '+report.story.completedQuests+'/'+report.story.questCount+' misji potencjalnie ukończalnych, '+report.story.warningCount+' ostrzeżeń. Nie jest to pełny test rozgrywki.';el('auditIssues').append(summary);
  for(const w of report.story.warnings){
   const node=document.createElement('li');node.textContent='Ostrzeżenie fabuły: '+w.id+(w.step===null?'':' · etap '+(w.step+1))+' — '+w.code+(w.target?' ['+w.target+']':'');el('auditIssues').append(node);
  }
 }
 el('auditPanel').hidden=false;status('Zakończono kontrolę zapisanej wersji.');
});
async function showHistory(){
 const data=await request(root+'/history');
 el('historyList').replaceChildren(...data.revisions.map(r=>new Option('Wersja '+r.revision+' · '+r.status+' · '+(r.published_at??'')+' · '+r.id,r.id)));
 publishedId=data.revisions.find(r=>r.status==='published')?.id??null;
 el('historyPanel').hidden=false;
}
el('history').onclick=()=>void run(showHistory);
el('historyList').onchange=controls;
el('openHistory').onclick=()=>{if(discard())void run(async()=>{load(await request(root+'/revision/'+encodeURIComponent(el('historyList').value)));status('Otwarto wersję historyczną.');});};
async function activate(action){
 if(!canPublish||!review?.ok||review.revisionId!==revision.id||hasUnsavedChanges()||el('auditPanel').hidden)throw Error('Najpierw sprawdź zapisaną wersję.');
 if(!confirmClick(action==='restore'?'Przywrócić tę wersję katalogu gry? Postępy postaci nie zostaną cofnięte.':'Opublikować sprawdzoną wersję katalogu gry?'))return;
 const payload={revisionId:revision.id,expectedPublishedId:publishedId,expectedFingerprint:review.fingerprint};
 try{await request(root+'/'+action,payload);}catch(e){if(e.message==='content_runtime_busy'){status('Trwa zapis danych graczy. Publikacja nie nastąpiła. Spróbuj ponownie.');return;}review=null;el('auditPanel').hidden=true;throw e;}
 load(await request(root));await showHistory();status(action==='restore'?'Przywrócono wersję katalogu.':'Opublikowano wersję katalogu.');
}
el('publish').onclick=()=>void run(()=>activate('publish'));
el('restore').onclick=()=>void run(()=>activate('restore'));
window.addEventListener('beforeunload',e=>{if(hasUnsavedChanges()){e.preventDefault();e.returnValue='';}});
const pickupFields=['pickupMap','pickupItem','pickupX','pickupY','pickupAmount','pickupWhen','pickupQuest','pickupStage'];
function loadPickups(){
 const rows=definitions.filter(d=>d.kind==='pickup');
 el('pickupSelect').replaceChildren(new Option('Nowe umieszczenie',''),...rows.map(d=>new Option(d.id,d.id)));
 el('pickupQuest').replaceChildren(new Option('Wybierz misję',''),...definitions.filter(d=>d.kind==='quest').map(d=>new Option(d.data.name,d.id)));
 pickupId=rows.some(d=>d.id===pickupId)?pickupId:rows[0]?.id??null;
 renderPickup();
}
function renderPickup(){
 const p=definitions.find(d=>d.kind==='pickup'&&d.id===pickupId)?.data;
 el('pickupSelect').value=pickupId??'';
 for(const [id,value] of Object.entries({pickupId:p?.id??'',pickupMap:p?.mapId??'',pickupItem:p?.itemId??'',pickupX:p?.x??0,pickupY:p?.y??0,pickupAmount:p?.amount??1,pickupWhen:p?.when??'always',pickupQuest:p?.questId??'',pickupStage:p?.stage??0}))el(id).value=value;
 pickupDirty=false;
}
function pickupControls(){
 drawPickupPreview();
 const disabled=busy||!editable();
 el('pickupSelect').disabled=busy;
 el('pickupId').disabled=disabled||!!pickupId;
 for(const id of pickupFields)el(id).disabled=disabled;
 const when=el('pickupWhen').value;
 el('pickupQuest').disabled=disabled||when==='always';
 el('pickupStage').disabled=disabled||['always','complete'].includes(when);
 el('pickupNew').disabled=disabled;
 el('pickupSave').disabled=disabled||!pickupDirty;
 el('pickupDiscard').disabled=busy||!pickupDirty;
}
function pickupChanged(){pickupDirty=true;review=null;el('auditPanel').hidden=true;controls();}
for(const id of ['pickupId',...pickupFields])el(id).oninput=pickupChanged;
el('pickupWhen').onchange=pickupChanged;
el('pickupSelect').onchange=()=>{
 if(pickupDirty&&!confirmClick('Odrzucić zmiany przedmiotu?')){el('pickupSelect').value=pickupId??'';return;}
 pickupId=el('pickupSelect').value||null;renderPickup();controls();
};
el('pickupNew').onclick=()=>{if(pickupDirty&&!confirmClick('Odrzucić zmiany przedmiotu?'))return;pickupId=null;renderPickup();controls();};
el('pickupDiscard').onclick=()=>{renderPickup();controls();};
el('pickupSave').onclick=()=>void run(async()=>{
 const id=el('pickupId').value.trim(),mapId=el('pickupMap').value.trim(),itemId=el('pickupItem').value.trim(),x=el('pickupX').valueAsNumber,y=el('pickupY').valueAsNumber,amount=el('pickupAmount').valueAsNumber,when=el('pickupWhen').value;
 const data={id,mapId,itemId,x,y,amount,when};
 if(when!=='always'){data.questId=el('pickupQuest').value;if(when!=='complete')data.stage=el('pickupStage').valueAsNumber;}
 if(!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(id)||!maps.some(m=>m.id===mapId)||!definitions.some(d=>d.kind==='item'&&d.id===itemId)||![x,y].every(n=>Number.isFinite(n)&&n>=0)||!Number.isSafeInteger(amount)||amount<1||amount>100)throw Error('Nieprawidłowe parametry przedmiotu.');
 const old=definitions.find(d=>d.kind==='pickup'&&d.id===pickupId);
 const payload={revisionId:revision.id,kind:'pickup',id,data};
 const result=await request(root+(old?'/edit':'/create'),old?{...payload,expectedData:old.data}:payload);
 if(old)old.data=result.definition.data;else definitions.push(result.definition);
 pickupId=id;loadPickups();review=null;el('auditPanel').hidden=true;status('Zapisano przedmiot na mapie w szkicu.');
});

function drawPickupPreview(){
 const canvas=el('pickupPreview'),ctx=canvas.getContext('2d'),map=maps.find(m=>m.id===el('pickupMap').value.trim());
 const w=map?.sizeX*32,h=map?.sizeY*32;
 if(!(w>0&&h>0)){ctx.clearRect(0,0,canvas.width,canvas.height);return;}
 canvas.height=Math.max(1,Math.round(canvas.width*h/w));
 const sx=canvas.width/w,sy=canvas.height/h;
 ctx.fillStyle='#203746';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.strokeStyle='#46606e';ctx.lineWidth=0.5;
 for(let x=0;x<w;x+=32){ctx.beginPath();ctx.moveTo(x*sx,0);ctx.lineTo(x*sx,canvas.height);ctx.stroke();}
 for(let y=0;y<h;y+=32){ctx.beginPath();ctx.moveTo(0,y*sy);ctx.lineTo(canvas.width,y*sy);ctx.stroke();}
 for(const d of definitions.filter(d=>d.kind==='pickup'&&d.data.mapId===map.id&&d.id!==pickupId)){
  ctx.fillStyle='#b9c8d2';ctx.beginPath();ctx.arc(d.data.x*sx,d.data.y*sy,4,0,Math.PI*2);ctx.fill();
 }
 const x=el('pickupX').valueAsNumber,y=el('pickupY').valueAsNumber;
 if(Number.isFinite(x)&&Number.isFinite(y)){ctx.fillStyle='#ffc45c';ctx.beginPath();ctx.arc(x*sx,y*sy,6,0,Math.PI*2);ctx.fill();}
}
el('pickupPreview').onclick=e=>{
 if(busy||!editable())return;
 const map=maps.find(m=>m.id===el('pickupMap').value.trim()),r=e.currentTarget.getBoundingClientRect();
 if(!map||!(map.sizeX>0&&map.sizeY>0&&r.width>0&&r.height>0))return;
 el('pickupX').value=Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*map.sizeX*32);
 el('pickupY').value=Math.round(Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))*map.sizeY*32);
 pickupChanged();
};

function planDefinition(){return definitions.find(d=>d.kind==='plan_rules'&&d.id==='equipment-plans');}
function planChanged(){planDirty=true;review=null;el('auditPanel').hidden=true;controls();}
function loadPlanRules(){
 planWorking=planDefinition()?structuredClone(planDefinition().data):null;planDirty=false;
 const host=el('planChanceFields');host.replaceChildren();
 if(planWorking)planWorking.chances.forEach((v,i)=>{
  const label=document.createElement('label'),input=document.createElement('input');
  label.textContent=(i+1)+'. bonus (%)';input.type='number';input.min='0';input.max='100';input.step='any';input.value=v;
  input.oninput=()=>{planWorking.chances[i]=input.valueAsNumber;planChanged();};
  label.append(input);host.append(label);
 });
 const pools=el('planPoolSelect'),previous=pools.value;
 pools.replaceChildren(...(planWorking?['plans','chips'].flatMap(kind=>Object.keys(planWorking[kind]).map(key=>new Option((kind==='plans'?'Plan: ':'Czip: ')+key,kind+':'+key))):[]));
 if([...pools.options].some(o=>o.value===previous))pools.value=previous;
 const bonuses=el('planBonusSelect'),oldBonus=bonuses.value;
 bonuses.replaceChildren(...Object.entries(planCatalog).map(([key,d])=>new Option(d.label+' ['+key+']',key)));
 if(Object.hasOwn(planCatalog,oldBonus))bonuses.value=oldBonus;
 const extra=el('planExtraSelect'),oldExtra=extra.value;
 extra.replaceChildren(new Option('Zagubiony Zwój wzmocnienia (bonusy 5–7)','lost'),...Object.keys(planPools.pvp).map(slot=>new Option('Zwoje PvP: '+(itemSlotNames[slot]??slot),slot)));
 if([...extra.options].some(o=>o.value===oldExtra))extra.value=oldExtra;
 renderPlanPool();renderPlanRange();renderPlanExtra();
}
function renderPlanExtra(){
 const host=el('planExtraFields');host.replaceChildren();if(!planWorking)return;
 const slot=el('planExtraSelect').value,isLost=slot==='lost';
 // Wpisy w jednym kształcie: [klucz, min, max, tylko PvM].
 const stored=isLost?planWorking.lost??planPools.lost:planWorking.pvp?.[slot]??planPools.pvp[slot]??[];
 const rows=new Map(stored.map(b=>isLost?[b.key,[b.min,b.max,b.pvmOnly]]:[b[0],[b[1],b[2]]]));
 const save=()=>{
  if(isLost)planWorking.lost=[...rows].map(([key,[min,max,pvmOnly]])=>({key,min,max,pvmOnly:!!pvmOnly}));
  else(planWorking.pvp??={})[slot]=[...rows].map(([key,[min,max]])=>[key,min,max]);
  planChanged();
 };
 const averages=isLost?{averageDamagePct:{label:'Średnie obrażenia',min:10,max:20,scale:1},averageTechniqueDamagePct:{label:'Średnie obrażenia technik',min:10,max:20,scale:1}}:{};
 const all=Object.entries({...planCatalog,...averages}).filter(([key])=>!isLost||!['attackPair','essenceAttackPair'].includes(key));
 for(const [key,d] of all.sort((a,b)=>rows.has(b[0])-rows.has(a[0])||a[1].label.localeCompare(b[1].label,'pl'))){
  const line=document.createElement('div');line.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) 9rem 9rem 8rem;gap:.5rem;align-items:center';
  const box=(text,checked)=>{const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=checked;label.append(input,document.createTextNode(text));line.append(label);return input;};
  const used=box(d.label+' ['+key+']',rows.has(key));
  const values=['od','do'].map((text,i)=>{const label=document.createElement('label'),input=document.createElement('input');input.type='number';input.min='0';input.max='1000000';input.step=String(1/d.scale);input.value=rows.get(key)?.[i]??(i?d.max:d.min);input.setAttribute('aria-label',d.label+' '+text);label.append(document.createTextNode(text),input);line.append(label);return input;});
  const pvm=isLost?box('tylko PvM',!!rows.get(key)?.[2]):null;
  const change=()=>{if(used.checked)rows.set(key,[values[0].valueAsNumber,values[1].valueAsNumber,pvm?.checked]);else rows.delete(key);save();};
  used.onchange=change;
  for(const input of [...values,...(pvm?[pvm]:[])])input.oninput=()=>{if(used.checked)change();};
  host.append(line);
 }
}
function selectedPlanPool(){const [kind,key]=el('planPoolSelect').value.split(':');return planWorking?.[kind]?.[key];}
function renderPlanPool(){
 const host=el('planPoolFields');host.replaceChildren();const pool=selectedPlanPool();if(!pool)return;
 for(const [key,d] of Object.entries(planCatalog)){
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.checked=pool.includes(key);input.onchange=()=>{if(input.checked&&!pool.includes(key))pool.push(key);else if(!input.checked&&pool.includes(key))pool.splice(pool.indexOf(key),1);planChanged();};
  label.append(input,document.createTextNode(d.label+' ['+key+']'));host.append(label);
 }
}
function renderPlanRange(){
 const key=el('planBonusSelect').value,d=planCatalog[key],r=planWorking?.ranges?.[key]??d;
 for(const [id,k] of [['planMin','min'],['planMax','max']]){const input=el(id);input.value=r?.[k]??'';input.step=d?String(1/d.scale):'1';input.max='1000000';}
 el('planRangeHint').textContent=d?'Domyślnie: '+displayNumber(d.min)+' – '+displayNumber(d.max)+(planWorking?.ranges?.[key]?' · zakres własny':''):'';
}
function planControls(){
 const disabled=busy||!editable()||!planWorking;
 for(const id of ['planMin','planMax','planRangeApply','planRangeReset'])el(id).disabled=disabled;
 for(const id of ['planPoolSelect','planBonusSelect','planExtraSelect'])el(id).disabled=busy||!planWorking;
 el('planExtraReset').disabled=disabled;
 for(const input of el('planRulesPanel').querySelectorAll('input'))input.disabled=disabled;
 el('planRulesSave').disabled=disabled||!planDirty;
 el('planRulesDiscard').disabled=busy||!planDirty;
}
el('planPoolSelect').onchange=()=>{renderPlanPool();planControls();};
el('planBonusSelect').onchange=()=>{renderPlanRange();planControls();};
el('planRangeApply').onclick=()=>{
 const key=el('planBonusSelect').value,d=planCatalog[key],min=el('planMin').valueAsNumber,max=el('planMax').valueAsNumber;
 if(!d||![min,max].every(v=>Number.isFinite(v)&&v>=0&&v<=1000000&&Number.isInteger(v*d.scale))||min>max){status('Nieprawidłowy zakres bonusu.');return;}
 (planWorking.ranges??={})[key]={min,max};renderPlanRange();planChanged();
};
el('planRangeReset').onclick=()=>{const key=el('planBonusSelect').value;if(planWorking.ranges)delete planWorking.ranges[key];renderPlanRange();planChanged();};
el('planExtraSelect').onchange=()=>{renderPlanExtra();planControls();};
el('planExtraReset').onclick=()=>{const slot=el('planExtraSelect').value;if(slot==='lost')delete planWorking.lost;else delete planWorking.pvp?.[slot];renderPlanExtra();planChanged();};
el('planRulesDiscard').onclick=()=>{loadPlanRules();controls();};
el('planRulesSave').onclick=()=>void run(async()=>{
 const d=planDefinition();if(!d||!planWorking||!editable())return;
 if(planWorking.chances.some(v=>!Number.isFinite(v)||v<0||v>100))throw Error('Nieprawidłowa szansa powodzenia');
 const result=await request(root+'/edit',{revisionId:revision.id,kind:'plan_rules',id:d.id,expectedData:d.data,data:planWorking});
 d.data=result.definition.data;loadPlanRules();status('Zapisano zasady planów i czipów w szkicu.');
});


const itemQualityNames={common:'Pospolity',uncommon:'Zwyczajny',rare:'Rzadki',epic:'Epicki',legendary:'Legendarny'};
const itemSlotNames={'energia-ki':'Energia KI',bron:'Broń',opaska:'Nakrycie głowy',kolczyki:'Kolczyki',naszyjnik:'Naszyjnik',zbroja:'Zbroja',rekawice:'Rękawice',pas:'Pas',pierscien:'Pierścień',buty:'Buty',energia:'Kula Energii KI',chi:'Chi',symbol:'Symbol',stroj:'Strój treningowy',esencja:'Esencja',scouter:'Scouter','materiał':'Materiał',uzytkowy:'Użytkowy',quest:'Przedmiot fabularny',tytul:'Tytuł (do odblokowania)'};
const itemRows=()=>definitions.filter(d=>d.kind==='item');
const itemOriginal=()=>itemRows().find(d=>d.id===itemSelected);
function creatorItemCategories(id,data){
 const containers=definitions.find(d=>d.kind==='combat_rules'&&d.id==='usable_items')?.data?.containers??{};
 return itemCategories(id,{...data,usable:Object.hasOwn(containers,id)});
}
function itemChanged(){renderTitleColor();renderItemCategory();invalidateItemPreview();renderSelectedArt();itemDirty=true;review=null;el('auditPanel').hidden=true;controls();}
function itemList(){
 const search=el('itemSearch').value.trim().toLowerCase(),filter=el('itemFilter').value,state=el('itemState').value;
 const statuses=itemStatuses(definitions,reforgeDefaults);
 const matchesState=status=>!state||(state==='todo'?status?.state==='todo':state==='stats'?status?.stats:state==='source'?status?.source:status?.state===state);
 const rows=itemRows().filter(d=>(!filter||(filter==='title'?d.data.slot==='tytul':creatorItemCategories(d.id,d.data).includes(filter)))&&(!search||(d.id+' '+d.data.name).toLowerCase().includes(search))&&matchesState(statuses.get(d.id)));
 const all=[...statuses.values()],todo=all.filter(s=>s.state==='todo').length;
 el('itemSummary').textContent='Do zrobienia: '+todo+' z '+all.length+' · brak statystyk: '+all.filter(s=>s.stats&&s.state!=='retired').length+' · brak źródła zdobycia: '+all.filter(s=>s.source&&s.state!=='retired').length;
 const list=el('itemSelect');list.replaceChildren(new Option('Wybierz przedmiot',''),...rows.map(d=>new Option((statuses.get(d.id)?.state==='todo'?'⚠ ':'')+d.data.name+' ['+d.id+']',d.id)));
 list.value=itemSelected??'';
}
function refreshItemOptions(){
 el('itemOptions').replaceChildren(...itemRows().map(d=>new Option(d.data.name??d.id,d.id)));
}
function loadItems(){
 const slots=[...new Set([...Object.keys(itemSlotNames),...itemRows().map(d=>d.data.slot)])];
 const filter=el('itemFilter'),old=filter.value;
 filter.replaceChildren(new Option('Wszystkie',''),...Object.entries(itemCategoryLabels).map(([id,label])=>new Option(label,id)),new Option('Tytuły','title'));
 if(Object.hasOwn(itemCategoryLabels,old)||old==='title')filter.value=old;
 el('editItemSlot').replaceChildren(...slots.map(s=>new Option(itemSlotNames[s]??s,s)));
 el('editItemRace').replaceChildren(new Option('Dowolna',''),...definitions.filter(d=>d.kind==='race').map(d=>new Option(d.data.name??d.id,d.id)));
 itemSelected=itemRows().some(d=>d.id===itemSelected)?itemSelected:itemRows()[0]?.id??null;
 itemWorking=itemOriginal()?structuredClone(itemOriginal().data):null;
 itemDirty=false;itemList();renderItemEditor();
}
function renderItemQualities(){
 const host=el('editItemQualities');host.replaceChildren();
 const names=itemWorking?.slot==='energia-ki'?{dormant:'Uśpiony',...itemQualityNames,mythic:'Mityczny'}:itemWorking?.qualityIds?.includes('mythic')?{...itemQualityNames,mythic:'Mityczny'}:itemQualityNames;
 const qs=itemWorking?.qualityIds??[],original=itemOriginal()?.data.qualityIds??[];
 for(const [key,name] of Object.entries(names)){
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=qs.includes(key);
  input.dataset.fixed=original.includes(key)?'true':'false';
  input.onchange=()=>{
   if(!input.checked&&qs.length===1){input.checked=true;return;}
   itemWorking.qualityIds=Object.keys(names).filter(q=>q===key?input.checked:qs.includes(q));
   if(!itemWorking.qualityIds.includes(itemWorking.defaultQualityId))itemWorking.defaultQualityId=itemWorking.qualityIds[0];
   renderItemQualities();itemChanged();
  };
  label.append(input,document.createTextNode(name));if(key==='epic')label.style.color='#ef6666';host.append(label);
 }
 const select=el('editItemDefaultQuality');select.replaceChildren(...qs.map(q=>new Option(names[q]??q,q)));select.value=itemWorking?.defaultQualityId??qs[0]??'';
 const preview=el('itemPreviewQuality'),previous=preview.value;preview.replaceChildren(...qs.map(q=>new Option(names[q]??q,q)));preview.value=qs.includes(previous)?previous:select.value;
}
function renderItemBonuses(){
 const host=el('editItemBonuses');host.replaceChildren();
 const bonuses=itemWorking?.base??{};
 const labels=creatorBonuses();
 for(const [key,value] of Object.entries(bonuses)){
  const row=document.createElement('div');row.className='bar';
  const label=document.createElement('label');label.textContent=(bonusName(key)??'⚠ Nie działa w grze')+' ['+key+']';
  const input=document.createElement('input');input.type='number';input.step='any';input.value=value;input.oninput=()=>{itemWorking.base[key]=input.valueAsNumber;itemChanged();};
  const remove=document.createElement('button');remove.type='button';remove.textContent='Usuń';remove.onclick=()=>{delete itemWorking.base[key];renderItemBonuses();itemChanged();};
  label.append(input);row.append(label,remove);host.append(row);
 }
 el('editItemBonusKey').replaceChildren(...Object.entries(labels).filter(([k])=>!Object.hasOwn(bonuses,k)).map(([k,name])=>new Option(name+' ['+k+']',k)),new Option('Własny identyfikator bonusu','__custom'));
 el('editItemCustomKey').hidden=el('editItemBonusKey').value!=='__custom';
}
function renderItemCategory(){
 const item=itemWorking,select=el('editItemCategory');
 el('editItemCategoryField').hidden=!isEquipmentSlot(item?.slot)||item.stackable;
 select.value=item?.category??'pvm';
 el('editItemCategories').textContent='W grze pojawi się w zakładce plecaka: '+(creatorItemCategories(itemSelected??el('editItemId').value,item).map(category=>itemCategoryLabels[category]).join(' / ')||'—')+'.';
}
function renderTitleColor(){
 const title=itemWorking?.slot==='tytul';el('titleColorBox').hidden=!title;if(!title)return;
 const color=itemWorking.titleColor??'#ffe1a4';el('editTitleColor').value=color.toLowerCase();
 el('titleColorPreview').textContent=itemWorking.name||'Tytuł';el('titleColorPreview').style.color=color;
}
function renderItemEditor(){
 const d=itemWorking;
 const races=allowedItemRaces(d);
 for(const option of el('editItemRace').options)option.selected=races.length?races.includes(option.value):!option.value;
 for(const [id,value] of Object.entries({editItemId:itemSelected??'',editItemName:d?.name??'',editItemSlot:d?.slot??'bron',editItemStack:String(d?.stackable??false),editItemLevel:d?.requiredLevel??1,editItemImage:d?.image??'',editItemDescription:d?.description??'',editItemSell:d?.sell??'',editItemSellable:d?.sellable===false?'false':'',editItemTradeable:d?.tradeable===false?'false':'',editItemGrowth:d?.growth?JSON.stringify(d.growth):''}))el(id).value=value;
 renderItemCategory();renderItemQualities();renderItemBonuses();renderSelectedArt();renderItemArtGrid();invalidateItemPreview();renderTitleColor();
 {const status=itemSelected?itemStatuses(definitions,reforgeDefaults).get(itemSelected):null;el('itemStateLine').textContent=status?stateText(status):'Nowy przedmiot: dodaj statystyki i źródło zdobycia (drop, quest, sklep, receptura albo znajdźka), żeby był gotowy.';el('itemStateLine').classList.toggle('todo',!status||status.state==='todo');}
}
function itemControls(){
 const locked=busy||!editable()||!itemWorking;
 for(const id of ['itemSearch','itemFilter','itemState','itemSelect'])el(id).disabled=busy;
 el('itemNew').disabled=el('titleNew').disabled=busy||!editable();
 el('editItemCategory').disabled=locked;
 for(const id of ['editItemId','editItemName','editItemSlot','editItemStack','editItemLevel','editItemRace','editItemImage','editItemDescription','editItemGrowth','editItemSell','editItemSellable','editItemTradeable','editItemDefaultQuality','editItemBonusKey','editItemAddBonus','editTitleColor'])el(id).disabled=locked||(['editItemId','editItemStack'].includes(id)&&!!itemSelected)||(id==='editItemTradeable'&&itemWorking?.slot==='energia-ki');
 for(const input of el('editItemQualities').querySelectorAll('input'))input.disabled=locked||input.dataset.fixed==='true';
 for(const input of el('editItemBonuses').querySelectorAll('input,button'))input.disabled=locked;
 el('itemArtFile').disabled=locked;el('itemArtUpload').disabled=locked;el('itemArtSearch').disabled=busy;for(const button of el('itemArtGrid').querySelectorAll('button'))button.disabled=locked;
 for(const id of ['itemPreviewQuality','itemPreviewLevel','itemPreviewRun'])el(id).disabled=busy||!itemWorking||!revision;
 el('itemSave').disabled=locked||!itemDirty;el('itemDiscard').disabled=busy||!itemDirty;
}
el('itemSearch').oninput=itemList;el('itemFilter').onchange=itemList;el('itemState').onchange=itemList;
el('itemSelect').onchange=()=>{
 if(itemDirty&&!confirmClick('Odrzucić niezapisane zmiany przedmiotu?')){el('itemSelect').value=itemSelected??'';return;}
 itemSelected=el('itemSelect').value||null;itemWorking=itemOriginal()?structuredClone(itemOriginal().data):null;itemDirty=false;renderItemEditor();controls();
};
// Tytuł to przedmiot: nazwa jest tytułem, bonusy działają, gdy gracz ma go aktywny.
el('titleNew').onclick=()=>{
 if(itemDirty&&!confirmClick('Odrzucić niezapisane zmiany przedmiotu?'))return;
 itemSelected=null;itemWorking={name:'',slot:'tytul',stackable:false,requiredLevel:1,qualityIds:['common'],defaultQualityId:'common',base:{}};
 el('itemSelect').value='';renderItemEditor();el('editItemId').value='tytul-';itemChanged();
};
el('itemNew').onclick=()=>{
 if(itemDirty&&!confirmClick('Odrzucić niezapisane zmiany przedmiotu?'))return;
 itemSelected=null;itemWorking={name:'',slot:'bron',stackable:false,requiredLevel:1,qualityIds:['common'],defaultQualityId:'common',base:{}};
 el('itemSelect').value='';renderItemEditor();itemChanged();
};
for(const [id,key] of [['editItemName','name'],['editItemSlot','slot'],['editItemStack','stackable'],['editItemLevel','requiredLevel'],['editItemImage','image'],['editItemDescription','description'],['editItemDefaultQuality','defaultQualityId']])el(id).oninput=()=>{
 if(!itemWorking)return;const input=el(id);const value=key==='stackable'?input.value==='true':key==='requiredLevel'?input.valueAsNumber:input.value;
 if(!value&&['requiredRace','image','description'].includes(key))delete itemWorking[key];else itemWorking[key]=value;
 if(!isEquipmentSlot(itemWorking.slot)||itemWorking.stackable)delete itemWorking.category;
 itemChanged();
};
el('editItemRace').onchange=()=>{
 if(!itemWorking)return;
 const races=Array.from(el('editItemRace').selectedOptions,o=>o.value).filter(Boolean);
 delete itemWorking.requiredRaces;delete itemWorking.requiredRace;
 if(races.length===1)itemWorking.requiredRace=races[0];
 if(races.length>1)itemWorking.requiredRaces=races;
 renderItemEditor();itemChanged();
};
el('editItemCategory').onchange=()=>{
 if(!itemWorking)return;
 if(el('editItemCategory').value==='pvp')itemWorking.category='pvp';else delete itemWorking.category;
 itemChanged();
};
el('editItemGrowth').oninput=()=>{
 if(!itemWorking)return;
 const raw=el('editItemGrowth').value.trim();
 if(!raw){delete itemWorking.growth;el('editItemGrowthNote').style.color='';itemChanged();return;}
 try{itemWorking.growth=JSON.parse(raw);el('editItemGrowthNote').style.color='';itemChanged();}
 catch{el('editItemGrowthNote').style.color='#ff9d8a';}
};
el('editItemId').oninput=itemChanged;
el('editTitleColor').oninput=()=>{if(!itemWorking)return;itemWorking.titleColor=el('editTitleColor').value;itemChanged();};
el('editItemSell').oninput=()=>{if(!itemWorking)return;const n=el('editItemSell').valueAsNumber;if(el('editItemSell').value)itemWorking.sell=n;else delete itemWorking.sell;itemChanged();};
el('editItemSellable').oninput=()=>{if(!itemWorking)return;if(el('editItemSellable').value)itemWorking.sellable=false;else delete itemWorking.sellable;itemChanged();};
el('editItemTradeable').oninput=()=>{if(!itemWorking)return;if(el('editItemTradeable').value)itemWorking.tradeable=false;else delete itemWorking.tradeable;itemChanged();};
el('editItemBonusKey').onchange=()=>{el('editItemCustomKey').hidden=el('editItemBonusKey').value!=='__custom';};
el('editItemAddBonus').onclick=()=>{
 if(!itemWorking)return;let key=el('editItemBonusKey').value;
 if(key==='__custom')key=el('editItemCustomKey').value.trim();
 if(!key||!/^[a-zA-Z][a-zA-Z0-9_]{0,79}$/.test(key)||['constructor','prototype'].includes(key)||Object.hasOwn(itemWorking.base??{},key))return;
 el('editItemCustomKey').value='';(itemWorking.base??={})[key]=0;renderItemBonuses();itemChanged();
};
el('itemDiscard').onclick=()=>{itemWorking=itemOriginal()?structuredClone(itemOriginal().data):null;itemDirty=false;renderItemEditor();controls();};
el('itemSave').onclick=()=>void run(async()=>{
 if(!editable()||!itemWorking)return;
 const id=itemSelected??el('editItemId').value.trim();
 if(!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(id)||!itemWorking.name.trim()||!Number.isSafeInteger(itemWorking.requiredLevel)||itemWorking.requiredLevel<1||Object.values(itemWorking.base??{}).some(v=>!Number.isFinite(v)))throw Error('Sprawdź ID, nazwę, poziom i wartości bonusów.');
 const previous=itemOriginal();
 const result=await request(root+(previous?'/edit':'/create'),{revisionId:revision.id,kind:'item',id,...(previous?{expectedData:previous.data}:{}),data:itemWorking});
 if(previous)previous.data=result.definition.data;else definitions.push(result.definition);
 itemSelected=id;itemWorking=structuredClone(result.definition.data);itemDirty=false;refreshItemOptions();itemList();renderItemEditor();renderCraftRows();refreshUpgradeItems();renderUpMaterials();status('Zapisano przedmiot w szkicu.');
});


function itemArtUrl(path){
 if(typeof path!=='string'||!/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(png|webp|jpe?g|gif)$/i.test(path))return null;
 return '/world-editor-art/'+path.slice(7).split('/').map(encodeURIComponent).join('/')+(path.startsWith('assets/items/pvp-myth-')?'?v=2':'');
}
const itemOptionPairs=(rows=itemRows())=>rows.map(d=>[d.id,d.data.name+' ['+d.id+']']);
function itemThumb(id){const img=picture(itemArtUrl([...itemRows(),...particleRows()].find(d=>d.id===id)?.data.image),'📦');img.classList.add('thumb');return img;}
function renderSelectedArt(){
 const img=el('itemArtPreview'),url=itemArtUrl(itemWorking?.image);
 img.hidden=!url;
 if(url){if(img.getAttribute('src')!==url)img.src=url;}else img.removeAttribute('src');
}
function renderItemArtGrid(){
 const host=el('itemArtGrid'),query=el('itemArtSearch').value.trim().toLowerCase();
 host.replaceChildren();
 const matches=itemArtCatalog.filter(p=>typeof p==='string'&&p.toLowerCase().includes(query)&&itemArtUrl(p));
 for(const path of matches.slice(0,120)){
  const button=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
  button.type='button';button.style.display='grid';button.style.justifyItems='center';button.style.gap='5px';button.title=path;
  button.disabled=busy||!editable()||!itemWorking;
  button.setAttribute('aria-pressed',String(itemWorking?.image===path));
  img.src=itemArtUrl(path);img.alt='';img.loading='lazy';img.width=64;img.height=64;img.style.objectFit='contain';
  label.textContent=path.split('/').at(-1);label.style.overflowWrap='anywhere';
  button.append(img,label);button.onclick=()=>{
   if(busy||!editable()||!itemWorking)return;
   itemWorking.image=path;el('editItemImage').value=path;renderItemArtGrid();itemChanged();
  };host.append(button);
 }
 if(matches.length>120){const note=document.createElement('p');note.textContent='Wyświetlono 120 z '+matches.length+' grafik. Zawęź wyszukiwanie.';host.append(note);}
 if(!matches.length){const note=document.createElement('p');note.textContent='Brak pasujących grafik.';host.append(note);}
}
function invalidateItemPreview(){el('itemPreviewResult').textContent='Wybierz jakość i poziom, a następnie przelicz statystyki.';}
el('itemArtSearch').oninput=renderItemArtGrid;
el('itemArtUpload').onclick=()=>void run(async()=>{if(!editable()||!itemWorking)return;const file=el('itemArtFile').files[0];const asset=await uploadPng(file,token);if(!itemArtCatalog.includes(asset.path))itemArtCatalog.unshift(asset.path);itemWorking.image=asset.path;el('editItemImage').value=asset.path;el('itemArtFile').value='';itemChanged();renderItemArtGrid();status('Grafika zapisana w bibliotece. Zapisz przedmiot w szkicu.');});
el('itemArtPreview').onerror=()=>{el('itemArtPreview').hidden=true;};
el('itemPreviewQuality').onchange=invalidateItemPreview;
el('itemPreviewLevel').oninput=invalidateItemPreview;
el('itemPreviewRun').onclick=()=>void run(async()=>{
 if(!itemWorking||!revision)return;
 const id=itemSelected??(el('editItemId').value.trim()||'preview-item'),qualityId=el('itemPreviewQuality').value,level=el('itemPreviewLevel').valueAsNumber;
 if(!Number.isInteger(level)||level<0||!qualityId)throw Error('Wybierz poprawną jakość i poziom.');
 const result=await request(root+'/item-preview',{revisionId:revision.id,id,data:structuredClone(itemWorking),qualityId,level});
 const host=el('itemPreviewResult');host.replaceChildren();
 const title=document.createElement('h4');title.textContent=(({dormant:'Uśpiony',mythic:'Mityczny',...itemQualityNames})[result.qualityId]??result.qualityId)+' · +'+result.level;if(result.qualityId==='epic')title.style.color='#ef6666';host.append(title);
 const table=document.createElement('table');table.style.width='100%';const header=table.createTHead().insertRow();
 for(const label of ['Bonus','Bazowo','Po przeliczeniu']){const cell=document.createElement('th');cell.textContent=label;header.append(cell);}
 const tbody=table.createTBody(),keys=[...new Set([...Object.keys(result.base),...Object.keys(result.resolved)])];
 for(const key of keys){const row=tbody.insertRow();for(const value of [bonusName(key)??key,result.base[key]??0,result.resolved[key]??0])row.insertCell().textContent=displayNumber(value);}
 host.append(table);
});


function craftDefinition(){return definitions.find(d=>d.kind==='recipe'&&d.id==='smith-crafting');}
function craftCatalog(){return craftDefinition()?.data??{};}
function craftChanged(){craftDirty=true;review=null;el('auditPanel').hidden=true;craftSummary();controls();}
function craftList(){
 const q=el('craftSearch').value.trim().toLowerCase(),select=el('craftSelect');
 select.replaceChildren(new Option('Wybierz recepturę',''),...Object.entries(craftCatalog()).filter(([id,r])=>!q||(id+' '+r.name).toLowerCase().includes(q)).map(([id,r])=>new Option(r.name+' · poz. '+r.level+' ['+id+']',id)));
 select.value=craftSelected??'';
}
function loadCrafts(){
 const race=el('craftRace');race.replaceChildren(new Option('Dowolna',''),...definitions.filter(d=>d.kind==='race').map(d=>new Option(d.data.name??d.id,d.id)));
 const catalog=craftCatalog();craftSelected=Object.hasOwn(catalog,craftSelected??'')?craftSelected:Object.keys(catalog)[0]??null;
 craftWorking=craftSelected?structuredClone(catalog[craftSelected]):null;craftDirty=false;craftList();renderCraft();
}
function renderCraft(){
 const r=craftWorking;
 for(const [id,value] of Object.entries({craftId:craftSelected??'',craftName:r?.name??'',craftLevel:r?.level??1,craftRace:r?.race??'',craftGold:r?.gold??0,craftChance:r?.chance??90,craftCurrency:r?.currency??'gold',craftSmithLevel:r?.minSmithLevel??1}))el(id).value=value;
 renderCraftRows();
}
function craftOutputCompatible(d){
 return d.data.stackable===false&&d.data.requiredLevel===craftWorking?.level&&d.data.qualityIds?.includes('common')&&fitsItemRace(d.data,craftWorking?.race);
}
function craftSummary(){
 const r=craftWorking;
 el('craftSummary').textContent=creator.craftPreview(r)+(r?.outputs.length?' · szansa na konkretny wynik: '+displayNumber(r.chance/r.outputs.length)+'%':'');
}
function renderCraftRows(){
 const mh=el('craftMaterials'),oh=el('craftOutputs');mh.replaceChildren();oh.replaceChildren();
 const r=craftWorking,items=itemRows(),name=id=>items.find(d=>d.id===id)?.data.name??id;
 const mp=el('craftMaterialPicker'),op=el('craftOutputPicker');
 mp.replaceChildren();op.replaceChildren();
 if(!r){craftSummary();return;}
 for(const [i,m] of r.materials.entries()){
  const row=document.createElement('div');row.className='bar';
  const label=document.createElement('label');label.textContent=name(m.id)+' ['+m.id+']';row.append(itemThumb(m.id));
  const input=document.createElement('input');input.type='number';input.min='1';input.max='4000';input.step='1';input.value=m.count;input.oninput=()=>{m.count=input.valueAsNumber;craftChanged();};
  const remove=document.createElement('button');remove.textContent='Usuń';remove.type='button';remove.onclick=()=>{r.materials.splice(i,1);renderCraftRows();craftChanged();};
  label.append(input);row.append(label,remove);mh.append(row);
 }
 for(const [i,id] of r.outputs.entries()){
  const row=document.createElement('div');row.className='bar';const label=document.createElement('span'),d=items.find(x=>x.id===id);
  label.textContent=name(id)+' ['+id+']'+(!d||!craftOutputCompatible(d)?' — niezgodny z recepturą':'');
  const remove=document.createElement('button');remove.type='button';remove.textContent='Usuń';remove.onclick=()=>{r.outputs.splice(i,1);renderCraftRows();craftChanged();};row.append(label,remove);oh.append(row);
 }
 const used=new Set([...r.materials.map(m=>m.id),...r.outputs]);
 for(const d of items.filter(d=>!used.has(d.id)))mp.append(new Option(d.data.name+' ['+d.id+']',d.id));
 for(const d of items.filter(d=>!used.has(d.id)&&craftOutputCompatible(d)))op.append(new Option(d.data.name+' ['+d.id+']',d.id));
 craftSummary();craftControls();
}
function craftControls(){
 const locked=busy||!editable()||!craftWorking;
 for(const id of ['craftSearch','craftSelect'])el(id).disabled=busy;
 el('craftNew').disabled=busy||!editable()||!craftDefinition();
 for(const id of ['craftId','craftName','craftLevel','craftRace','craftGold','craftChance','craftCurrency','craftSmithLevel','craftMaterialPicker','craftOutputPicker','craftAddMaterial','craftAddMaterials','craftAddOutputs','craftAddOutput'])el(id).disabled=locked||(id==='craftId'&&!!craftSelected);
 el('craftAddMaterial').disabled=locked||!el('craftMaterialPicker').value||(craftWorking?.materials.length??0)>=30;
 el('craftAddOutput').disabled=locked||!el('craftOutputPicker').value||(craftWorking?.outputs.length??0)>=100;
 el('craftAddMaterials').disabled=locked||(craftWorking?.materials.length??0)>=30;
 el('craftAddOutputs').disabled=locked||(craftWorking?.outputs.length??0)>=100;
 for(const input of el('craftMaterials').querySelectorAll('input,button'))input.disabled=locked;
 for(const input of el('craftOutputs').querySelectorAll('button'))input.disabled=locked;
 el('craftSave').disabled=locked||!craftDirty;el('craftDiscard').disabled=busy||!craftDirty;
}
el('craftSearch').oninput=craftList;
el('craftSelect').onchange=()=>{
 if(craftDirty&&!confirmClick('Odrzucić zmiany receptury?')){el('craftSelect').value=craftSelected??'';return;}
 craftSelected=el('craftSelect').value||null;craftWorking=craftSelected?structuredClone(craftCatalog()[craftSelected]):null;craftDirty=false;renderCraft();controls();
};
el('craftNew').onclick=()=>{
 if(craftDirty&&!confirmClick('Odrzucić zmiany receptury?'))return;
 craftSelected=null;craftWorking={name:'',level:1,gold:10000,chance:90,materials:[],outputs:[]};el('craftSelect').value='';renderCraft();craftChanged();
};
for(const [id,key] of [['craftName','name'],['craftLevel','level'],['craftRace','race'],['craftGold','gold'],['craftChance','chance']])el(id).oninput=()=>{
 if(!craftWorking)return;
 const value=['level','gold','chance'].includes(key)?Number(el(id).value):el(id).value;
 if(key==='race'&&!value)delete craftWorking.race;else craftWorking[key]=value;
 if(key==='level'||key==='race')renderCraftRows();craftChanged();
};
el('craftId').oninput=craftChanged;
el('craftCurrency').onchange=()=>{if(!craftWorking)return;const v=el('craftCurrency').value;if(v==='gold')delete craftWorking.currency;else craftWorking.currency=v;craftChanged();};
el('craftSmithLevel').oninput=()=>{if(!craftWorking)return;const v=Number(el('craftSmithLevel').value);if(v<=1)delete craftWorking.minSmithLevel;else craftWorking.minSmithLevel=v;craftChanged();};
el('craftAddMaterial').onclick=()=>{const id=el('craftMaterialPicker').value;if(!craftWorking||!id)return;craftWorking.materials.push({id,count:1});renderCraftRows();craftChanged();};
el('craftAddOutput').onclick=()=>{const id=el('craftOutputPicker').value;if(!craftWorking||!id)return;craftWorking.outputs.push(id);renderCraftRows();craftChanged();};
el('craftAddMaterials').onclick=()=>{const r=craftWorking;if(!r)return;pickMany({options:itemOptionPairs(),taken:r.materials.map(m=>m.id),limit:30-r.materials.length,
 fields:[{key:'count',label:'Ilość',value:1,min:1,max:4000,step:1}],
 add:(ids,{count})=>{r.materials.push(...ids.map(id=>({id,count})));renderCraftRows();craftChanged();}});};
el('craftAddOutputs').onclick=()=>{const r=craftWorking;if(!r)return;pickMany({options:itemOptionPairs(),taken:r.outputs,limit:100-r.outputs.length,
 add:ids=>{r.outputs.push(...ids);renderCraftRows();craftChanged();}});};
el('craftDiscard').onclick=()=>{craftWorking=craftSelected?structuredClone(craftCatalog()[craftSelected]):null;craftDirty=false;renderCraft();controls();};
el('craftSave').onclick=()=>void run(async()=>{
 const d=craftDefinition(),r=craftWorking,id=craftSelected??el('craftId').value.trim();
 if(!editable()||!d||!r)return;
 if(!/^[a-z0-9][a-z0-9_-]{0,127}$/.test(id)||(!craftSelected&&Object.hasOwn(d.data,id))||!r.name.trim()||!Number.isSafeInteger(r.gold)||r.gold<0||!Number.isFinite(r.chance)||r.chance<=0||r.chance>100||!r.outputs.length||r.materials.some(m=>!Number.isInteger(m.count)||m.count<1||m.count>4000))throw Error('Sprawdź ID, nazwę, koszt, szansę, składniki i wyniki.');
 const data={...structuredClone(d.data),[id]:structuredClone(r)};
 const result=await request(root+'/edit',{revisionId:revision.id,kind:'recipe',id:d.id,expectedData:d.data,data});
 d.data=result.definition.data;craftSelected=id;craftWorking=structuredClone(d.data[id]);craftDirty=false;craftList();renderCraft();status('Zapisano recepturę w szkicu.');
});


function upDefinition(mode){return definitions.find(d=>mode==='quality'?d.kind==='quality_rules'&&d.id==='equipment-quality':d.kind==='recipe'&&d.id==='equipment-upgrades');}
function upEligible(d){return d.data.stackable===false&&['bron','opaska','kolczyki','naszyjnik','zbroja','rekawice','pas','pierscien','buty','energia'].includes(d.data.slot);}
function refreshUpgradeItems(){
 const select=el('upItem'),previous=select.value,race=el('upRace').value;
 select.replaceChildren(...itemRows().filter(d=>upEligible(d)&&fitsItemRace(d.data,race)).map(d=>new Option(d.data.name+' ['+d.id+']',d.id)));
 if([...select.options].some(o=>o.value===previous))select.value=previous;
}
function loadUpgrades(){
 const race=el('upRace'),old=race.value;
 race.replaceChildren(...definitions.filter(d=>d.kind==='race').map(d=>new Option(d.data.name??d.id,d.id)));
 if([...race.options].some(o=>o.value===old))race.value=old;
 refreshUpgradeItems();upWorking=null;upSelection=null;upDirty=false;renderUp();upControls();
}
function readUpSelection(){
 const mode=el('upMode').value;
 if(mode==='quality')return {mode,key:Number(el('upQuality').value)};
 const race=el('upRace').value,item=el('upItem').value,level=el('upLevel').valueAsNumber;
 if(!race||!item||mode==='upgradeRecipes'&&(!Number.isInteger(level)||level<1||level>2147483647))return null;
 return {mode,race,item,level,key:race+':'+item+(mode==='upgradeRecipes'?':'+level:'')};
}
function upEntry(s){
 const d=s&&upDefinition(s.mode);
 return s?.mode==='quality'?d?.data.recipes?.[s.key]:d?.data?.[s?.mode]?.[s?.key];
}
function upPreview(){el('upPreview').textContent=upWorking&&Array.isArray(upWorking.materials)?creator.craftPreview({...upWorking,chance:upWorking.chance??100,gold:upWorking.gold??0}):'';}
function upChanged(){upDirty=true;review=null;el('auditPanel').hidden=true;upPreview();upControls();}
function renderUp(){
 const s=upSelection,r=upWorking;
 el('upChance').value=r?.chance??'';
 el('upGold').value=r?.gold??'';
 el('upCurrency').value=r?.currency??'gold';
 upPreview();
 const target=el('upTarget'),source=itemRows().find(d=>d.id===s?.item);
 target.replaceChildren(new Option('Domyślna przemiana',''),new Option('Bez własnego celu','__none'),...itemRows().filter(d=>source&&d.id!==source.id&&upEligible(d)&&d.data.slot===source.data.slot&&fitsItemRace(d.data,s?.race)).map(d=>new Option(d.data.name+' ['+d.id+']',d.id)));
 target.value=r?.target===null?'__none':r?.target??'';
 el('upHint').textContent=!s?'Wybierz tryb i wczytaj recepturę.':upEntry(s)?'Wczytano zapisaną recepturę.': 'Brak indywidualnej receptury. Wpisz własne koszty i materiały; do zapisania obowiązują reguły domyślne.';
 renderUpMaterials();
}
function renderUpMaterials(){
 const host=el('upMaterials'),picker=el('upMaterialPicker');host.replaceChildren();picker.replaceChildren();
 if(!upWorking)return;
 for(const [i,m] of upWorking.materials.entries()){
  const row=document.createElement('div');row.className='bar';const label=document.createElement('label');label.textContent=(itemRows().find(d=>d.id===m.id)?.data.name??m.id)+' ['+m.id+']';row.append(itemThumb(m.id));
  const input=document.createElement('input');input.type='number';input.min='1';input.max='4000';input.step='1';input.value=m.count;input.oninput=()=>{m.count=input.valueAsNumber;upChanged();};
  const button=document.createElement('button');button.type='button';button.textContent='Usuń';button.onclick=()=>{upWorking.materials.splice(i,1);renderUpMaterials();upChanged();};
  label.append(input);row.append(label,button);host.append(row);
 }
 const used=new Set(upWorking.materials.map(m=>m.id));
 picker.replaceChildren(...itemRows().filter(d=>d.id!==upSelection?.item&&!used.has(d.id)).map(d=>new Option(d.data.name+' ['+d.id+']',d.id)));
}
function upControls(){
 const mode=el('upMode').value,locked=busy||!editable()||!upWorking;
 for(const id of ['upMode','upRace','upItem','upLevel','upQuality','upLoad'])el(id).disabled=busy||upDirty||(id==='upRace'||id==='upItem'?mode==='quality':id==='upLevel'?mode!=='upgradeRecipes':id==='upQuality'?mode!=='quality':false);
 el('upChance').disabled=locked||upSelection?.mode==='evolutions';
 el('upGold').disabled=locked;
 el('upCurrency').disabled=locked;
 el('upTarget').disabled=locked||!(upSelection?.mode==='evolutions'||upSelection?.mode==='upgradeRecipes'&&upSelection.level===reforgeTargetLevel);
 el('upMaterialPicker').disabled=locked;
 el('upAdd').disabled=locked||!el('upMaterialPicker').value||(upWorking?.materials.length??0)>=30;
 for(const node of el('upMaterials').querySelectorAll('input,button'))node.disabled=locked;
 el('upAddMany').disabled=locked||(upWorking?.materials.length??0)>=30;
 el('upSave').disabled=locked||!upDirty;
 el('upReset').disabled=locked||upDirty||upSelection?.mode==='quality'||!upEntry(upSelection);
 el('upDiscard').disabled=busy||!upDirty;
}
function clearUpSelection(){upWorking=null;upSelection=null;renderUp();upControls();}
el('upMode').onchange=clearUpSelection;
el('upRace').onchange=()=>{refreshUpgradeItems();clearUpSelection();};
for(const id of ['upItem','upLevel','upQuality'])el(id).onchange=clearUpSelection;
el('upLoad').onclick=()=>{
 const s=readUpSelection();if(!s||!upDefinition(s.mode)){status('Brak konfiguracji w tej wersji.');return;}
 upSelection=s;const entry=upEntry(s);
 upWorking=entry?structuredClone(entry):s.mode==='evolutions'?{gold:0,materials:[]}:{chance:100,gold:0,materials:[]};
 upDirty=false;renderUp();upControls();
};
for(const [id,key] of [['upChance','chance'],['upGold','gold']])el(id).oninput=()=>{if(upWorking){upWorking[key]=el(id).valueAsNumber;upChanged();}};
el('upCurrency').onchange=()=>{if(!upWorking)return;const v=el('upCurrency').value;if(v==='gold')delete upWorking.currency;else upWorking.currency=v;upChanged();};
el('upTarget').onchange=()=>{if(!upWorking)return;const value=el('upTarget').value;if(value==='')delete upWorking.target;else upWorking.target=value==='__none'?null:value;upChanged();};
el('upAdd').onclick=()=>{const id=el('upMaterialPicker').value;if(!upWorking||!id)return;upWorking.materials.push({id,count:1});renderUpMaterials();upChanged();};
el('upAddMany').onclick=()=>{const r=upWorking;if(!r)return;pickMany({options:itemOptionPairs(),taken:[...r.materials.map(m=>m.id),upSelection?.item],limit:30-r.materials.length,
 fields:[{key:'count',label:'Ilość',value:1,min:1,max:4000,step:1}],
 add:(ids,{count})=>{r.materials.push(...ids.map(id=>({id,count})));renderUpMaterials();upChanged();}});};
el('upDiscard').onclick=()=>{const s=upSelection;upWorking=upEntry(s)?structuredClone(upEntry(s)):null;upDirty=false;renderUp();upControls();};
async function saveUp(remove=false){
 const s=upSelection,r=upWorking,d=s&&upDefinition(s.mode);if(!d||!s||!editable())return;
 const data=structuredClone(d.data);
 if(remove){if(s.mode==='quality')return;delete data[s.mode][s.key];}
 else{
  if(!r||!Number.isSafeInteger(r.gold)||r.gold<0||(s.mode!=='evolutions'&&(!Number.isFinite(r.chance)||r.chance<0||r.chance>100))||r.materials.some(m=>!Number.isInteger(m.count)||m.count<1||m.count>4000))throw Error('Nieprawidłowe koszty, szansa lub materiały.');
  if(s.mode==='quality')data.recipes[s.key]=structuredClone(r);else (data[s.mode]??={})[s.key]=structuredClone(r);
 }
 const result=await request(root+'/edit',{revisionId:revision.id,kind:d.kind,id:d.id,expectedData:d.data,data});
 d.data=result.definition.data;upDirty=false;upWorking=upEntry(s)?structuredClone(upEntry(s)):null;review=null;el('auditPanel').hidden=true;renderUp();status(remove?'Przywrócono domyślną recepturę w szkicu.':'Zapisano recepturę w szkicu.');
}
el('upSave').onclick=()=>void run(()=>saveUp());
el('upReset').onclick=()=>{if(confirmClick('Usunąć indywidualną recepturę i przywrócić reguły domyślne?'))void run(()=>saveUp(true));};


function smithDefinition(){return definitions.find(d=>d.kind==='smith_rules'&&d.id==='profession');}
function loadSmithEditor(){
 const d=smithDefinition();smithWorking=d?structuredClone(d.data):null;smithDirty=false;
 if(smithWorking){
  smithWorking.trainingResultCheckpoint??={level:5,chance:5};
  smithWorking.smithDropCheckpoint??={level:10,chance:1};
  smithWorking.trainingBaseCheckpoint??={level:25,chance:5};
 }
 renderSmithEditor();
}
function smithChanged(){smithDirty=true;review=null;el('auditPanel').hidden=true;smithSummary();controls();}
function smithNumber(parent,label,value,min,max,step,write){
 const field=document.createElement('label');field.textContent=label;
 const input=document.createElement('input');input.type='number';input.min=String(min);input.max=String(max);input.step=String(step);input.value=value;
 input.oninput=()=>{write(input.valueAsNumber);smithChanged();};
 field.append(input);parent.append(field);
}
function smithSummary(){
 const r=smithWorking;
 el('smithRulesSummary').textContent=r?'Całkowite EXP do maksymalnego poziomu: '+displayNumber(r.experiencePerLevel*r.maxLevel*(r.maxLevel-1)/2)+' · Poziom 1 → 2: '+displayNumber(r.experiencePerLevel)+' EXP':'Brak konfiguracji profesji w tej wersji.';
}
function renderSmithEditor(){
 const general=el('smithGeneral'),checkpoints=el('smithCheckpoints'),craft=el('smithCraftExperience'),quality=el('smithQualityExperience');
 for(const host of [general,checkpoints,craft,quality])host.replaceChildren();
 const r=smithWorking;if(!r){smithSummary();return;}
 smithNumber(general,'Maksymalny poziom',r.maxLevel,2,100,1,v=>r.maxLevel=v);
 smithNumber(general,'EXP × aktualny poziom',r.experiencePerLevel,1,10000,1,v=>r.experiencePerLevel=v);
 smithNumber(general,'Początek drugiego przedziału',r.rewardBandLevels[0],1,100,1,v=>r.rewardBandLevels[0]=v);
 smithNumber(general,'Początek trzeciego przedziału',r.rewardBandLevels[1],1,100,1,v=>r.rewardBandLevels[1]=v);
 for(const [key,label,unit] of [['trainingResultCheckpoint','Rezultat treningu','chance'],['smithDropCheckpoint','Drop materiałów kowalskich','chance'],['experienceCheckpoint','Dodatkowe EXP kowalstwa','bonus'],['upgradeCheckpoint','Szansa ulepszania','chance'],['trainingBaseCheckpoint','Bazowa wartość treningu','chance'],['qualityCheckpoint','Szansa podniesienia jakości','chance']]){
  const row=document.createElement('div');row.className='fields';const title=document.createElement('strong');title.textContent=label;row.append(title);
  smithNumber(row,'Poziom',r[key].level,1,100,1,v=>r[key].level=v);
  smithNumber(row,unit==='bonus'?'Dodatkowe EXP':'Premia (%)',r[key][unit],0,unit==='bonus'?10000:100,unit==='bonus'?1:'any',v=>r[key][unit]=v);
  checkpoints.append(row);
 }
 for(const [kind,host,tiers] of [['craftExperience',craft,[1,100,250,500]],['qualityExperience',quality,[0,1,2,3]]]){
  for(let band=0;band<3;band++){
   const title=document.createElement('h4');title.textContent='Przedział '+(band+1);host.append(title);
   for(const tier of tiers){
    const row=document.createElement('div');row.className='fields';const label=document.createElement('strong');
    label.textContent=kind==='craftExperience'?'Poziom przedmiotu '+tier:['Pospolity → Zwyczajny','Zwyczajny → Rzadki','Rzadki → Epicki','Epicki → Legendarny'][tier];
    row.append(label);const pair=r[kind][band][tier];
    smithNumber(row,'Sukces – EXP',pair[0],0,10000,1,v=>pair[0]=v);
    smithNumber(row,'Porażka – EXP',pair[1],0,10000,1,v=>pair[1]=v);
    host.append(row);
   }
  }
 }
 smithSummary();
}
function smithControls(){
 const locked=busy||!editable()||!smithWorking;
 for(const node of el('smithRulesPanel').querySelectorAll('input'))node.disabled=locked;
 el('smithRulesSave').disabled=locked||!smithDirty;
 el('smithRulesDiscard').disabled=busy||!smithDirty;
}
el('smithRulesDiscard').onclick=()=>{loadSmithEditor();controls();};
el('smithRulesSave').onclick=()=>void run(async()=>{
 const d=smithDefinition(),r=smithWorking;if(!d||!r||!editable())return;
 const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
 if(!int(r.maxLevel,2,100)||!int(r.experiencePerLevel,1,10000)||!r.rewardBandLevels.every(v=>int(v,1,r.maxLevel))||r.rewardBandLevels[0]>=r.rewardBandLevels[1])throw Error('Sprawdź poziomy i wymagania EXP.');
 for(const key of ['trainingResultCheckpoint','smithDropCheckpoint','experienceCheckpoint','upgradeCheckpoint','trainingBaseCheckpoint','qualityCheckpoint']){
  const p=r[key];if(!int(p.level,1,r.maxLevel)||(key==='experienceCheckpoint'?!int(p.bonus,0,10000):!Number.isFinite(p.chance)||p.chance<0||p.chance>100))throw Error('Nieprawidłowy próg: '+key);
 }
 for(const kind of ['craftExperience','qualityExperience'])for(const band of r[kind])for(const pair of Object.values(band))if(!pair.every(v=>int(v,0,10000)))throw Error('Nieprawidłowa nagroda EXP.');
 const result=await request(root+'/edit',{revisionId:revision.id,kind:d.kind,id:d.id,expectedData:d.data,data:r});
 d.data=result.definition.data;loadSmithEditor();status('Zapisano zasady profesji w szkicu.');
});


function enemyRows(){
 const mode=el('enemyMode').value;
 return definitions.filter(d=>mode==='loot_table'?d.kind==='loot_table':d.kind==='enemy'&&d.data.mode===mode);
}
function enemyOriginal(){return enemyRows().find(d=>d.id===enemySelected);}
function enemyList(){
 const mode=el('enemyMode').value,filter=el('enemyMapFilter').value,q=el('enemySearch').value.trim().toLowerCase();
 const rows=enemyRows().filter(d=>(mode==='loot_table'||!filter||d.data.mapId===filter)&&(!q||(d.id+' '+(d.data.name??'')).toLowerCase().includes(q)));
 const select=el('enemySelect');select.replaceChildren(new Option('Wybierz definicję',''),...rows.map(d=>new Option((d.data.name??d.id)+' ['+d.id+']',d.id)));select.value=enemySelected??'';
}
function loadEnemyEditor(){
 const filter=el('enemyMapFilter'),old=filter.value;
 filter.replaceChildren(new Option('Wszystkie mapy',''),...maps.map(m=>new Option(m.name,m.id)));
 if([...filter.options].some(o=>o.value===old))filter.value=old;
 enemySelected=enemyRows().find(d=>d.id===enemySelected)?.id??enemyRows()[0]?.id??null;
 enemyWorking=enemyOriginal()?structuredClone(enemyOriginal().data):null;enemyDirty=false;enemyList();renderEnemy();
}
function enemyChanged(){enemyDirty=true;review=null;el('auditPanel').hidden=true;controls();}
function enemyField(host,label,value,write,{numeric=false,optional=false,min=0,max=Number.MAX_SAFE_INTEGER,step='any'}={}){
 const field=document.createElement('label');field.textContent=label;
 const input=document.createElement('input');input.type=numeric?'number':'text';input.value=value??'';
 if(numeric){input.min=String(min);input.max=String(max);input.step=String(step);}
 if(optional)input.placeholder='Automatycznie';
 input.oninput=()=>{write(numeric?(optional&&input.value===''?undefined:input.valueAsNumber):input.value);enemyChanged();};
 field.append(input);host.append(field);
}
function enemyDropRows(){
 if(!enemyWorking)return null;
 if(el('enemyMode').value==='loot_table')return enemyWorking.rows??enemyWorking.entries;
 return enemyWorking.drops;
}
function renderEnemy(){
 const fields=el('enemyFields'),stats=el('enemyStats'),special=el('enemySpecial'),d=enemyWorking,mode=el('enemyMode').value;
 fields.replaceChildren();stats.replaceChildren();special.replaceChildren();
 el('enemyCustomLabel').hidden=mode!=='mob';el('enemyCustomDrop').checked=Array.isArray(d?.drops);
 el('enemyEditorHint').textContent=!d?'Wybierz definicję.':mode==='mob'?'Puste pola statystyk liczą się ze wzorcowej postaci z poziomu moba.':mode==='boss'?'HP ustawiasz ręcznie. Puste pola statystyk liczą się ze wzorcowej postaci z poziomu bossa. Parametry specjalne są opcjonalne.':'Edycja wspólnej tabeli łupów.';
 if(d&&mode==='loot_table'){
  if(enemySelected?.startsWith('world_'))enemyField(fields,'Minimalny poziom gracza (opcjonalnie)',d.minimumPlayerLevel,v=>{if(v===undefined)delete d.minimumPlayerLevel;else d.minimumPlayerLevel=v;},{numeric:true,optional:true,min:1,step:1});
 }else if(d){
  enemyField(fields,'Nazwa',d.name,v=>d.name=v);
  enemyField(fields,'Poziom',d.level,v=>d.level=v,{numeric:true,min:1,max:1000000,step:1});
  const map=document.createElement('label');map.textContent='Mapa';const val=document.createElement('select');val.replaceChildren(...maps.map(m=>new Option(m.name,m.id)));val.value=d.mapId;val.dataset.fixed=enemySelected?'yes':'no';val.onchange=()=>{d.mapId=val.value;enemyChanged();};map.append(val);fields.append(map);
  if(mode==='mob'){if(enemySelected){const label=document.createElement('span');label.textContent='Wariant: '+d.variant;fields.append(label);}else enemyField(fields,'Wariant (1–3)',d.variant,v=>d.variant=v,{numeric:true,min:1,max:3,step:1});}
  else{
   enemyField(fields,'Złoto',d.gold,v=>d.gold=v,{numeric:true,step:1});
   enemyField(fields,'EXP',d.exp,v=>d.exp=v,{numeric:true,step:1});
   for(const [key,label,min,max,step] of [['firstHalfHpAttackMultiplier','Mnożnik ataku w pierwszej połowie HP',1,100,'any'],['healAmount','Regenerowane HP',0,2147483647,1],['healIntervalMs','Odstęp regeneracji (ms)',100,86400000,1]])enemyField(special,label,d.special?.[key],v=>{if(v===undefined){if(d.special)delete d.special[key];}else (d.special??={})[key]=v;},{numeric:true,optional:true,min,max,step});
  }
  const values=mode==='mob'?(d.combat??{}):d.stats;
  for(const [key,label] of Object.entries({strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI',attack:'Atak',defense:'Obrona',hp:'HP',stunResistancePct:'Odporność na ogłuszenie (%)',...(mode==='mob'?{gold:'Złoto'}:{})})){
   const optional=mode==='mob'||key!=='hp';
   enemyField(stats,label,values?.[key],v=>{
    const target=mode==='mob'?(d.combat??={}):d.stats;
    if(v===undefined)delete target[key];else target[key]=v;
    if(mode==='mob'&&!Object.keys(target).length)delete d.combat;
   },{numeric:true,optional,min:key==='hp'?1:0,max:key==='stunResistancePct'?100:Number.MAX_SAFE_INTEGER});
  }
 }
 renderEnemyDrops();
}
function renderEnemyDrops(){
 const host=el('enemyDrops'),picker=el('enemyDropItem'),rows=enemyDropRows();host.replaceChildren();picker.replaceChildren();
 if(!Array.isArray(rows))return;
 const items=[...itemRows(),...particleRows()];
 for(const [i,r] of rows.entries()){
  const row=document.createElement('div');row.className='fields';const title=document.createElement('strong');title.textContent=(items.find(d=>d.id===r.itemId)?.data.name??r.itemId)+' ['+r.itemId+']';title.prepend(itemThumb(r.itemId));row.append(title);
  enemyField(row,'Ilość',r.quantity,v=>r.quantity=v,{numeric:true,min:1,step:1});
  enemyField(row,'Szansa (%)',r.chancePct,v=>r.chancePct=v,{numeric:true,max:100});
  if(el('enemyMode').value!=='boss'){
   const label=document.createElement('label');label.textContent='Premia kowalstwa';const check=document.createElement('input');check.type='checkbox';check.checked=r.smithBonus===true;check.onchange=()=>{if(check.checked)r.smithBonus=true;else delete r.smithBonus;enemyChanged();};label.append(check);row.append(label);
  }
  const button=document.createElement('button');button.type='button';button.textContent='Usuń';button.onclick=()=>{rows.splice(i,1);renderEnemyDrops();enemyChanged();};row.append(button);host.append(row);
 }
 picker.replaceChildren(...items.map(d=>new Option(d.data.name+' ['+d.id+']',d.id)));
}
function enemyControls(){
 const locked=busy||!editable()||!enemyWorking;
 el('enemyMode').disabled=busy||enemyDirty;
 el('enemyMapFilter').disabled=busy||el('enemyMode').value==='loot_table';
 for(const id of ['enemySearch','enemySelect'])el(id).disabled=busy;
 el('enemyNew').disabled=busy||!editable()||el('enemyMode').value==='loot_table'||!maps.length;
 for(const host of ['enemyFields','enemyStats','enemyDrops','enemySpecial'])for(const node of el(host).querySelectorAll('input,button,select'))node.disabled=locked||node.dataset.fixed==='yes';
 el('enemyCustomDrop').disabled=locked||el('enemyMode').value!=='mob';
 el('enemyDropItem').disabled=locked||!Array.isArray(enemyDropRows());
 el('enemyAddDrop').disabled=locked||!Array.isArray(enemyDropRows())||!el('enemyDropItem').value||(enemyDropRows()?.length??0)>=1000;
 el('enemyAddDrops').disabled=locked||!Array.isArray(enemyDropRows())||enemyDropRows().length>=1000;
 el('enemySave').disabled=locked||!enemyDirty;el('enemyDiscard').disabled=busy||!enemyDirty;
}
el('enemyNew').onclick=()=>{if(enemyDirty&&!confirmClick('Odrzucić niezapisane zmiany?'))return;const mode=el('enemyMode').value,mapId=el('enemyMapFilter').value||maps[0]?.id;if(!mapId||!['mob','boss'].includes(mode))return;enemySelected=null;enemyWorking=mode==='mob'?{mode,mapId,name:'',level:1,variant:1}:{mode,mapId,name:'',level:1,stats:{hp:1},gold:0,exp:0,drops:[]};el('enemySelect').value='';renderEnemy();enemyChanged();};
el('enemyMode').onchange=()=>{enemySelected=null;loadEnemyEditor();controls();};
el('enemyMapFilter').onchange=enemyList;el('enemySearch').oninput=enemyList;
el('enemySelect').onchange=()=>{
 if(enemyDirty&&!confirmClick('Odrzucić niezapisane zmiany przeciwnika?')){el('enemySelect').value=enemySelected??'';return;}
 enemySelected=el('enemySelect').value||null;enemyWorking=enemyOriginal()?structuredClone(enemyOriginal().data):null;enemyDirty=false;renderEnemy();controls();
};
el('enemyCustomDrop').onchange=()=>{
 if(!enemyWorking)return;
 if(el('enemyCustomDrop').checked)enemyWorking.drops??=[];else delete enemyWorking.drops;
 renderEnemyDrops();enemyChanged();
};
el('enemyAddDrop').onclick=()=>{const rows=enemyDropRows(),id=el('enemyDropItem').value;if(!Array.isArray(rows)||!id)return;rows.push({itemId:id,quantity:1,chancePct:1});renderEnemyDrops();enemyChanged();};
el('enemyAddDrops').onclick=()=>{const rows=enemyDropRows();if(!Array.isArray(rows))return;pickMany({options:itemOptionPairs([...itemRows(),...particleRows()]),taken:rows.map(r=>r.itemId),limit:listLimits.enemyDrops-rows.length,
 fields:[{key:'chancePct',label:'Szansa (%)',value:1,min:0,max:100},{key:'quantity',label:'Ilość',value:1,min:1,step:1}],
 add:(ids,{chancePct,quantity})=>{rows.push(...ids.map(itemId=>({itemId,quantity,chancePct})));renderEnemyDrops();enemyChanged();}});};
el('enemyDiscard').onclick=()=>{enemyWorking=enemyOriginal()?structuredClone(enemyOriginal().data):null;enemyDirty=false;renderEnemy();controls();};
el('enemySave').onclick=()=>void run(async()=>{
 const original=enemyOriginal(),d=enemyWorking;if(!d||!editable())return;
 const finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 if((!original||original.kind==='enemy')&&(!d.name.trim()||!Number.isInteger(d.level)||d.level<1||d.level>1000000||Object.entries(d.combat??{}).some(([k,v])=>!finite(v)||(k==='hp'&&v<1))||Object.entries(d.stats??{}).some(([k,v])=>typeof v==='number'&&!finite(v))))throw Error('Sprawdź nazwę, poziom i statystyki.');
 if((enemyDropRows()??[]).some(r=>!Number.isSafeInteger(r.quantity)||r.quantity<1||!finite(r.chancePct)||r.chancePct>100))throw Error('Sprawdź ilości i szanse dropu.');
 const id=original?.id??(d.mapId.toLowerCase()+(d.mode==='boss'?':boss':':mob:'+(d.variant-1)));
 if(!original&&definitions.some(x=>x.kind==='enemy'&&x.id===id))throw Error('Ten wariant lub boss już istnieje.');
 const result=await request(root+(original?'/edit':'/create'),{revisionId:revision.id,kind:original?.kind??'enemy',id,...(original?{expectedData:original.data}:{}),data:d});
 if(original)original.data=result.definition.data;else definitions.push(result.definition);enemySelected=id;enemyWorking=structuredClone(result.definition.data);enemyDirty=false;enemyList();renderEnemy();status('Zapisano definicję w szkicu.');
});


let transformationForms=[];
techniquePanel=createTechniquePanel({el,definitions:()=>definitions,forms:()=>transformationForms,locked:()=>busy||!editable(),isBusy:()=>busy,run,status,
 save:async(kind,d,data)=>{if(kind==='create'){const result=await request(root+'/create',{revisionId:revision.id,kind:'technique',id:data.id,data});definitions.push(result.definition);}else{const result=await request(root+'/edit',{revisionId:revision.id,kind:'technique',id:d.id,expectedData:d.data,data});d.data=result.definition.data;}},
 onDirty:()=>{review=null;el('auditPanel').hidden=true;},controls:()=>controls()});
// Szansa dropu cząsteczki z mobów to jej wiersz w tabeli łupów world_particles.
const particleTable=()=>definitions.find(d=>d.kind==='loot_table'&&d.id==='world_particles');
const particlePanel=createParticlePanel({el,
 chance:id=>particleTable()?.data.rows.find(r=>r.itemId==='particle:'+id)?.chancePct??0,
 checkChances:chances=>{
  const d=particleTable();if(!Object.keys(chances).length)return;
  if(!d)throw Error('Ten szkic nie ma tabeli dropu cząsteczek (world_particles).');
  // Niezapisana kopia tej tabeli w edytorze łupów nadpisałaby potem nową szansę.
  if(enemyDirty&&enemySelected===d.id)throw Error('Najpierw zapisz albo odrzuć zmiany tabeli „world_particles” w edytorze łupów.');
 },
 saveChances:async chances=>{
  const d=particleTable(),entries=Object.entries(chances);if(!entries.length)return;
  const data=structuredClone(d.data);
  for(const [id,chancePct] of entries){const row=data.rows.find(r=>r.itemId==='particle:'+id);if(row)row.chancePct=chancePct;else data.rows.push({itemId:'particle:'+id,quantity:1,chancePct});}
  const result=await request(root+'/edit',{revisionId:revision.id,kind:d.kind,id:d.id,expectedData:d.data,data});d.data=result.definition.data;
  if(!enemyDirty)loadEnemyEditor();
 },
 def:()=>definitions.find(d=>d.kind==='combat_rules'&&d.id==='particles'),locked:()=>busy||!editable()||!definitions.some(d=>d.kind==='combat_rules'&&d.id==='particles'),isBusy:()=>busy,run,status,
 save:async(d,data)=>{const result=await request(root+'/edit',{revisionId:revision.id,kind:d.kind,id:d.id,expectedData:d.data,data});d.data=result.definition.data;},
 artList:()=>itemArtCatalog,artUrl:itemArtUrl,techniques:()=>definitions.filter(d=>d.kind==='technique').map(d=>({id:d.id,name:d.data.name})),onDirty:()=>{review=null;el('auditPanel').hidden=true;}});
// Cząsteczki jako „przedmioty” w tabelach łupów: id particle:<id>.
const particleRows=()=>(definitions.find(d=>d.kind==='combat_rules'&&d.id==='particles')?.data.particles??[]).map(p=>({id:'particle:'+p.id,data:{name:p.name,image:p.image}}));
const medals=createMedalPanel({el,def:()=>definitions.find(d=>d.kind==='combat_rules'&&d.id==='medals'),locked:()=>busy||!editable()||!definitions.some(d=>d.kind==='combat_rules'&&d.id==='medals'),isBusy:()=>busy,run,status,
 save:async(d,data)=>{const result=await request(root+'/edit',{revisionId:revision.id,kind:d.kind,id:d.id,expectedData:d.data,data});d.data=result.definition.data;},
 artList:()=>itemArtCatalog,artUrl:itemArtUrl,upload:async file=>{const asset=await uploadPng(file,token);if(!itemArtCatalog.includes(asset.path))itemArtCatalog.unshift(asset.path);return asset.path;},
 onDirty:()=>{review=null;el('auditPanel').hidden=true;}});
const setDefinition=()=>definitions.find(d=>d.kind==='combat_rules'&&d.id==='item_sets');
const setPanel=createSetPanel({el,def:setDefinition,locked:()=>busy||!editable(),isBusy:()=>busy,run,status,
 nameOf:id=>definitions.find(d=>d.kind==='item'&&d.id===id)?.data.name??id,
 // Pierwszy zapis tworzy definicję; kolejne ją edytują.
 save:async(d,data)=>{if(d){const result=await request(root+'/edit',{revisionId:revision.id,kind:d.kind,id:d.id,expectedData:d.data,data});d.data=result.definition.data;}else{const result=await request(root+'/create',{revisionId:revision.id,kind:'combat_rules',id:'item_sets',data});definitions.push(result.definition);}},
 onDirty:()=>{review=null;el('auditPanel').hidden=true;}});
const itemOptions=filter=>definitions.filter(d=>d.kind==='item'&&!d.data.retired&&filter(d.data)).map(d=>[d.id,d.data.name]).sort((a,b)=>a[1].localeCompare(b[1],'pl'));
const bossPanel=createBossPanel({el,def:()=>definitions.find(d=>d.kind==='combat_rules'&&d.id==='world_bosses'),locked:()=>busy||!editable(),isBusy:()=>busy,run,status,
 items:()=>itemOptions(()=>true),essences:()=>itemOptions(d=>d.slot==='esencja'),maps:()=>maps.filter(m=>m.id!=='kwatera').map(m=>[m.id,m.name??m.id]),
 upload:async file=>{const asset=await uploadPng(file,token);return asset.path;},
 save:async(d,data)=>{const result=await request(root+'/edit',{revisionId:revision.id,kind:d.kind,id:d.id,expectedData:d.data,data});d.data=result.definition.data;},
 onDirty:()=>{review=null;el('auditPanel').hidden=true;}});
const groupBossPanel=createGroupBossPanel({el,def:()=>definitions.find(d=>d.kind==='combat_rules'&&d.id==='group_bosses'),locked:()=>busy||!editable(),isBusy:()=>busy,run,status,
 items:()=>itemOptions(()=>true),maps:()=>maps.filter(m=>m.id!=='kwatera').map(m=>[m.id,m.name??m.id]),
 upload:async file=>{const asset=await uploadPng(file,token);return asset.path;},
 save:async(d,data)=>{const result=await request(root+'/edit',{revisionId:revision.id,kind:d.kind,id:d.id,expectedData:d.data,data});d.data=result.definition.data;},
 onDirty:()=>{review=null;el('auditPanel').hidden=true;}});
function bossDailyDefinition(){return definitions.find(d=>d.kind==='combat_rules'&&d.id==='boss_daily');}
function loadBossDaily(){el('bossDailyMax').value=bossDailyDefinition()?.data.maxWins??'';bossDailyDirty=false;}
function bossDailyControls(){
 const locked=busy||!editable()||!bossDailyDefinition();
 el('bossDailyMax').disabled=locked;el('bossDailySave').disabled=locked||!bossDailyDirty;el('bossDailyDiscard').disabled=busy||!bossDailyDirty;
}
el('bossDailyMax').oninput=()=>{bossDailyDirty=true;review=null;el('auditPanel').hidden=true;controls();};
el('bossDailyDiscard').onclick=()=>{loadBossDaily();controls();};
el('bossDailySave').onclick=()=>void run(async()=>{
 const d=bossDailyDefinition(),maxWins=el('bossDailyMax').valueAsNumber;
 if(!d||!editable())return;
 if(!Number.isInteger(maxWins)||maxWins<1||maxWins>1000)throw Error('Limit musi wynosić od 1 do 1000.');
 const result=await request(root+'/edit',{revisionId:revision.id,kind:d.kind,id:d.id,expectedData:d.data,data:{...d.data,maxWins}});
 d.data=result.definition.data;loadBossDaily();status('Zapisano limit bossów w szkicu.');
});

const coreFields={world_clock:{"maxDurationMs":"Maksymalny czas walki (ms)","regenMs":"Odstęp regeneracji (ms)","beanCheckMs":"Odstęp sprawdzania fasolek (ms)","normalBaseMs":"Bazowy odstęp ataków (ms)","bossBaseMs":"Bazowy odstęp ataków bossa (ms)","minEnemyMs":"Minimalny odstęp ataków wroga (ms)","speedFactor":"Redukcja odstępu za punkt szybkości (ms)","minHeroMs":"Minimalny odstęp ataków gracza (ms)","greenAttackSpeedPct":"Zielona fasolka: premia szybkości ataku (%)"},world_status_effects:{bleedTicks:'Krwawienie: liczba impulsów',bleedDamagePct:'Krwawienie: część aktualnego HP na impuls (%)',bleedIntervalMs:'Krwawienie: odstęp impulsów (ms)',stunDurationMs:'Ogłuszenie: czas działania (ms)'},world_beans:{redRestorePct:'Czerwona fasolka: odzysk HP (%)',blueRestorePct:'Niebieska fasolka: odzysk KI (%)',greenDurationMs:'Zielona fasolka: czas działania (ms)'},world_regeneration:{regenBase:'Bazowa regeneracja',regenLevelStep:'Liczba poziomów za dodatkowy punkt regeneracji',hpRegenFactor:'Mnożnik regeneracji HP',kiRegenFactor:'Mnożnik regeneracji KI'},world_mob_stats:{trainingsPerLevel:'Wzorcowa postać: 6-godzinne treningi na poziom',mobHits:'HP moba: tyle ciosów wzorcowej postaci',mobStatPct:'Statystyki moba (% wzorcowej postaci)',bossStatPct:'Statystyki bossa (% wzorcowej postaci)',mobMinDamagePct:'Trafienie moba: minimum % maks. HP gracza',bossMinDamagePct:'Trafienie bossa: minimum % maks. HP gracza',goldPerLevel:'Złoto za poziom'},mob_xp:{"qualityBase.0":"Bazowe EXP — mob 1","qualityBase.1":"Bazowe EXP — mob 2","qualityBase.2":"Bazowe EXP — mob 3","highDifference":"Próg wyższego poziomu przeciwnika","highMultiplier":"Mnożnik przy dużej przewadze moba","positiveMultiplier":"Mnożnik przy wyższym poziomie moba","equalMultiplier":"Mnożnik przy równym poziomie","lowDifference":"Próg niższego poziomu przeciwnika (ujemny)","lowMultiplier":"Mnożnik przy dużej przewadze gracza","negativeStep":"Redukcja mnożnika za poziom przewagi gracza","spiritFactor":"Premia EXP za rangę rozwoju duchowego (%)","doubleMultiplier":"Mnożnik dodatkowego EXP","goldPct":"Złoto z mobów (%)"},active_skills:{"guardRounds":"Obrona: liczba rund","guardPerRankPct":"Obrona: redukcja obrażeń za rangę (%)","stunRounds":"Ogłuszenie: liczba rund","stunPerRankPct":"Ogłuszenie: szansa za rangę (%)","bleedRounds":"Krwawienie: liczba rund","bleedPerRankPct":"Krwawienie: szansa za rangę (%)","bleedDamagePct":"Krwawienie: część obrażeń (%)","kiStrikeBasePct":"Uderzenie KI: bazowy mnożnik (%)","kiStrikePerRankPct":"Uderzenie KI: przyrost za rangę (%)"},passive_skills:{"stats":"Medytacja: statystyki za rangę","attack":"Medytacja: atak od 6. rangi","trainingBase":"Trening: baza (%)","trainingResult":"Trening: wynik od 6. rangi (%)","critDamage":"Mistrz: krytyk (%)","techCritDamage":"Mistrz: krytyk techniki od 6. rangi (%)","techniqueAttack":"KI: obrażenia technik","techCritChance":"KI: szansa krytyka od 6. rangi (%)","hp":"Postawa: HP","defense":"Postawa: obrona od 6. rangi","doubleBossDrop":"Podwójny łup bossa (%)","mobGold":"Złoto z mobów od 6. rangi (%)","mobExp":"EXP z mobów (%)","doublePvmExp":"Podwójne EXP od 6. rangi (%)","upgrade":"Kowalstwo: szansa ulepszenia (%)","quality":"Kowalstwo: szansa jakości (%)","materialDiscount":"Kowalstwo: zniżka materiałów od 6. rangi","addBonus":"Kowalstwo: przyszła szansa dodatkowego bonusu (%)"},item_scaling:{'qualityMultipliers.0':'Mnożnik jakości Pospolity','qualityMultipliers.1':'Mnożnik jakości Zwyczajny','qualityMultipliers.2':'Mnożnik jakości Rzadki','qualityMultipliers.3':'Mnożnik jakości Epicki','qualityMultipliers.4':'Mnożnik jakości Legendarny',flatGrowth:'Mnożnik bonusów liczbowych za ulepszenie',percentTarget:'Docelowa wartość bonusu procentowego',percentTargetLevel:'Poziom osiągnięcia docelowego bonusu'},movement:{basePixelsPerSecond:'Bazowa prędkość ruchu (piksele/s)'},skills:{levelsPerPoint:'Liczba poziomów postaci za punkt umiejętności'},spirit:{initialChancePct:'Początkowa szansa zdobycia punktów (%)',chanceLossPerLevelPct:'Spadek szansy za poziom (%)',minimumChancePct:'Minimalna szansa (%)',basePoints:'Bazowa liczba punktów',progressRankPoints:'Dodatkowe punkty za rangę postępu'},training:{bodyBase:'Bazowy bonus treningu ciała',soulBase:'Bazowy bonus treningu ducha',levelFactor:'Mnożnik poziomu postaci (wartość bazowa = poziom × mnożnik + wartość kluczowa)',hourMultiplier:'Mnożnik kolejnej godziny (baza × (1 + mnożnik × (godziny − 1)))'},starter:{'stats.strength':'Początkowa siła','stats.speed':'Początkowa szybkość','stats.endurance':'Początkowa wytrzymałość','stats.intelligence':'Początkowa inteligencja','stats.ki':'Początkowe KI',level:'Poziom początkowy'},vitals:{baseHp:'Bazowe HP',baseKi:'Bazowe KI',hpPerEndurance:'HP za punkt wytrzymałości',kiPerKi:'Maks. KI za punkt KI'},attributes:{attackPerStrength:'Atak za punkt siły',defensePerEndurance:'Obrona za punkt wytrzymałości',spiritAttackFactor:'Współczynnik premii duchowej do ataku'},hit:{normalCritPct:'Bazowy krytyk zwykły (%)',techniqueCritPct:'Bazowy krytyk techniki (%)',speedDodgePct100:'Unik z szybkości przy przewadze 100% (%)',speedDodgePct200:'Unik przy przewadze 200% (%)',speedDodgePct300:'Unik przy przewadze 300% (%)',speedDodgePct400:'Unik przy przewadze 400% (%)',speedDodgePct500:'Unik przy przewadze 500% i większej, czyli limit (%)',techniqueArmorPct:'Pancerz uwzględniany przez technikę (%)',minimumDamagePct:'Minimalne obrażenia (%)',armorDivisor:'Dzielnik pancerza'},techniques:{kiAttackFactor:'Współczynnik KI do obrażeń',intelligenceReductionFactor:'Redukcja technik za każdy 1% przewagi inteligencji (p.p.)',maxIntelligenceReduction:'Maksymalna redukcja od inteligencji (ułamek)',cooldownRounds:'Odnowienie techniki (rundy)'},duel:{maxRounds:'Maksymalna liczba rund'},experience:{maxLevel:'Maksymalny poziom',firstEnd:'Koniec pierwszego przedziału',secondEnd:'Koniec drugiego przedziału',thirdEnd:'Koniec trzeciego przedziału',firstStep:'EXP za poziom w pierwszym przedziale',secondBase:'Podstawa drugiego przedziału',secondStep:'Przyrost drugiego przedziału',thirdBase:'Podstawa trzeciego przedziału',thirdStep:'Przyrost trzeciego przedziału',exponentialBase:'Podstawa wzrostu wykładniczego',exponentialGrowth:'Mnożnik wzrostu wykładniczego',mobPenaltyLevel:'Od tego poziomu postaci moby i bossy dają mniej EXP',mobPenaltyMultiplier:'Mnożnik EXP z mobów i bossów od tego poziomu (0,5 = o połowę mniej)'}};
const defaultSpiritRequirements=[5,8,12,16,20,25,30,35,40,45,50,55,60,65,70,...Array.from({length:20},(_,i)=>75+i*5)];
coreFields.ascension={divinePctPerPoint:'Boska technika: % obrażeń bazowych za 1 punkt Boskiej KI'};
coreFields.technique_books={firstChancePct:'Szansa 1. udanego czytania (%)',lastChancePct:'Szansa 10. udanego czytania (%)'};
for(let i=0;i<35;i++)coreFields.spirit['requirements.'+i]='Punkty wymagane: poziom '+(i+1)+' → '+(i+2);
const travelCategories=['fabularne','gildyjne','miasta','treningowe','expowiska','wylaczona'];
const jsonRules=['shops','blacksmiths','headhunters','keepers','mark_rules','travel','market_rules','guild_rules','competitive_rules','daily_activities','usable_items','upgrade_rules','fishing','power_tower','form_pool','zeni_packs','chest_rules','card_rules','high_tower','knowledge','rebirth'];
// [43a] Pula bonusów form finalnych: nazwy pól formularza.
const formPoolNames={name:'Nazwa',prices:'Progi cen (od najniższych)',toLevel:'Do poziomu',cost:'Cena za poziom (cząsteczki)',bonuses:'Bonusy',id:'Działanie (nie zmieniaj)',step:'Krok (przyrost na poziom)',maxLevel:'Maksymalny poziom'};
const fishingNames={greeting:'Powitanie Rybaka',rodPrice:'Cena wędki (złoto)',baits:'Przynęty (od najlepszej)',price:'Cena (złoto)',catchPct:'Szansa na branie % (lista: wędka +0…+10)',rarePct:'Szansa na rzadki połów % (lista: wędka +0…+10)',upgradePct:'Szansa ulepszenia % (z +0 do +9)',upgradePoints:'Punkty do ulepszenia (z +0 do +9)',fish:'Ryby',rawId:'Surowa',deadId:'Zabita',friedId:'Smażona',weight:'Waga losowania',stat:'Bonus: xp, gold, training, drop albo mini',value:'Wielkość bonusu %',minutes:'Czas bonusu (minuty)',kill:'Zabijanie ryby (wagi)',bones:'Ości',shell:'Zawartość małża (waga; puste = nic)'};
// [T-008] Odrodzenie: nazwy pól formularza.
const rebirthNames={enabled:'System włączony (ściana, presja, odrodzenie)',firstWall:'Pierwsza ściana (poziom)',wallStep:'O tyle poziomów ściana rośnie po każdym odrodzeniu',maxRebirths:'Najwięcej odrodzeń',
 expPenalty:'Kara EXP nad ścianą (między progami wykładniczo)',over:'Poziomy ponad ścianę',pct:'Kara EXP %',pressureEveryLevels:'Boska presja: co tyle poziomów ponad ścianę',pressurePct:'Boska presja: −% statystyk za każdy próg',pressureMaxPct:'Boska presja: najwięcej %',
 removalMaxPct:'Odjęcie wytrenowanych statystyk, gdy nic nie zrobiono (%)',removalMinPct:'Odjęcie przy komplecie kategorii (%)',expBonusPct:'Premia EXP za każde odrodzenie (%)',pointsPerCategory:'Punkty do drzewka za pełną kategorię',categoryBaseBonusPct:'Bonus kategorii za samo odrodzenie (%)',
 secondGoalMultiplier:'Cele 2. odrodzenia: mnożnik',nextGoalMultiplier:'Cele kolejnych odrodzeń: mnożnik',techniqueLevel4:'Poziom postaci dla techniki na 4',techniqueLevel5:'Poziom postaci dla techniki na 5',categories:'Kategorie',goal:'Cel (1. odrodzenie)',weight:'Waga w zmniejszaniu kary',maxBonusPct:'Bonus przy pełnym celu (%)',
 trainings:'Godziny treningu',mobs:'Zabite moby',pvmPoints:'Punkty PvM',overLevel:'Poziom ponad ścianę',power:'Moc postaci',pvpWins:'Wygrane PvP',fame:'Chwała',crafted:'Wytworzony ekwipunek',worldBosses:'World Bossy',plus9:'Przedmioty na +9',loot:'Zdobyte przedmioty',miniBalls:'Miniaturowe Smocze Kule',orbLevel:'Poziom Kuli KI',orbPower:'Moc Kuli KI',spirit:'Rozwój duchowy',frags:'Fragi',fish:'Ryby',towerFloors:'Piętra Wieży Mocy',tree:'Drzewko Odrodzenia',paths:'Ścieżki',intelligence:'Ścieżka: Inteligencja',ki:'Ścieżka: Energia KI',strength:'Ścieżka: Siła',speed:'Ścieżka: Szybkość',endurance:'Ścieżka: Wytrzymałość',name:'Nazwa',description:'Opis',effect:'Efekt',value:'Siła (poziom L = siła + L × przyrost; Dominacja KI: siła to 1. poziom)',step:'Przyrost siły na poziom',levels:'Liczba poziomów',cost:'Koszt poziomu w punktach odrodzenia (0 = nie do kupienia)',extra:'Siła dodatkowa (znaczenie podaje nazwa efektu)',kiCost:'Koszt KI (jednostkę podaje nazwa efektu; tylko umiejętności)',kiCostStep:'Przyrost kosztu KI na poziom',cooldown:'Odnowienie w turach',levelsPerRebirth:'Poziomów węzła na jedno odrodzenie',kiRules:'Reguły umiejętności i ścieżki Energii KI',aura1:'Węzeł 12: 1. zabierana statystyka',aura2:'2. statystyka',aura3:'3. statystyka',aura4:'4. statystyka',aura5:'5. statystyka',skill1:'Mapa, wieże i bossy: 1. umiejętność w kolejce',skill2:'2. umiejętność w kolejce',skill3:'3. umiejętność w kolejce',endSkill1:'Wytrzymałość: 1. umiejętność w kolejce',endSkill2:'Wytrzymałość: 2. umiejętność w kolejce',endSkill3:'Wytrzymałość: 3. umiejętność w kolejce',worldBossImmune:'World Bossy odporne na dezintegrację, Przytłoczenie i Dezorientację',strSkill1:'Siła: 1. umiejętność w kolejce',strSkill2:'Siła: 2. umiejętność w kolejce',strSkill3:'Siła: 3. umiejętność w kolejce',intSkill1:'Inteligencja: 1. umiejętność w kolejce',intSkill2:'Inteligencja: 2. umiejętność w kolejce',intSkill3:'Inteligencja: 3. umiejętność w kolejce',mirrorMaxAttacks:'Obrócona Siła: najwięcej ataków',spdSkill1:'Szybkość: 1. umiejętność w kolejce',spdSkill2:'Szybkość: 2. umiejętność w kolejce',spdSkill3:'Szybkość: 3. umiejętność w kolejce',weakRolls:'Słaby Punkt: z ilu liczb losujemy (0…N−1)',weakHits:'Słaby Punkt: ile z nich to trafienie',weakPoints:'Słaby Punkt: liczba punktów',weakTopLevel:'Słaby Punkt: od tego poziomu mocniejszy',weakTopHits:'Słaby Punkt na mocniejszym poziomie: ile liczb to trafienie',weakTopPoints:'Słaby Punkt na mocniejszym poziomie: liczba punktów',weakShownPct:'Słaby Punkt: szansa pokazywana graczowi %',weakShownTopPct:'Słaby Punkt na mocniejszym poziomie: pokazywana szansa %',rageAutoHpPct:'Szał odpala się sam poniżej tylu % HP',drainBase:'Mapa: od czego liczy się wyssanie KI',shareStrength:'Węzeł 6: % podziału na siłę (cztery pola razem 100)',shareSpeed:'na szybkość',shareEndurance:'na wytrzymałość',shareIntelligence:'na inteligencję',resetZeni:'Koszt resetu drzewka w Zeni (0 = bez resetu)'};
// [T-008] Węzły drzewka: listy o stałej długości i efekt wybierany z bonusów, które gra umie naliczyć.
const rebirthRuleChoices=Object.fromEntries([...[1,2,3,4,5].map(i=>['aura'+i,[['strength','Siła'],['speed','Szybkość'],['endurance','Wytrzymałość'],['intelligence','Inteligencja'],['ki','KI']]]),...[1,2,3].map(i=>['skill'+i,[['overload','Przeładowanie KI'],['drain','Wyssanie KI'],['zap','Porażenie KI']]]),...[1,2,3].map(i=>['endSkill'+i,[['regen','Regeneracja'],['wave','Fala Uderzeniowa'],['charge','Ostatni Szturm']]]),...[1,2,3].map(i=>['strSkill'+i,[['rage','Szał'],['crush','Miażdżący Cios'],['daze','Przytłoczenie']]]),...[1,2,3].map(i=>['spdSkill'+i,[['perfect','Nienaganny Unik'],['confuse','Dezorientacja'],['strike','Błyskawiczny Cios']]]),...[1,2,3].map(i=>['intSkill'+i,[['paralyze','Paraliż'],['mirror','Obrócona Siła'],['stance','Dumna Postawa']]]),['drainBase',[['maxKi','maks. KI postaci'],['kiStat','statystyka KI postaci']]]]);
const rebirthFixed=new Set(['intelligence','ki','strength','speed','endurance']);
const rebirthEffects=()=>[['','brak (węzeł pusty)'],['zenkaiPvm','Szansa na Zenkai Power po walce PvM'],...['trainings','mobs','pvmPoints','overLevel','power','pvpWins','fame','crafted','worldBosses','plus9','loot','miniBalls','orbLevel','orbPower','spirit','frags','fish','towerFloors'].map(id=>[id,'Bonus jak za: '+rebirthNames[id]]),...[['kiZap','Porażenie KI (dodatkowa: % KI obrażeń; koszt: % maks. KI)'],['kiAttack','Ataki + % KI'],['kiShare','KI rozdzielona na statystyki'],['kiIgnore','Techniki pomijają redukcję'],['kiEndurance','Wytrzymałość + % KI'],['kiMind','Inteligencja przeciwnika − % KI'],['kiDrain','Wyssanie KI (dodatkowa: % wyssanej KI; koszt: punkty KI)'],['kiTraining','Trening KI'],['kiAura','Przewaga KI odbiera statystyki (dodatkowa: limit % statystyki)'],['kiDisintegrate','Dezintegracja (dodatkowa: szansa %)'],['kiAwaken','Zwiększone KI na start (dodatkowa: o ile % rośnie KI)'],['kiDominance','Baza technik za przewagę KI (dodatkowa: limit % przewagi)'],['kiOverload','Przeładowanie KI (dodatkowa: premia %; koszt: % aktualnej KI)']],['endWave','Fala Uderzeniowa (dodatkowa: % wytrzymałości na turę; koszt: punkty KI)'],['endStrength','Siła + % wytrzymałości'],['endReflect','Odbicie obrażeń'],['endStone','Inne statystyki w wytrzymałość'],['endDrain','Leczenie z zadanych obrażeń'],['endBastion','Obrona i HP za przewagę wytrzymałości (dodatkowa: limit % przewagi)'],['endRegen','Regeneracja HP (koszt: punkty KI)'],['endMountain','Różnica wytrzymałości do wszystkich statystyk'],['endWill','Zwiększona wytrzymałość na start (dodatkowa: o ile % rośnie)'],['endSecond','Drugi Oddech (dodatkowa: próg % HP)'],['endTraining','Trening wytrzymałości'],['endFury','Furia rannego (dodatkowa: za każde tyle % straconego HP)'],['endCharge','Ostatni Szturm (dodatkowa: liczba tur; koszt: punkty KI)'],['strCrush','Miażdżący Cios (dodatkowa: % obrony; koszt: punkty KI)'],['strVigor','Zdrowie za przewagę siły'],['strWeak','Słaby Punkt (siła: % rany)'],['strTwin','Podwójne Uderzenie (dodatkowa: ile ciosów)'],['strFrenzy','Furia Wojownika (dodatkowa: o ile % rosną statystyki)'],['strWrath','Gniew (dodatkowa: za każde tyle % straconego HP)'],['strDaze','Przytłoczenie (dodatkowa: liczba tur; koszt: punkty KI)'],['strGiant','Obrażenia krytyczne za przewagę siły'],['strSurge','Przypływ Mocy (dodatkowa: o ile % rośnie siła)'],['strFinish','Dobicie (siła: próg % HP)'],['strTraining','Trening siły'],['strThird','Trzeci Cios (dodatkowa: co który atak)'],['strRage','Szał (siła: próg % HP; dodatkowa: liczba tur; koszt: punkty KI)'],['spdStrike','Błyskawiczny Cios (siła: stałe obrażenia; dodatkowa: % szybkości; koszt: punkty KI)'],['spdCounter','Kontra (siła: % szybkości)'],['spdMomentum','Pęd Siły (siła: % przewagi szybkości)'],['spdLastDodge','Drugi rzut na unik (siła: o ile niższy próg; dodatkowa: próg %)'],['spdWind','Wiatr w Nogach (dodatkowa: limit % przewagi)'],['spdFlurry','Seria Ciosów (siła: ile ciosów; dodatkowa: co który atak)'],['spdConfuse','Dezorientacja (dodatkowa: liczba tur; koszt: punkty KI)'],['spdTempo','Słabsze statystyki i bonusy wroga'],['spdBurst','Zryw (dodatkowa: o ile % rośnie szybkość)'],['spdReply','Odpowiedź po uniku (siła: % ataku)'],['spdTraining','Trening szybkości'],['spdBlade','Ostrze Pędu (siła: % szybkości)'],['spdPerfect','Nienaganny Unik (siła: szansa %; dodatkowa: liczba tur; koszt: punkty KI)'],['intMirror','Obrócona Siła (siła: % obrażeń wracających; dodatkowa: % przewagi na jeden atak; koszt: punkty KI)'],['intShield','Zdrowie i obrona za przewagę inteligencji'],['intBonus','Silniejsze bonusy (punkty %)'],['intFirst','Pierwszy Ruch (siła: % za 1% przewagi; dodatkowa: limit % przewagi)'],['intSteal','Przechwycenie (siła: szansa %)'],['intGenius','Statystyki za przewagę inteligencji'],['intStance','Dumna Postawa (siła: % inteligencji; dodatkowa: tury wroga; koszt: punkty KI)'],['intDuel','Sam na sam: słabsze bonusy wroga (punkty %)'],['intInsight','Olśnienie (dodatkowa: o ile % rośnie inteligencja)'],['intRead','Czytanie Ruchów (siła: % chybienia)'],['intTraining','Trening inteligencji'],['intLast','Ostatnia Myśl (siła: % odbitych obrażeń)'],['intParalyze','Paraliż (siła: % osłabienia; koszt: punkty KI)']];
// Baza sortuje klucze JSON; formularz pokazuje je w kolejności z nazw (włącznik na górze).
const rebirthOrder=v=>Array.isArray(v)?v.map(rebirthOrder):v&&typeof v==='object'?Object.fromEntries(Object.keys(rebirthNames).filter(k=>Object.hasOwn(v,k)).map(k=>[k,rebirthOrder(v[k])])):v;
const highTowerNames={requiredLevel:'Wymagany poziom',entries:'Wejścia dziennie (bez bonusów z Rozwoju Duchowego i chipów)',floors:'Liczba pięter (1–10)',waves:'Fale na 1. piętrze (ostatnia to dowódca)',wavesPerFloor:'O tyle fal więcej na każdym kolejnym piętrze',autoChests:'Skrzynie za tryb automatyczny',manualChests:'Skrzynie za tryb ręczny',contents:'Zawartość skrzyni (jedna pozycja z puli przy otwarciu)',weight:'Waga losowania',qualityId:'Jakość'};
const jsonRuleHints={rebirth:'Odrodzenie, ściana poziomu i Boska presja. Przy wyłączonym systemie gra działa bez nich. Kara EXP nakłada się na połowę EXP z mobów (dział „Doświadczenie”), a jej próg przesuwa się razem ze ścianą.',knowledge:'Baza wiedzy w grze. Gracz widzi zamiast szans tylko słowa z progami poniżej. Ukryte przedmioty, potwory i źródła w ogóle do niego nie trafiają. Po zmianach kliknij „Zapisz parametry”, potem „Opublikuj”.',zeni_packs:'Pakiety Zeni za pieniądze (Stripe). Przykładowe ceny zmień przed włączeniem sprzedaży. Płatności pojawią się w grze dopiero, gdy sprzedaż jest włączona, serwer ma klucze Stripe i szkic jest opublikowany. Po zmianach kliknij „Zapisz parametry”, potem „Opublikuj”.',card_rules:'Karty DBOIdle. Dopóki system jest wyłączony, gracze nie widzą menu, karty nie wypadają i nie da się nimi handlować. Włączenie wymaga co najmniej jednej karty w każdej losowanej rzadkości. Po zmianach kliknij „Zapisz parametry”, potem „Opublikuj”.',high_tower:'Wyzwanie Wysokiej Wieży, oba tryby. Otwarcie skrzyni losuje jedną pozycję z puli według wag; z pustą pulą skrzyni nie da się otworzyć i się nie zużywa. Po zmianach kliknij „Zapisz parametry”, potem „Opublikuj”.',chest_rules:'Szkatułki i klucze wypadają ze wszystkich potworów i bossów, bez wymaganego poziomu. Gracz nie widzi szans, a zwiększa je tylko Precyzyjny Smoczy Radar (×2). Otwarcie zużywa szkatułkę z kluczem i losuje jedną pozycję z puli. Skrzynie bossów (niżej) nie mają klucza, wypadają tylko ze zwycięstwa nad zaznaczonymi bossami (w ramach dziennego limitu), a z pustą pulą nie da się ich otworzyć. Po zmianach kliknij „Zapisz parametry”, potem „Opublikuj”.',form_pool:'Jedna pula dla wszystkich form finalnych. Walutę (cząsteczkę) wybierasz przy formie w „Technikach walki”. Po zmianach kliknij „Zapisz parametry”, potem „Opublikuj”.',fishing:'Łowienie: przynęty, szanse, ryby z bonusami i zawartość małży. Po zmianach kliknij „Zapisz parametry”, potem „Opublikuj”. Rybaka i łowiska ustawiasz w edytorze mapy.',mark_rules:'Po zmianach kliknij „Zapisz parametry” na dole, a potem „Opublikuj”. NPC wskazujesz w edytorze mapy, w polu „Mistrz Znaków”.',keepers:'Po zmianach kliknij „Zapisz parametry” na dole, a potem „Opublikuj”. NPC wskazujesz w edytorze mapy, w polu „Bulma (magazyn)”.',headhunters:'Po zmianach kliknij „Zapisz parametry” na dole, a potem „Opublikuj”. NPC wskazujesz w edytorze mapy, w polu „Łowca głów”.',blacksmiths:'Po zmianach kliknij „Zapisz parametry” na dole, a potem „Opublikuj”. NPC wskazujesz w edytorze mapy, w polu „Kowal”.',shops:'Po zmianach kliknij „Zapisz parametry” na dole, a potem „Opublikuj”. NPC wskazujesz w edytorze mapy, w polu „Handlarz”.',travel:'Od kolejności map zależą czasy lotu. Sąsiednia lokacja trwa tyle, ile „Czas do sąsiedniej”, każda dalsza dodaje „Za każdą dalszą”. Szybkość ruchu skraca czas. Mapy spoza listy trafiają na koniec jako Expowiska; „wylaczona” usuwa mapę z podróży.',market_rules:'Prowizja jest zapamiętywana w ofercie przy wystawieniu.',guild_rules:'Obniżenie limitu nie usuwa kupionych poziomów.',competitive_rules:'Rozpoczęte turnieje zachowują wcześniejszą rewizję.',daily_activities:'Nowe reguły dotyczą kolejnego nieprzypiętego dnia.',usable_items:'Zawartość skrzyń jest gwarantowana, bez losowania. Usuń skrzynię, aby wyłączyć otwieranie.',upgrade_rules:'Indywidualna receptura (zakładka Ulepszanie) ma pierwszeństwo przed tymi wartościami.',power_tower:'Technika bossa: „fala_uderzeniowa” albo „dzialo_ki” (przy Dziale poziom ustala liczbę pocisków). Każdy próg nagrody to osobne piętro. Po zmianach kliknij „Zapisz parametry”, a potem „Opublikuj”.'};
let jsonRuleValue=null;
const bossChoices=()=>[...definitions.filter(d=>d.kind==='enemy'&&d.data.mode==='boss').map(d=>[d.id,d.data.name+' ['+d.id+']']),
 ...['world_bosses','group_bosses'].flatMap(rule=>(definitions.find(d=>d.kind==='combat_rules'&&d.id===rule)?.data.bosses??[]).map(b=>[b.id,b.name+(rule==='world_bosses'?' (World Boss)':' (boss grupowy)')+' ['+b.id+']']))];
// Listy wyboru Bazy wiedzy: klucze źródeł są te same, które nadaje serwer (knowledge-index.mjs).
function knowledgeChoices(){
 const of=kind=>definitions.filter(d=>d.kind===kind),rule=id=>definitions.find(d=>d.kind==='combat_rules'&&d.id===id)?.data;
 const items=[...of('item').map(d=>[d.id,(d.data.name??d.id)+' ['+d.id+']']),...(rule('particles')?.particles??[]).map(p=>['particle:'+p.id,p.name+' (cząsteczka)'])];
 const itemName=new Map(items);
 const enemies=[...of('enemy').filter(d=>['mob','boss'].includes(d.data.mode)).map(d=>['enemy:'+d.id,d.data.name+' ['+d.id+']']),
  ...[['world_bosses','worldboss:',' (World Boss)'],['group_bosses','groupboss:',' (boss grupowy)']].flatMap(([id,prefix,note])=>(rule(id)?.bosses??[]).map(b=>[prefix+b.id,b.name+note]))];
 const containers=Object.keys(rule('usable_items')?.containers??{});
 const chests=[...rule('chest_rules')?.chests??[],...rule('chest_rules')?.bossChests??[]].map(c=>c.chestId);
 const sources=[...Object.entries(commonLayers).map(([id,name])=>['common:'+id,'Łup wspólny: '+name]),...enemies,
  ['fishing','Łowienie'],['shop:fishing','Sklep: Łowiectwo'],['forge','Kowal: wymiana pyłu'],['daily','Aktywności dzienne'],
  ...(rule('shops')?.traders??[]).map(t=>['shop:'+t.id,'Sklep: '+t.name]),
  ...Object.entries(of('recipe').find(d=>d.id==='smith-crafting')?.data??{}).map(([id,r])=>['recipe:'+id,'Kowalstwo: '+r.name]),
  ...of('quest').map(d=>['quest:'+d.id,'Zadanie: '+(d.data.name??d.id)]),
  ...(rule('headhunters')?.quests??[]).map(q=>['hunter:'+q.id,'Łowca głów: '+q.button]),
  ...chests.map(id=>['chest:'+id,'Otwarcie: '+(itemName.get(id)??id)]),
  ...[...containers,'malz'].map(id=>['container:'+id,'Otwarcie: '+(itemName.get(id)??id)])];
 // Efekty tylko dla przedmiotów, które są w treści; domyślna nazwa to nazwa przedmiotu.
 const itemTitle=new Map(of('item').map(d=>[d.id,d.data.name??d.id]));
 const entries=knowledgeEntries({},(rule('fishing')?.fish??[]).map(f=>f.friedId)).flatMap(e=>{
  if(!e.item)return [e];
  const id=[e.item,e.item+'-14',e.item+'-30'].find(x=>itemTitle.has(x));
  return id?[{...e,name:effectName(itemTitle.get(id))}]:[];
 });
 return {items,enemies,sources,entries,depts:bonusDepartments};
}
// Treść sprzed Bazy wiedzy nie ma tej definicji: formularz startuje z domyślnych, a zapis ją tworzy.
const newKnowledge=()=>({kind:'combat_rules',id:knowledgeRuleId,data:defaultKnowledgeRules()});
const coreDefinition=()=>el('coreRuleSelect').value.startsWith('race:')?definitions.find(d=>d.kind==='race'&&d.id===el('coreRuleSelect').value.slice(5)):el('coreRuleSelect').value==='starter'?definitions.find(d=>d.kind==='starter_rules'&&d.id==='default'):definitions.find(d=>d.kind==='combat_rules'&&d.id===el('coreRuleSelect').value)??(el('coreRuleSelect').value===knowledgeRuleId&&revision?newKnowledge():undefined);
const coreBounds={trainingsPerLevel:[0,1000],mobHits:[1,1000],mobStatPct:[0,10000],bossStatPct:[0,10000],mobMinDamagePct:[0,100],bossMinDamagePct:[0,100],maxDurationMs:[100,86400000,1],regenMs:[100,86400000,1],beanCheckMs:[100,86400000,1],normalBaseMs:[100,86400000,1],bossBaseMs:[100,86400000,1],minEnemyMs:[100,86400000,1],minHeroMs:[100,86400000,1],bleedTicks:[1,1000,1],bleedIntervalMs:[100,600000,1],stunDurationMs:[0,600000,1],redRestorePct:[.000001,100],blueRestorePct:[.000001,100],greenDurationMs:[1000,86400000,1],regenLevelStep:[1,1000000,1],hpPerLevel:[.000001,1e12],hpBonusThreshold:[0,1e12,1],hpBonus:[0,1e12],highDifference:[1,1000000,1],lowDifference:[-1000000,-1,1],doubleMultiplier:[1,1000000],guardRounds:[0,100,1],guardPerRankPct:[0,10],stunRounds:[0,100,1],stunPerRankPct:[0,100],bleedRounds:[0,100,1],bleedPerRankPct:[0,100],bleedDamagePct:[0,100],kiStrikeBasePct:[100,1000],kiStrikePerRankPct:[0,100],materialDiscount:[0,100,1],flatGrowth:[1,100],percentTarget:[0,100],percentTargetLevel:[1,100,1],basePixelsPerSecond:[1,10000],levelsPerPoint:[1,10000,1],initialChancePct:[0,100],chanceLossPerLevelPct:[0,100],minimumChancePct:[0,100],basePoints:[0,100],progressRankPoints:[0,100],bodyBase:[0,1000],soulBase:[0,1000],levelFactor:[0,1000],hourMultiplier:[1,1000],level:[1,2147483647,1],baseHp:[1,1e12],baseKi:[0,1e12],hpPerEndurance:[0,1e12],kiPerKi:[0,1e12],speedDodgePct100:[0,100],speedDodgePct200:[0,100],speedDodgePct300:[0,100],speedDodgePct400:[0,100],speedDodgePct500:[0,100],techniqueArmorPct:[0,100],minimumDamagePct:[0,100],armorDivisor:[.000001,1e6],intelligenceReductionFactor:[0,1],maxIntelligenceReduction:[0,1],cooldownRounds:[0,100000,1],maxRounds:[1,10000,1]};
function loadCoreRules(){
 coreRulesDirty=false;
 const select=el('coreRuleSelect'),previous=select.value;
 for(const option of [...select.options])if(option.value.startsWith('race:'))option.remove();
 for(const race of definitions.filter(d=>d.kind==='race'))select.add(new Option('Dostępność rasy: '+(race.data.name??race.id),'race:'+race.id));
 if([...select.options].some(o=>o.value===previous))select.value=previous;
 const d=coreDefinition(),host=el('coreRuleFields');host.replaceChildren();
 if(jsonRules.includes(d?.id)){
  const hint=document.createElement('p');hint.textContent=jsonRuleHints[d.id];host.append(hint);
  const form=document.createElement('div');host.append(form);hint.style.gridColumn=form.style.gridColumn='1/-1';
  const options={items:definitions.filter(x=>x.kind==='item').map(x=>[x.id,x.data.name??x.id]),maps,categories:travelCategories,templates:d.id==='power_tower'?{techniques:{fromFloor:1,everySeconds:30,attacks:[{id:'fala_uderzeniowa',level:1,powerPct:200}]},attacks:{id:'fala_uderzeniowa',level:1,powerPct:200},drops:{fromFloor:1,toFloor:100,mob:[],boss:[]},mob:{itemId:'',quantity:1,chancePct:1},boss:{itemId:'',quantity:1,chancePct:1},rewards:{floor:10,gold:0,zeni:0,items:[]},items:{itemId:'',quantity:1}}:d.id==='form_pool'?{prices:{toLevel:40,cost:40},bonuses:{id:'',name:'',step:1,maxLevel:30}}:d.id==='high_tower'?{contents:{itemId:'',quantity:1,weight:1}}:{},onChange:()=>{coreRulesDirty=true;review=null;el('auditPanel').hidden=true;controls();}};
  jsonRuleValue=d.id==='knowledge'?knowledgeForm(form,structuredClone(d.data),{...knowledgeChoices(),onChange:options.onChange}):d.id==='zeni_packs'?zeniPackForm(form,structuredClone(d.data),{onChange:options.onChange,loadPayments:()=>request('/api/v1/gm/payments')}):d.id==='card_rules'?cardForm(form,structuredClone(d.data),{onChange:options.onChange,upload:async file=>(await uploadPng(file,token)).path,abilities:{patterns:abilityPatterns,badSentence}}):d.id==='chest_rules'?chestForm(form,structuredClone(d.data),{items:definitions.filter(x=>x.kind==='item'),bosses:bossChoices(),onChange:options.onChange}):d.id==='mark_rules'?markForm(form,structuredClone(d.data),{onChange:options.onChange}):d.id==='keepers'?storageForm(form,structuredClone(d.data),{items:definitions.filter(x=>x.kind==='item'),onChange:options.onChange}):d.id==='headhunters'?hunterForm(form,structuredClone(d.data),{items:definitions.filter(x=>x.kind==='item'),artUrl:itemArtUrl,onChange:options.onChange}):d.id==='blacksmiths'?forgeForm(form,structuredClone(d.data),{items:definitions.filter(x=>x.kind==='item'),artUrl:itemArtUrl,onChange:options.onChange}):d.id==='shops'?shopForm(form,structuredClone(d.data),{items:definitions.filter(x=>x.kind==='item'),artUrl:itemArtUrl,onChange:options.onChange}):(d.id==='travel'?travelOrderForm:jsonForm)(form,d.id==='rebirth'?rebirthOrder(d.data):structuredClone(d.data),d.id==='fishing'?{...options,items:options.items,names:fishingNames}:d.id==='form_pool'?{...options,names:formPoolNames}:d.id==='rebirth'?{...options,names:rebirthNames,fixed:rebirthFixed,choices:{effect:rebirthEffects(),...rebirthRuleChoices}}:d.id==='high_tower'?{...options,names:highTowerNames}:options);
  return;
 }
 if(d?.kind==='race'){
  const node=document.createElement('label');node.textContent='Zezwól na tworzenie nowych postaci (nie zmienia istniejących postaci)';
  const input=document.createElement('input');input.type='checkbox';input.dataset.key='creationEnabled';input.checked=d.data.creationEnabled===true;input.onchange=()=>{coreRulesDirty=true;review=null;el('auditPanel').hidden=true;controls();};node.append(input);host.append(node);return;
 }
 for(const [key,label] of Object.entries(coreFields[el('coreRuleSelect').value]??{})){
  const node=document.createElement('label');node.textContent=label;
  const input=document.createElement('input');input.type='number';const [min,max,step='any']=key.startsWith('requirements.')?[1,1000000,1]:key.startsWith('qualityBase.')?[0,1000000,'any']:key.startsWith('qualityMultipliers.')?[1,100,'any']:key.startsWith('stats.')?[0,Number.MAX_SAFE_INTEGER,1]:d?.id==='experience'?(key==='exponentialGrowth'?[1,Number.MAX_SAFE_INTEGER,'any']:key==='mobPenaltyMultiplier'?[0.0001,10,'any']:[1,key==='maxLevel'?1000000:Number.MAX_SAFE_INTEGER,1]):(coreBounds[key]??[0,1e6]);input.min=String(min);input.max=String(max);input.step=String(step);input.dataset.key=key;input.value=(key.startsWith('requirements.')?(d?.data.requirements??defaultSpiritRequirements)[Number(key.split('.')[1])]:key.startsWith('qualityBase.')?d?.data.qualityBase?.[Number(key.split('.')[1])]:key.startsWith('qualityMultipliers.')?d?.data.qualityMultipliers?.[Number(key.split('.')[1])]:key.startsWith('stats.')?d?.data.stats?.[key.slice(6)]:d?.data[key]??{mobPenaltyLevel:200,mobPenaltyMultiplier:1,speedDodgePct100:50,speedDodgePct200:75,speedDodgePct300:80,speedDodgePct400:85,speedDodgePct500:90}[key])??(d?.id==='passive_skills'&&['upgrade','quality','materialDiscount','addBonus'].includes(key)?1:key==='goldPct'?50:'');
  input.oninput=()=>{coreRulesDirty=true;review=null;el('auditPanel').hidden=true;controls();};
  node.append(input);host.append(node);
 }
 if(d?.id==='experience')experiencePreview(host);
}
// Wymagany EXP dla wybranych poziomów, liczony z wartości wpisanych w formularzu (przed zapisem).
function experiencePreview(host){
 const node=document.createElement('label'),levels=document.createElement('input'),out=document.createElement('output');
 node.textContent='Pokaż wymagany EXP dla poziomów (po przecinku)';levels.dataset.preview='1';levels.value='1, 50, 199, 200, 201, 500, 1000, 10000, 100000, 999999';
 node.style.gridColumn=out.style.gridColumn='1/-1';out.style.whiteSpace='pre-line';
 const paint=()=>{
  try{
   const rules=validateExperienceRules(Object.fromEntries([...host.querySelectorAll('input[data-key]')].map(i=>[i.dataset.key,i.valueAsNumber])));
   out.textContent=levels.value.split(/[\s,;]+/).map(Number).filter(l=>Number.isSafeInteger(l)&&l>0).map(l=>'Poziom '+displayNumber(l)+': '+(l>=rules.maxLevel?'maksymalny':displayNumber(requiredExperience(rules,l))+' EXP')).join('\n');
  }catch{out.textContent='Przy tych wartościach nie da się policzyć krzywej (np. EXP miałby ponad 999 cyfr).';}
 };
 host.oninput=paint;node.append(levels);host.append(node,out);paint();
}
function coreRulesControls(){
 const locked=busy||!editable()||!coreDefinition();
 el('coreRuleSelect').disabled=busy||coreRulesDirty||signRulesDirty;
 for(const input of el('coreRuleFields').querySelectorAll('input:not([data-preview]),textarea,select,button:not([data-preview])'))input.disabled=locked;
 el('coreRuleSave').disabled=locked||!coreRulesDirty;el('coreRuleDiscard').disabled=busy||!coreRulesDirty;
}
el('coreRuleSelect').onchange=()=>{loadCoreRules();controls();};
el('coreRuleDiscard').onclick=()=>{loadCoreRules();controls();};
el('coreRuleSave').onclick=()=>void run(async()=>{
 const d=coreDefinition();if(!d||!editable())return;
 const data=jsonRules.includes(d.id)?structuredClone(jsonRuleValue()):structuredClone(d.data);
 for(const input of jsonRules.includes(d.id)?[]:el('coreRuleFields').querySelectorAll('input:not([data-preview])')){
  if(d.kind==='race'&&input.dataset.key==='creationEnabled'){data.creationEnabled=input.checked;continue;}
  if(!input.checkValidity()||!Number.isFinite(input.valueAsNumber))throw Error('Nieprawidłowa wartość parametru.');
  const key=input.dataset.key;
  if(key.startsWith('requirements.')){data.requirements??=[...defaultSpiritRequirements];data.requirements[Number(key.split('.')[1])]=input.valueAsNumber;}else if(key.startsWith('qualityBase.'))data.qualityBase[Number(key.split('.')[1])]=input.valueAsNumber;else if(key.startsWith('qualityMultipliers.'))data.qualityMultipliers[Number(key.split('.')[1])]=input.valueAsNumber;else if(key.startsWith('stats.'))data.stats[key.slice(6)]=input.valueAsNumber;else data[key]=input.valueAsNumber;
 }
 const result=await request(root+'/edit',{revisionId:revision.id,kind:d.kind,id:d.id,expectedData:d.data,data});
 d.data=result.definition.data;if(!definitions.some(x=>x.kind===d.kind&&x.id===d.id))definitions.push(d);loadCoreRules();status('Zapisano parametry postaci w szkicu.');
});
loadCoreRules();

let signWorking=null;
const signDefinition=()=>definitions.find(d=>d.kind==='combat_rules'&&d.id==='sign_bonuses');
function loadSignRules(){
 const d=signDefinition(),select=el('signRuleSelect'),selected=select.value;
 signWorking=d?structuredClone(d.data):null;signRulesDirty=false;
 select.replaceChildren(...Object.keys(signWorking??{}).sort().map(id=>new Option((definitions.find(d=>d.kind==='item'&&d.id===id)?.data.name??id)+' · '+id,id)));
 if(Object.hasOwn(signWorking??{},selected))select.value=selected;
 renderSignRules();
}
function markSignRules(){signRulesDirty=true;review=null;el('auditPanel').hidden=true;controls();}
function renderSignRules(){
 const host=el('signRuleRows');host.replaceChildren();
 for(const row of signWorking?.[el('signRuleSelect').value]??[]){
  const group=document.createElement('div');group.className='fields';
  for(const [key,label] of [['key','ID bonusu'],['base','Wartość bazowa'],['mode','Skalowanie'],['threshold','Minimalne ulepszenie (+)']]){
   const wrapper=document.createElement('label');wrapper.textContent=label;
   const input=document.createElement(key==='mode'?'select':'input');
   if(key==='mode')input.replaceChildren(new Option('Liczbowe','flat'),new Option('Procentowe','percent'));
   else if(key==='key'){input.type='text';input.readOnly=true;}
   else{input.type='number';input.min='0';input.max=key==='threshold'?'100':'1000000000000';input.step=key==='threshold'?'1':'any';}
   input.value=row[key];input.onchange=()=>{if(!input.checkValidity()||input.value===''){input.value=row[key];return;}row[key]=key==='mode'?input.value:input.valueAsNumber;markSignRules();};
   wrapper.append(input);group.append(wrapper);
  }
  host.append(group);
 }
 signRulesControls();
}
function signRulesControls(){
 const locked=busy||!editable()||!signWorking;
 el('signRuleSelect').disabled=locked;
 for(const input of el('signRuleRows').querySelectorAll('input,select'))input.disabled=locked;
 el('signRuleSave').disabled=locked||!signRulesDirty;el('signRuleDiscard').disabled=busy||!signRulesDirty;
}
el('signRuleSelect').onchange=renderSignRules;
el('signRuleDiscard').onclick=()=>{loadSignRules();controls();};
el('signRuleSave').onclick=()=>void run(async()=>{
 const d=signDefinition();if(!d||!editable()||!signWorking)return;
 const result=await request(root+'/edit',{revisionId:revision.id,kind:d.kind,id:d.id,expectedData:d.data,data:signWorking});
 d.data=result.definition.data;loadSignRules();status('Zapisano bonusy znaków w szkicu.');
});
loadSignRules();

controls();

shell=createShell({el,shown:id=>creator.shown(id),definitions:()=>definitions,maps:()=>maps,itemArtUrl});
