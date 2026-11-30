import {validateMapMarkers} from '/world-map-markers.mjs';
import {uploadPng} from '/asset-upload.mjs';
import {analyzeMapGraph,linkReturnPortal} from '/world-map-graph.mjs';
import {terrainPalette,newTerrainMap} from './world-editor-terrain.mjs';
import {createMapCanvas} from '/world-editor-canvas.mjs';
const el=id=>document.getElementById(id),root='/api/v1/gm/world-editor';
el('tile').replaceChildren(...terrainPalette.map(t=>new Option(t.name+(t.blocked?' • kolizja':''),String(t.id))));
const builtInAssets=globalThis.DBIEditorTerrain.props,assets=[...builtInAssets];
 function renderAssets(){const groups=new Map();for(const [index,a] of assets.entries()){const group=a.group||'Inne';if(!groups.has(group)){const opt=document.createElement('optgroup');opt.label=group;groups.set(group,opt);}groups.get(group).append(new Option(a.name,String(index)));}el('asset').replaceChildren(new Option('Bez grafiki',''),...groups.values());}
 function includeAsset(a){if(assets.some(v=>v.art===a.path))return;const scale=Math.min(1,3200/Math.max(a.width,a.height));assets.push({key:a.path,name:a.name,group:'Własne grafiki',art:a.path,width:Math.max(1,Math.round(a.width*scale)),height:Math.max(1,Math.round(a.height*scale))});}
 renderAssets();
 let canApproveGeometry=false;
 let token=null,project=null,revisionId=null,publicationId=null,publishedRevision=null,activeRevision=null,selected=null,dirty=false,fieldDirty=false,busy=false;
let encounterCatalog=[],questCatalog=[],geometryReview=null;
const undoStack=[],redoStack=[];
function checkpoint(){undoStack.push({project:structuredClone(project),selected});if(undoStack.length>30)undoStack.shift();redoStack.length=0;}
function clearHistory(){undoStack.length=0;redoStack.length=0;}
function travel(from,to){if(busy||fieldDirty||!from.length)return;to.push({project:structuredClone(project),selected});const state=from.pop();project=state.project;selected=state.selected;dirty=true;listMaps();renderMap();controls();}
const visual=createMapCanvas(el('mapCanvas'),el('canvasInfo'),{getTool:()=>({mode:el('tool').value,effect:el('objectEffect').value,brushMode:el('brushMode').value,brushRadius:Number(el('brushRadius').value),width:Number(el('objectWidth').value),height:Number(el('objectHeight').value),rotation:Number(el('objectRotation').value),layer:Number(el('objectLayer').value),asset:el('asset').value===''?null:assets[Number(el('asset').value)],tile:Number(el('tile').value),kind:el('kind').value,encounterIds:selectedEncounterIds(),label:el('markerLabel').value,to:el('targetMap').value,portalId:crypto.randomUUID()}),canRemove:(map,marker)=>{
 if(marker.kind==='portals'){
  const p=map.portals[marker.index],id=p.portalId||('xy:'+p.x+':'+p.y);
  if(project.maps.some(m=>m.portals?.some(t=>t.to===map.id&&t.targetPortalId===id))){status('Portal jest powiązany z innym portalem. Najpierw usuń powiązanie.');return false;}
 }
 return confirm('Usunąć element: '+marker.label+'?');
},onChange:map=>{
 if(busy||fieldDirty||map.id!==selected)return;
 checkpoint();project.maps[project.maps.findIndex(m=>m.id===selected)]=map;dirty=true;renderMap();controls();
}});
async function request(path,payload){
 const res=await fetch(path,{method:payload===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(payload===undefined?{}:{'Content-Type':'application/json'})},...(payload===undefined?{}:{body:JSON.stringify(payload)}),cache:'no-store'});
 const data=await res.json();if(!res.ok){const e=Error(data.error??'request_failed');e.status=res.status;throw e;}return data;
}
function status(message){
 const validationMessages={invalid_map_npcs:'Sprawdź listę NPC i ich pozycje w granicach mapy.',invalid_map_scenery:'Sprawdź listę dekoracji, ich pozycje i wymiary.'};
 el('status').textContent=validationMessages[message]??message;
}
function controls(){
 linkControls();
 portalControls();
 el('geometryReview').disabled=busy||!publicationId;
 el('geometryApprove').disabled=!canApproveGeometry||busy||!publicationId||geometryReview?.publicationId!==publicationId||!geometryReview?.maps?.some(m=>m.ok);
 visual.setDisabled(busy||fieldDirty||!project);
 el('workspace').hidden=!project;el('logout').hidden=!token;
 for(const input of el('login').elements)input.disabled=busy||!!token;
 for(const id of ['search','maps','history','definition','logout','tool','kind','markerLabel','targetMap','tile','asset','newId','newName','newWidth','newHeight','newMap','objectWidth','objectHeight','objectRotation','objectLayer','brushMode','brushRadius','zoom','animation','objectEffect','encounterPicker','bindEncounter','mapArtFile','mapArtUpload'])el(id).disabled=busy;
 const kind=el('kind').value,map=project?.maps.find(m=>m.id===selected);
 el('encounterPicker').disabled=busy||fieldDirty||!['mobs','boss'].includes(kind);
 el('bindEncounter').disabled=busy||fieldDirty||!map?.[kind]||!['mobs','boss'].includes(kind)||!selectedEncounterIds().length;
 el('undo').disabled=busy||fieldDirty||!undoStack.length;
 el('redo').disabled=busy||fieldDirty||!redoStack.length;
 el('apply').disabled=busy||!selected||!fieldDirty;el('revert').disabled=busy||!fieldDirty;
 el('save').disabled=busy||!dirty||fieldDirty;
 el('reload').disabled=busy;
 el('restore').disabled=busy||!el('history').value||dirty||fieldDirty;
 el('publish').disabled=busy||dirty||fieldDirty||!revisionId||revisionId===publishedRevision;
 el('draftReview').disabled=busy||dirty||fieldDirty||!revisionId;
 el('revision').textContent='Szkic: '+(revisionId??'początkowy')+' • Kandydat: '+(publishedRevision??'brak')+' • Aktywny świat: '+(activeRevision??'początkowy')+(dirty||fieldDirty?' • Niezapisane zmiany':'');
}
function renderMap(){
 const map=project?.maps.find(m=>m.id===selected);
 el('mapTitle').textContent=map?map.name+' ['+map.id+']':'Wybierz mapę';
 el('definition').value=map?JSON.stringify(map,null,2):'';fieldDirty=false;visual.setMap(map??null);
 const oldTarget=el('targetMap').value;el('targetMap').replaceChildren(new Option('Wybierz mapę',''),...(project?.maps??[]).filter(m=>m.id!==selected).map(m=>new Option(m.name,m.id)));el('targetMap').value=oldTarget;renderEncounterPicker();renderPortalEditor();renderWorldGraph();
}
function listMaps(){
 const q=el('search').value.trim().toLowerCase();
 const visible=project.maps.filter(m=>(m.name+' '+m.id).toLowerCase().includes(q)||m.id===selected);
 el('maps').replaceChildren(...visible.map(m=>new Option(m.name+' ['+m.id+']',m.id)));
 el('maps').value=selected??'';el('count').textContent=project.maps.length+' map';
}
async function load(){
 const [draft,published,history,content,custom]=await Promise.all([request(root),request(root+'/published'),request(root+'/history'),request('/api/v1/gm/content-studio'),request('/api/v1/gm/assets')]);
 assets.splice(0,assets.length,...builtInAssets);for(const a of custom.assets)includeAsset(a);renderAssets();
 questCatalog=content.definitions.filter(d=>d.kind==='quest');
 encounterCatalog=content.definitions.filter(d=>d.kind==='enemy'&&['mob','boss'].includes(d.data.mode));
 project=draft.snapshot;revisionId=draft.revisionId;publicationId=published.publicationId;publishedRevision=published.revisionId;activeRevision=published.activeRevisionId;resetGeometryReview();
 selected=project.maps.some(m=>m.id===selected)?selected:project.maps[0]?.id??null;
 dirty=false;clearHistory();listMaps();renderMap();
 el('history').replaceChildren(...history.revisions.map(r=>new Option(new Date(r.created_at).toLocaleString('pl-PL')+' • '+r.id.slice(0,8),r.id)));
}
async function run(fn){if(busy)return;busy=true;controls();status('');try{await fn();}catch(e){status(e.status===409?'Konflikt wersji. Zachowano lokalne zmiany; skopiuj je przed ponownym wczytaniem.':e.message);}finally{busy=false;controls();}}
el('mapArtUpload').onclick=()=>void run(async()=>{const a=await uploadPng(el('mapArtFile').files[0],token);includeAsset(a);renderAssets();el('asset').value=String(assets.findIndex(v=>v.art===a.path));el('mapArtFile').value='';status('Grafika gotowa do umieszczenia na mapie.');});
el('login').addEventListener('submit',e=>{e.preventDefault();void run(async()=>{try{const password=el('password').value;el('password').value='';token=(await request('/api/v1/auth/login',{login:el('user').value,password})).token;const account=await request('/api/v1/auth/me');canApproveGeometry=account.roles?.includes('admin')===true;await load();status('Zalogowano.');}catch(e){if(token)try{await request('/api/v1/auth/logout',{});}catch{}token=null;project=null;canApproveGeometry=false;throw e;}});});
el('logout').addEventListener('click',()=>{if((dirty||fieldDirty)&&!confirm('Odrzucić niezapisane zmiany?'))return;void run(async()=>{try{await request('/api/v1/auth/logout',{});}finally{clearHistory();visual.setMap(null);token=null;project=null;canApproveGeometry=false;encounterCatalog=[];questCatalog=[];resetGeometryReview();revisionId=null;publicationId=null;publishedRevision=null;activeRevision=null;selected=null;dirty=false;fieldDirty=false;el('definition').value='';el('maps').replaceChildren();el('history').replaceChildren();}});});
el('newMap').addEventListener('click',()=>{
 if(busy||!project||fieldDirty)return;
 try{const id=el('newId').value.trim();if(project.maps.some(m=>m.id===id))throw Error('ID już istnieje');const m=newTerrainMap({id,name:el('newName').value.trim(),sizeX:Number(el('newWidth').value),sizeY:Number(el('newHeight').value),tile:Number(el('tile').value)});checkpoint();project.maps.push(m);selected=id;dirty=true;listMaps();renderMap();status('Utworzono mapę w szkicu.');}catch(e){status(e.message);}controls();
});
el('search').addEventListener('input',listMaps);
el('maps').addEventListener('change',()=>{if(fieldDirty&&!confirm('Odrzucić niezastosowaną edycję pola?')){el('maps').value=selected;return;}selected=el('maps').value;renderMap();controls();});
el('history').addEventListener('change',controls);
el('definition').addEventListener('input',()=>{fieldDirty=true;controls();});
el('revert').addEventListener('click',()=>{renderMap();controls();});
el('apply').addEventListener('click',()=>{try{const map=JSON.parse(el('definition').value);if(map?.id!==selected||typeof map.name!=='string'||!map.name.trim())throw Error('Nie zmieniaj identyfikatora mapy; nazwa jest wymagana.');validateMapMarkers(map);if(map.geometry)map.geometry.complete=false;checkpoint();project.maps[project.maps.findIndex(m=>m.id===selected)]=map;dirty=true;renderMap();listMaps();status('Zastosowano lokalnie. Zapisz szkic.');}catch(e){status(e.message);}controls();});
el('zoom').addEventListener('input',()=>visual.setZoom(Number(el('zoom').value)));
el('animation').addEventListener('change',()=>visual.setAnimation(el('animation').checked));
el('undo').addEventListener('click',()=>travel(undoStack,redoStack));
el('redo').addEventListener('click',()=>travel(redoStack,undoStack));
el('save').addEventListener('click',()=>void run(async()=>{const r=await request(root+'/save',{expectedRevisionId:revisionId,snapshot:project});revisionId=r.revisionId;project=r.snapshot;dirty=false;clearHistory();renderMap();listMaps();status('Zapisano szkic.');const history=await request(root+'/history');el('history').replaceChildren(...history.revisions.map(r=>new Option(new Date(r.created_at).toLocaleString('pl-PL')+' • '+r.id.slice(0,8),r.id)));}));
el('reload').addEventListener('click',()=>{if((dirty||fieldDirty)&&!confirm('Odrzucić niezapisane zmiany?'))return;void run(load);});
el('restore').addEventListener('click',()=>{if(!confirm('Przywrócić wybraną wersję jako nowy szkic?'))return;void run(async()=>{const r=await request(root+'/restore',{revisionId:el('history').value,expectedRevisionId:revisionId});project=r.snapshot;revisionId=r.revisionId;dirty=false;selected=project.maps.some(m=>m.id===selected)?selected:project.maps[0]?.id??null;listMaps();renderMap();await load();status('Przywrócono szkic.');});});
function renderStoryReview(host,report){
 if(!report)return;
 const title=document.createElement('p');title.textContent='Analiza fabuły: '+report.completedQuests+'/'+report.questCount+' potencjalnie ukończalnych misji, '+report.reachableMaps.length+' dostępnych map, '+report.warningCount+' ostrzeżeń.';host.append(title);
 const note=document.createElement('p');note.textContent='Symulacja logiczna, nie pełny test gry. Zakłada możliwość zdobycia poziomów, przedmiotów i zwycięstw; nie sprawdza drogi powrotnej ani kolizji.';host.append(note);
 for(const w of report.warnings){const p=document.createElement('p');p.textContent=w.id+(w.step===null?'':' · etap '+(w.step+1))+' · '+w.code+(w.target?' · '+w.target:'');host.append(p);}
 if(report.status==='inconclusive'||report.truncated){const p=document.createElement('p');p.textContent='Raport niepełny – wymagana dodatkowa kontrola.';host.append(p);}
}
function renderConnectivity(host,report){
 if(!report)return;
 const p=document.createElement('p');p.textContent='Przechodniość (siatka '+report.step+' px): '+report.mapResults.filter(m=>m.status==='sampled').length+'/'+report.mapResults.length+' map, '+report.targetsChecked+' punktów, '+report.warningCount+' ostrzeżeń.';host.append(p);
 const note=document.createElement('p');note.textContent='Brak znalezionej trasy nie dowodzi blokady. Wąskie przejścia wymagają ręcznej kontroli; trasy portalowe pomijają bramki poziomu, misji i teleporty fabularne. Punkty misji są informacyjne.';host.append(note);
 const labels={entry_path_not_found:'Nie znaleziono połączenia od miejsca wejścia',portal_path_not_found_from_entry:'Nie znaleziono drogi do portalu od co najmniej jednego wejścia',portal_interaction_not_found:'Nie znaleziono dostępnego punktu portalu',connectivity_budget_exhausted:'Przekroczono limit analizy',no_sampled_portal_route_from_starter:'Nie znaleziono trasy portalowej od startu'};
 for(const w of report.warnings){const line=document.createElement('p');line.textContent=(labels[w.code]??w.code)+' · '+w.mapId+(w.target?' · '+w.target:'');host.append(line);}
 if(report.truncated){const p=document.createElement('p');p.textContent='Raport ograniczony przez limit analizy lub liczby ostrzeżeń.';host.append(p);}
}
el('draftReview').onclick=()=>void run(async()=>{
 const report=await request(root+'/draft-review',{revisionId});
 el('draftReport').replaceChildren();
 const summary=document.createElement('p');
 summary.textContent='Geometria: '+report.maps.filter(m=>m.ok).length+' / '+report.maps.length+'; powiązania: '+report.issues.length+'; '+(report.publicationBlocked?'publikacja zablokowana przez pozycje, start postaci lub aktywne misje.':'brak blokujących konfliktów świata.');
 el('draftReport').append(summary);
 for(const m of report.maps.filter(m=>!m.ok))for(const issue of m.issues){const p=document.createElement('p');p.textContent=m.mapId+' · '+issue;el('draftReport').append(p);}
 for(const issue of report.issues){const p=document.createElement('p');p.textContent=issue.code+' · '+issue.mapId+(issue.target?' · '+issue.target:'')+(issue.affected?' · postaci: '+issue.affected:'');el('draftReport').append(p);}
 renderConnectivity(el('draftReport'),report.connectivity);renderStoryReview(el('draftReport'),report.story);
 status('Sprawdzono zapisany szkic. Wyniki nie zatwierdzają geometrii.');
});
el('publish').addEventListener('click',()=>{if(!confirm('Zapisać kandydata do publikacji? Aktywny świat zmieni się dopiero po zatwierdzeniu geometrii przez administratora.'))return;void run(async()=>{const r=await request(root+'/publish',{revisionId,expectedPublicationId:publicationId});publicationId=r.publicationId;publishedRevision=r.revisionId;resetGeometryReview();status('Zapisano kandydata. Aktywny świat pozostaje bez zmian.');});});

function selectedEncounterIds(){return Array.from(el('encounterPicker').selectedOptions,o=>o.value);}
function renderEncounterPicker(){
 const kind=el('kind').value,map=project?.maps.find(m=>m.id===selected);
 const mode=kind==='mobs'?'mob':kind==='boss'?'boss':null;
 const rows=mode&&map?encounterCatalog.filter(d=>d.data.mode===mode&&d.data.mapId===map.id).sort((a,b)=>(a.data.variant??0)-(b.data.variant??0)):[];
 const bound=map?.[kind]?.encounterIds;
 const picker=el('encounterPicker');
 picker.replaceChildren(...rows.map(d=>{const o=new Option(d.data.name+' • poziom '+d.data.level,d.id);o.selected=bound?bound.includes(d.id):true;return o;}));
 el('encounterInfo').textContent=!mode?'Wybierz Expowisko lub Boss.':!rows.length?'Brak opublikowanych przeciwników tej mapy. Utwórz ich w Content Studio.':bound?'Przypisano: '+bound.join(', '):'Domyślne warianty mapy; wybierz i przypisz własny zestaw.';
}
el('kind').addEventListener('change',()=>{renderEncounterPicker();controls();});
el('encounterPicker').addEventListener('change',controls);
el('bindEncounter').addEventListener('click',()=>{
 const kind=el('kind').value,map=project?.maps.find(m=>m.id===selected),ids=selectedEncounterIds();
 if(busy||fieldDirty||!['mobs','boss'].includes(kind)||!map?.[kind]||!ids.length)return;
 if(ids.length>(kind==='boss'?1:3)){status('Za dużo przeciwników.');return;}
 checkpoint();map[kind].encounterIds=ids;if(map.geometry)map.geometry.complete=false;dirty=true;renderMap();controls();status('Przypisano przeciwników do punktu w szkicu.');
});


function resetGeometryReview(){geometryReview=null;el('geometryReport').replaceChildren();el('geometrySummary').textContent='';}
function renderGeometryReview(review,approved=null){
 const rows=review.maps??[],valid=rows.filter(m=>m.ok).length;
 el('geometrySummary').textContent=approved?'Zatwierdzono '+approved.length+' map.':'Poprawne mapy: '+valid+' / '+rows.length+'.';
 const host=el('geometryReport');host.replaceChildren();
 const messages={invalid_geometry:'Nieprawidłowa geometria',blocked_or_missing_spawn:'Brak dostępnego punktu startowego',blocked_portal:'Zablokowany portal',missing_destination_geometry:'Brak geometrii mapy docelowej',blocked_or_missing_arrival:'Zablokowane lub brakujące miejsce docelowe'};
 for(const row of rows){
  const block=document.createElement('section'),title=document.createElement('strong');
  title.textContent=(row.ok?'✓ ':'✗ ')+(project?.maps.find(m=>m.id===row.mapId)?.name??row.mapId);block.append(title);
  if(row.issues?.length){const list=document.createElement('ul');for(const issue of row.issues){const li=document.createElement('li'),[kind,...rest]=issue.split(':');li.textContent=(messages[kind]??kind)+(rest.length?' — '+rest.join(':'):'');list.append(li);}block.append(list);}
  host.append(block);
 }
}
el('geometryReview').onclick=()=>void run(async()=>{
 resetGeometryReview();geometryReview=await request(root+'/geometry-review',{publicationId});renderGeometryReview(geometryReview);renderConnectivity(el('geometryReport'),geometryReview.connectivity);renderStoryReview(el('geometryReport'),geometryReview.story);
});
el('geometryApprove').onclick=()=>{
 if(!canApproveGeometry||!geometryReview||geometryReview.publicationId!==publicationId||!confirm('Aktywować zatwierdzone mapy? Serwer ponownie sprawdzi pozycje graczy i aktywne zadania.'))return;
 void run(async()=>{const result=await request(root+'/geometry-approve',{publicationId});geometryReview=result.review;geometryReview.publicationId=result.publicationId;renderGeometryReview(geometryReview,result.approvedMapIds);activeRevision=publishedRevision;status('Aktywowano zatwierdzoną wersję map.');});
};


function portalKey(p){return p.portalId||('xy:'+p.x+':'+p.y);}
function currentPortal(){return project?.maps.find(m=>m.id===selected)?.portals?.find(p=>portalKey(p)===el('portalEdit').value);}
function renderPortalEditor(){
 const map=project?.maps.find(m=>m.id===selected),picker=el('portalEdit'),old=picker.value;
 picker.replaceChildren(new Option('Wybierz portal',''),...(map?.portals??[]).map(p=>new Option((p.label??p.to)+' — '+p.x+', '+p.y,portalKey(p))));
 if([...picker.options].some(o=>o.value===old))picker.value=old;
 renderPortalFields();
}
function renderPortalFields(){
 const p=currentPortal(),dest=project?.maps.find(m=>m.id===p?.to);
 el('portalLevel').value=p?.requiredLevel??'';
 el('portalQuest').replaceChildren(new Option('Bez wymagań',''),...questCatalog.map(q=>new Option(q.data.name??q.id,q.id)));
 if(p?.requiredQuestId&&!questCatalog.some(q=>q.id===p.requiredQuestId))el('portalQuest').append(new Option(p.requiredQuestId+' (brak w katalogu)',p.requiredQuestId));
 el('portalQuest').value=p?.requiredQuestId??'';
 el('portalStep').value=p?.requiredQuestStep??'';
 el('portalArrivalMode').value=p?.arrivalMode==='portal'?'portal':p?.arrivalMode==='spawn'?'spawn':p?.destinationArrival?'point':'legacy';
 el('portalTarget').replaceChildren(new Option('Wybierz portal',''),...(dest?.portals??[]).map(t=>new Option((t.label??t.to)+' — '+t.x+', '+t.y,portalKey(t))));
 el('portalTarget').value=p?.targetPortalId??'';
 el('portalX').value=p?.destinationArrival?.x??'';
 el('portalY').value=p?.destinationArrival?.y??'';
}
function portalControls(){
 drawPortalPreview();
 const locked=busy||fieldDirty||!currentPortal(),mode=el('portalArrivalMode').value;
 el('portalEdit').disabled=busy||fieldDirty||!project;
 for(const id of ['portalLevel','portalQuest','portalArrivalMode','portalApply'])el(id).disabled=locked;
 el('portalStep').disabled=locked||!el('portalQuest').value;
 el('portalTarget').disabled=locked||mode!=='portal';
 for(const id of ['portalX','portalY'])el(id).disabled=locked||mode!=='point';
}
el('portalEdit').onchange=()=>{renderPortalFields();controls();};
el('portalArrivalMode').onchange=controls;
el('portalX').oninput=drawPortalPreview;el('portalY').oninput=drawPortalPreview;
el('portalQuest').onchange=()=>{if(!el('portalQuest').value)el('portalStep').value='';controls();};
el('portalApply').onclick=()=>{
 try{
  const p=currentPortal(),map=project?.maps.find(m=>m.id===selected),dest=project?.maps.find(m=>m.id===p?.to);
  if(busy||fieldDirty||!p||!dest)return;
  const patch=structuredClone(p),level=el('portalLevel').value,quest=el('portalQuest').value,step=el('portalStep').value,mode=el('portalArrivalMode').value;
  delete patch.requiredLevel;delete patch.requiredQuestId;delete patch.requiredQuestStep;
  if(level!==''){const n=Number(level);if(!Number.isSafeInteger(n)||n<1||n>2147483647)throw Error('Nieprawidłowy poziom.');patch.requiredLevel=n;}
  if(quest){patch.requiredQuestId=quest;if(step!==''){const n=Number(step),q=questCatalog.find(q=>q.id===quest);if(!Number.isInteger(n)||n<0||n>500||(q&&n>q.data.steps.length))throw Error('Nieprawidłowy etap questa.');patch.requiredQuestStep=n;}}
  if(mode!=='legacy'){delete patch.arrivalMode;delete patch.targetPortalId;delete patch.destinationArrival;
   if(mode==='portal'){const key=el('portalTarget').value;if(!dest.portals?.some(t=>portalKey(t)===key))throw Error('Wybierz portal docelowy.');patch.arrivalMode='portal';patch.targetPortalId=key;}
   else if(mode==='spawn')patch.arrivalMode='spawn';
   else {const x=el('portalX').valueAsNumber,y=el('portalY').valueAsNumber;if(![x,y].every(Number.isFinite)||x<0||y<0||x>=dest.sizeX*32||y>=dest.sizeY*32)throw Error('Punkt docelowy poza mapą.');patch.destinationArrival={x,y};}
  }else{delete patch.arrivalMode;delete patch.targetPortalId;delete patch.destinationArrival;}
  checkpoint();map.portals[map.portals.indexOf(p)]=patch;if(map.geometry)map.geometry.complete=false;dirty=true;renderMap();controls();status('Zastosowano konfigurację portalu w szkicu.');
 }catch(e){status(e.message);}
};


const portalImages=new Map();
function portalPreviewImage(art){
 if(typeof art!=='string'||!art.startsWith('assets/'))return null;
 const relative=art.slice(7);
 if(!/\.(png|webp|jpe?g)$/i.test(relative)||!relative.split('/').every(p=>/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(p)))return null;
 if(!portalImages.has(relative)){
  const img=new Image();img.onload=()=>drawPortalPreview();img.src='/world-editor-art/'+relative;portalImages.set(relative,img);
 }
 const img=portalImages.get(relative);return img.complete&&img.naturalWidth?img:null;
}
function drawPortalPreview(){
 const p=currentPortal(),dest=project?.maps.find(m=>m.id===p?.to);
 const visible=!!dest&&el('portalArrivalMode').value==='point';
 el('portalDestinationPreview').hidden=!visible;
 if(!visible)return;
 const canvas=el('portalPreviewCanvas'),ctx=canvas.getContext('2d'),w=dest.sizeX*32,h=dest.sizeY*32;
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||w>3200||h>3200)return;
 const scale=Math.min(1,640/w,380/h);
 canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
 ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
 ctx.fillStyle='#293b35';ctx.fillRect(0,0,w,h);
 const art=portalPreviewImage(dest.art);if(art&&!dest.terrain)ctx.drawImage(art,0,0,w,h);
 if(dest.terrain?.tiles?.length===dest.sizeX*dest.sizeY&&!globalThis.DBIEditorTerrain.draw(ctx,dest)){
  for(let y=0;y<dest.sizeY;y++)for(let x=0;x<dest.sizeX;x++){
   ctx.fillStyle=terrainPalette[dest.terrain.tiles[y*dest.sizeX+x]]?.color??'#555';ctx.fillRect(x*32,y*32,32,32);
  }
 }
 ctx.fillStyle='#ef525966';
 for(const r of dest.geometry?.blocked??[])ctx.fillRect(r[0],r[1],r[2]-r[0],r[3]-r[1]);
 for(const circle of dest.geometry?.circles??[]){if(![circle.x,circle.y,circle.r].every(Number.isFinite)||circle.r<=0)continue;ctx.beginPath();ctx.arc(circle.x,circle.y,circle.r,0,Math.PI*2);ctx.fill();}
 for(const poly of dest.geometry?.polygons??[]){if(!Array.isArray(poly)||!poly.length)continue;ctx.beginPath();poly.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();}
 for(const marker of [dest.spawn,...(dest.portals??[])]){if(!marker||![marker.x,marker.y].every(Number.isFinite))continue;ctx.fillStyle='#86e38b';ctx.beginPath();ctx.arc(marker.x,marker.y,5/scale,0,Math.PI*2);ctx.fill();}
 const x=el('portalX').valueAsNumber,y=el('portalY').valueAsNumber;
 if([x,y].every(Number.isFinite)&&x>=0&&y>=0&&x<w&&y<h){
  ctx.strokeStyle='#f8db70';ctx.lineWidth=2/scale;ctx.beginPath();ctx.arc(x,y,8/scale,0,Math.PI*2);ctx.moveTo(x-12/scale,y);ctx.lineTo(x+12/scale,y);ctx.moveTo(x,y-12/scale);ctx.lineTo(x,y+12/scale);ctx.stroke();
  el('portalPreviewInfo').textContent=dest.name+' • X: '+x+' • Y: '+y+' • Czerwone obszary: kolizje; ostateczny audyt po publikacji.';
 }else el('portalPreviewInfo').textContent=dest.name+' • Wybierz punkt przybycia.';
}
el('portalPreviewCanvas').addEventListener('pointerup',e=>{
 if(busy||fieldDirty||el('portalArrivalMode').value!=='point')return;
 const p=currentPortal(),dest=project?.maps.find(m=>m.id===p?.to);if(!dest)return;
 const rect=el('portalPreviewCanvas').getBoundingClientRect();if(!rect.width||!rect.height)return;
 const w=dest.sizeX*32,h=dest.sizeY*32;
 const x=Math.max(0,Math.min(w-.1,Math.round((e.clientX-rect.left)/rect.width*w*10)/10));
 const y=Math.max(0,Math.min(h-.1,Math.round((e.clientY-rect.top)/rect.height*h*10)/10));
 el('portalX').value=String(x);el('portalY').value=String(y);drawPortalPreview();
});


function renderWorldGraph(){
 renderLinkSources();
 const maps=project?.maps??[],picker=el('graphStart'),previous=picker.value;
 picker.replaceChildren(...maps.map(m=>new Option(m.name,m.id)));
 picker.value=maps.some(m=>m.id===previous)?previous:maps.some(m=>m.id==='laguna')?'laguna':maps[0]?.id??'';
 const svg=el('graphCanvas'),warnings=el('graphWarnings');svg.replaceChildren();warnings.replaceChildren();
 if(!maps.length){el('graphSummary').textContent='Brak map.';return;}
 const graph=analyzeMapGraph(maps,picker.value),names=new Map(maps.map(m=>[m.id,m.name]));
 const ns='http://www.w3.org/2000/svg',make=(tag,attrs={},label)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;return n;};
 const positions=new Map(),cols=4,w=880;let row=0;
 for(const group of graph.components){group.forEach((id,i)=>positions.set(id,{x:110+(i%cols)*220,y:55+(row+Math.floor(i/cols))*110}));row+=Math.ceil(group.length/cols);}
 svg.setAttribute('width',w);svg.setAttribute('height',Math.max(120,row*110));svg.setAttribute('viewBox','0 0 '+w+' '+Math.max(120,row*110));
 const defs=make('defs'),arrow=make('marker',{id:'worldGraphArrow',markerWidth:8,markerHeight:8,refX:7,refY:4,orient:'auto-start-reverse'});arrow.append(make('path',{d:'M0 0 L8 4 L0 8 Z',fill:'#94a3b8'}));defs.append(arrow);svg.append(defs);
 for(const l of graph.links){const a=positions.get(l.from),b=positions.get(l.to);if(!a||!b)continue;const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(!len)continue;
 const line=make('line',{x1:a.x+dx/len*28,y1:a.y+dy/len*28,x2:b.x-dx/len*28,y2:b.y-dy/len*28,stroke:l.gated?'#d6a84c':'#94a3b8','stroke-width':2,'stroke-dasharray':l.gated?'6 4':'none','marker-end':'url(#worldGraphArrow)'});line.append(make('title',{},l.from+' → '+l.to));svg.append(line);}
 for(const [id,p] of positions){const node=make('g');node.append(make('rect',{x:p.x-86,y:p.y-22,width:172,height:44,rx:7,fill:graph.isolated.includes(id)?'#713b3b':id===picker.value?'#345e45':'#293b50',stroke:'#94a3b8'}));node.append(make('text',{x:p.x,y:p.y+4,'text-anchor':'middle','font-size':11,fill:'#fff'},(names.get(id)??id).slice(0,25)));node.append(make('title',{},names.get(id)??id));svg.append(node);}
 el('graphSummary').textContent=maps.length+' map • '+graph.links.length+' portali • '+graph.components.length+' grup połączeń. Linie przerywane: wymagania. Analiza pomija kolizje i dostęp fabularny.';
 for(const [label,values] of [['Odizolowane',graph.isolated],['Nieosiągalne ze startu',graph.unreachable],['Bez drogi powrotnej',graph.noReturn],['Brakujący cel',graph.missing.map(l=>l.from+' → '+l.to)]]){const p=document.createElement('p');p.textContent=label+': '+(values.length?values.map(id=>names.get(id)??id).join(', '):'brak');warnings.append(p);}
}
el('graphRefresh').onclick=renderWorldGraph;el('graphStart').onchange=renderWorldGraph;


function selectOptions(id,options){
 const select=el(id),old=select.value;select.replaceChildren(...options.map(([value,label])=>new Option(label,value)));
 if(options.some(([value])=>value===old))select.value=old;
}
function linkSource(){return project?.maps.find(m=>m.id===el('linkSource').value);}
function linkOutbound(){return linkSource()?.portals?.find(p=>portalKey(p)===el('linkOutbound').value);}
function renderLinkSources(){
 selectOptions('linkSource',(project?.maps??[]).map(m=>[m.id,m.name]));renderLinkOutbound();
}
function renderLinkOutbound(){
 selectOptions('linkOutbound',(linkSource()?.portals??[]).map(p=>[portalKey(p),(p.label??p.to)+' — '+p.x+', '+p.y]));renderLinkReturns();
}
function renderLinkReturns(){
 const dest=project?.maps.find(m=>m.id===linkOutbound()?.to);
 selectOptions('linkReturn',[['','Utwórz nowy portal'],...(dest?.portals??[]).filter(p=>p.to===linkSource()?.id).map(p=>[portalKey(p),p.x+', '+p.y])]);
 el('linkInfo').textContent=dest?'Mapa docelowa: '+dest.name+' • '+dest.sizeX*32+' × '+dest.sizeY*32+' px.':'Brak mapy docelowej.';
 linkControls();
}
function linkControls(){
 const locked=busy||fieldDirty||!project;
 for(const id of ['linkSource','linkOutbound','linkReturn'])el(id).disabled=locked;
 for(const id of ['linkX','linkY'])el(id).disabled=locked||!!el('linkReturn').value;
 el('linkApply').disabled=locked||!linkOutbound();
}
el('linkSource').onchange=renderLinkOutbound;el('linkOutbound').onchange=renderLinkReturns;el('linkReturn').onchange=linkControls;
el('linkApply').onclick=()=>{
 if(busy||fieldDirty||!project)return;
 try{
  const maps=linkReturnPortal(project.maps,{sourceId:el('linkSource').value,portalId:el('linkOutbound').value,targetPortalId:el('linkReturn').value,x:el('linkX').valueAsNumber,y:el('linkY').valueAsNumber,newId:crypto.randomUUID()});
  if(!confirm('Powiązać oba portale? Dotychczasowe miejsca przybycia zostaną zastąpione.'))return;
  checkpoint();project.maps=maps;dirty=true;renderMap();controls();status('Połączono portale w szkicu.');
 }catch(e){status(e.message);}
};

controls();
