// Kreator map i questów: układ i obsługa jak w kreatorze z main, zapis przez serwerowy szkic świata.
import {confirmClick} from '/confirm-click.mjs';
import {isReservedConquestId} from '/world-map-ids.mjs';
import {validateMapMarkers} from '/world-map-markers.mjs';
import {uploadPng} from '/asset-upload.mjs';
import {analyzeMapGraph,linkReturnPortal} from '/world-map-graph.mjs';
import {terrainPalette,newTerrainMap,commitTerrain} from './world-editor-terrain.mjs';
import {createMapStage,elementOf,removeElement,edgeEdit,edgeSets,editorArtUrl,renderMapPreview,kindNames} from '/world-editor-canvas.mjs';
import {createContentTabs} from '/world-editor-content.mjs';
import {saveSections} from '/creator-save.mjs';
import {npcAssets} from '/world-editor-npcs.mjs';
import {extraProps,extraNpcs,realmProps,realmNpcs} from '/world-editor-extra.mjs';
import {startWalk} from '/world-walk.mjs';
import {installItemPicker,pictureList,picture,artUrl,portraitUrl,npcPicture,questPicture} from '/creator-gallery.mjs';

const el=id=>document.getElementById(id),root='/api/v1/gm/world-editor';
const all=selector=>[...document.querySelectorAll(selector)];
const renderer=globalThis.DBIEditorTerrain;
const make=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children.filter(c=>c!==null&&c!==undefined&&c!==false));return node;};
const button=(text,onclick,props={})=>make('button',{type:'button',textContent:text,onclick,...props});
const para=(text,className='gme-help')=>make('p',{textContent:text,className});
const fill=(select,rows,value=select.value)=>{select.replaceChildren(...rows.map(([v,label])=>new Option(label,v)));if(rows.some(([v])=>String(v)===String(value)))select.value=value;};

let token=null,project=null,revisionId=null,publicationId=null,publishedRevision=null,activeRevision=null,selected=null,dirty=false,fieldDirty=false,busy=false,base=null;
let canApproveGeometry=false,geometryReview=null,tab='maps',stopWalk=null,assigning=false,customAssets=[],liveMaps=new Set();
const undoStack=[],redoStack=[];
const ui={tool:'select',tile:0,brushSize:1,brushShape:'organic',height:1,grid:false,zoom:'fit',animation:false,layers:{scenery:true,above:true,markers:true,blocks:false},asset:null,assetKind:'scenery',edge:{style:'forest',mode:'line',size:2,block:true,above:false},portalTo:'',roundBlock:false,invisible:true};

const embedded=window.parent!==window&&new URLSearchParams(location.search).get('embedded')==='1';
async function request(path,payload){
 // Osadzony w Panelu Twórcy korzysta z jego sesji.
 if(embedded)try{return await window.parent.dboCreatorRequest(path,payload);}catch(e){if(/conflict/.test(e.message))e.status=409;throw e;}
 const res=await fetch(path,{method:payload===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(payload===undefined?{}:{'Content-Type':'application/json'})},...(payload===undefined?{}:{body:JSON.stringify(payload)}),cache:'no-store'});
 const data=await res.json();if(!res.ok){const e=Error(data.error??'request_failed');e.status=res.status;throw e;}return data;
}
const messages={invalid_map_npcs:'Sprawdź listę NPC i ich pozycje w granicach mapy.',invalid_map_scenery:'Sprawdź listę dekoracji, ich pozycje i wymiary.',invalid_map_portals:'Sprawdź portale: cel i pozycje w granicach mapy.',missing_portal_destination:'Portal prowadzi do mapy, której nie ma.',invalid_world_snapshot:'Serwer odrzucił mapy: sprawdź wymiary i pozycje elementów.'};
function status(message){el('status').textContent=messages[message]??message;}
async function run(fn){
 if(busy)return;busy=true;controls();status('');
 try{await fn();}catch(e){status(e.status===409?'Konflikt wersji. Zachowano lokalne zmiany; skopiuj je przed ponownym wczytaniem.':messages[e.message]??e.message);}
 finally{busy=false;controls();}
}

const maps=()=>project?.maps??[];
const currentMap=()=>maps().find(m=>m.id===selected)??null;
const mapName=id=>maps().find(m=>m.id===id)?.name??id;

// --- Zmiany szkicu świata i cofanie ---
function checkpoint(){undoStack.push({project:structuredClone(project),selected});if(undoStack.length>30)undoStack.shift();redoStack.length=0;}
function travel(from,to){
 if(busy||fieldDirty||!from.length)return;
 to.push({project:structuredClone(project),selected});
 const state=from.pop();project=state.project;selected=state.selected;dirty=true;renderAll();
}
function replaceMaps(next){checkpoint();project.maps=next;dirty=true;renderAll();}
// Działa też w trakcie run(): quest utworzony na serwerze można od razu przypisać do NPC.
function changeMap(mapId,fn){
 if(fieldDirty)return false;
 const index=maps().findIndex(m=>m.id===mapId);if(index<0)return false;
 const next=structuredClone(project.maps[index]);
 let result;
 try{result=fn(next)??next;}catch(e){status(e.message);return false;}
 checkpoint();project.maps[index]=result;dirty=true;renderAll();return true;
}
const change=fn=>!busy&&changeMap(selected,fn);

// --- Plansza ---
const stage=createMapStage(el('mapCanvas'),{
 getState:()=>({...ui,
  placed:kind=>{
   // Pojedyncze elementy po postawieniu wracają do wyboru; dekoracje stawia się seriami.
   if(ui.tool!=='prop')setTool('select');
   if(kind==='mobs'||kind==='boss')status('Postawiono. Przeciwników ustawisz w zakładce „Moby i bossowie”.');
  },
  cursor:p=>{el('cursor').textContent='X '+Math.round(p.x)+' · Y '+Math.round(p.y);},
  canRemove
 }),
 onCommit:next=>{
  if(busy||fieldDirty)return;
  checkpoint();project.maps[project.maps.findIndex(m=>m.id===selected)]=next;dirty=true;renderAll();
 },
 onSelect:()=>{assigning=false;renderInspector();renderElementSelect();},
 onPick:tile=>{ui.tile=tile;setTool('tile-brush');renderPalette();},
 status
});
function canRemove(map,sel){
 const p=elementOf(map,sel);if(!p)return false;
 if(sel.kind==='portals'){
  const id=portalKey(p);
  if(maps().some(m=>m.portals?.some(t=>t.to===map.id&&t.targetPortalId===id))){status('Inny portal wskazuje ten portal. Najpierw zmień tam „Miejsce przybycia”.');return false;}
 }
 // Bez pytania: usunięcie z mapy cofa Ctrl+Z.
 status('Usunięto: '+(p.label||kindNames[sel.kind])+(p.questId?' (miał przypisaną misję)':'')+'. Ctrl+Z cofa.');
 return true;
}
const toolHints={
 select:'Kliknij element na mapie, żeby go zaznaczyć. Przeciągnij, żeby przesunąć. Prawy przycisk usuwa.',
 spawn:'Kliknij miejsce, w którym gracz ma się pojawiać.',
 npc:'Kliknij mapę, żeby postawić postać (NPC). Wygląd wybierzesz w „Bibliotece obiektów i NPC”.',
 prop:'Klikaj na mapie, żeby stawiać wybraną grafikę. Esc kończy.',
 campfire:'Kliknij, żeby postawić ognisko.',mobs:'Kliknij, gdzie mają stać zwykłe potwory. Statystyki ustawisz w „Potwory i bossowie”.',
 boss:'Kliknij, gdzie ma stać boss.',portal:'Wybierz „Portal prowadzi do”, a potem kliknij miejsce portalu.',
 dungeon:'Kliknij, żeby postawić wejście do lochu.',fishing:'Kliknij brzeg wody, z którego można łowić. Łowisk może być kilka.',city:'Kliknij, żeby postawić wejście do miasta.',
 block:'Przeciągnij po mapie, żeby zablokować przejście.',
 'tile-brush':'Wybierz podłoże z palety i maluj po mapie.','tile-erase':'Przeciągaj, żeby zmazać.','tile-fill':'Kliknij obszar do wypełnienia.',
 'tile-rect':'Przeciągnij prostokąt do wypełnienia.','tile-pick':'Kliknij kafelek, żeby pobrać jego materiał.','tile-height':'Maluj, żeby zmienić wysokość terenu.',
 'edge-draw':'Przeciągnij, żeby narysować obramowanie.','edge-erase':'Przeciągaj po obramowaniu, żeby je usunąć.'
};
function setTool(tool){
 ui.tool=tool;
 el('toolHint').textContent='👉 '+(toolHints[tool]??'Kliknij na mapie.');
 if(tool!=='prop'){ui.asset=null;assigning=false;}
 for(const b of all('[data-tool]'))b.classList.toggle('active',b.dataset.tool===tool);
 for(const b of el('library').children)b.classList.toggle('active',tool==='prop'&&ui.asset?.key===b.dataset.key);
 stage.draw();
}
function removeSelection(){
 const sel=stage.selection(),map=currentMap();
 if(!sel||!map||busy||fieldDirty||!canRemove(map,sel))return;
 stage.select(null);change(m=>removeElement(m,sel));
}

// --- Lista map i ustawienia mapy ---
// shortcut: miniatura map z kafelków odświeża się po ponownym wczytaniu kreatora, nie po każdym pociągnięciu pędzla.
const thumbs=new Map();
function mapThumb(id){
 const map=maps().find(m=>m.id===id);if(!map)return null;
 if(!map.terrain)return editorArtUrl(map.art);
 let canvas=thumbs.get(id);
 if(!canvas){canvas=document.createElement('canvas');thumbs.set(id,canvas);const draw=()=>renderMapPreview(canvas,map,{maxWidth:220,redraw:draw});draw();}
 return canvas;
}
el('maps').after(pictureList(el('maps'),{art:mapThumb,icon:'🗺️',replace:true}));
el('listToggle').onclick=()=>{
 const hidden=document.querySelector('[data-pane=maps]').classList.toggle('no-list');
 el('listToggle').setAttribute('aria-pressed',String(hidden));stage.draw();
};
function listMaps(){
 const q=el('search').value.trim().toLowerCase();
 const visible=maps().filter(m=>(m.name+' '+m.id).toLowerCase().includes(q)||m.id===selected);
 el('maps').replaceChildren(...visible.map(m=>new Option(m.name+(m.terrain?' ▦':'')+' ['+m.id+']',m.id)));
 el('maps').value=selected??'';el('count').textContent=maps().length+' map · ▦ = z kafelków';
 fill(el('portalTo'),maps().filter(m=>m.id!==selected).map(m=>[m.id,m.name]),ui.portalTo);ui.portalTo=el('portalTo').value;
 fill(el('newEntry'),[['','Bez portalu'],...maps().map(m=>[m.id,m.name])]);
}
function renderSettings(){
 const map=currentMap();
 el('mapTitle').textContent=map?map.name:'Wybierz mapę';
 el('mapId').value=map?.id??'';el('mapName').value=map?.name??'';
 el('mapWidth').value=map?.sizeX??'';el('mapHeight').value=map?.sizeY??'';
 el('modeTiles').classList.toggle('active',!!map?.terrain);el('modeImage').classList.toggle('active',!!map&&!map.terrain);
 el('imagePanel').hidden=!map||!!map.terrain;el('mapArt').value=map?.art??'';
 el('terrainTitle').textContent=map?.terrain?'Rysowanie terenu (kafelki: '+map.sizeX+' × '+map.sizeY+')':'Domalowywanie na obrazku tła (tylko wygląd; przejścia blokuj narzędziem „Kolizja”)';
 el('terrainVisual').hidden=!map?.terrain;
 if(map?.terrain){const s=renderer.settings(map);for(const input of all('[data-visual]')){if(input.type==='checkbox')input.checked=s[input.dataset.visual];else input.value=s[input.dataset.visual];}}
 renderMapQuests(map);
 el('definition').value=map?JSON.stringify(map,null,2):'';fieldDirty=false;
}
function renderMapQuests(map){
 const host=el('mapQuests');host.replaceChildren();if(!map)return;
 const rows=content.quests().filter(q=>q.data.mapId===map.id||q.data.steps?.some(s=>s.mapId===map.id));
 host.append('Questy na tej mapie: '+(rows.length?'':'brak'));
 for(const q of rows)host.append(' ',button(q.data.name,()=>openTab('quests',{questId:q.id})));
}
el('search').oninput=listMaps;
el('maps').onchange=()=>{
 if(fieldDirty&&!confirmClick('Odrzucić niezastosowaną edycję JSON?')){el('maps').value=selected;return;}
 selected=el('maps').value;fieldDirty=false;stage.select(null);renderAll();
};
el('mapName').onchange=()=>{const name=el('mapName').value.trim();if(!name){status('Nazwa mapy jest wymagana.');renderSettings();return;}change(m=>{m.name=name;});};
el('resizeMap').onclick=()=>{
 // Odczyt przed change(): renderowanie przywraca pola do wartości mapy.
 const sizeX=Number(el('mapWidth').value),sizeY=Number(el('mapHeight').value);
 change(m=>{
  if(![sizeX,sizeY].every(n=>Number.isInteger(n)&&n>=10)||sizeX>200||sizeY>100)throw Error('Wymiary: szerokość 10–200, wysokość 10–100 pól.');
  if(Object.keys(m.editorOverlay?.cells??{}).length)throw Error('Mapa ma domalowane kafelki na obrazku. Zetrzyj je przed zmianą wymiarów.');
  if(m.terrain?.terrace)throw Error('Mapy z okrągłym tarasem nie można przeskalować.');
  const width=sizeX*32,height=sizeY*32;
  const outside=[m.spawn,...(m.npc??[]),...(m.portals??[]),m.mobs,m.boss,m.dungeon,m.city,...(m.fishing??[])].filter(p=>p&&(p.x>=width||p.y>=height));
  if(outside.length)throw Error('Najpierw przesuń elementy, które wypadłyby poza mapę ('+outside.length+').');
  const before=structuredClone(m);
  if(m.scenery)m.scenery=m.scenery.filter(p=>!p.edgeTile||p.x<width&&p.y<height);
  m.sizeX=sizeX;m.sizeY=sizeY;
  if(m.terrain){
   const resize=values=>Array.from({length:sizeX*sizeY},(_,i)=>{const x=i%sizeX,y=Math.floor(i/sizeX);return x<before.sizeX&&y<before.sizeY?values[y*before.sizeX+x]:0;});
   m.terrain.tiles=resize(before.terrain.tiles);if(m.terrain.heights)m.terrain.heights=resize(before.terrain.heights);
   commitTerrain(before,m);
  }
  // Przycięcie po przeliczeniu kafelków: commitTerrain bierze ręczne kolizje ze stanu sprzed zmiany.
  if(m.geometry){m.geometry.blocked=m.geometry.blocked.filter(r=>r[0]<width&&r[1]<height).map(r=>[r[0],r[1],Math.min(r[2],width),Math.min(r[3],height)]);Object.assign(m.geometry,{width,height,complete:false});}
  // Obramowanie i jego kolizja muszą mieć te same granice, inaczej gumka zostawi niewidoczną blokadę.
  for(const p of m.scenery??[])if(p.edgeTile){p.width=Math.min(p.width,width-p.x);p.height=Math.min(p.height,height-p.y);}
 });
};
const grass=m=>({version:1,tiles:Array(m.sizeX*m.sizeY).fill(0)});
el('modeTiles').onclick=()=>{
 const map=currentMap();if(!map||map.terrain)return;
 status('Przełączono na kafelki. Obrazek tła zniknął z mapy; Ctrl+Z cofa.');
 change(m=>{
  if(![m.sizeX,m.sizeY].every(n=>Number.isInteger(n)&&n>=10))throw Error('Kafelki wymagają pełnych pól: szerokość 10–200, wysokość 10–100.');
  const before={...m,terrain:grass(m)};
  const next={...structuredClone(m),terrain:grass(m)};delete next.art;delete next.editorOverlay;
  return commitTerrain(before,next);
 });
};
// Mapa z kafelków dostaje obrazek: kafelki znikają (Ctrl+Z cofa).
function toImage(art){
 changeMap(selected,m=>{
  const next=commitTerrain(m,{...structuredClone(m),terrain:grass(m)});
  delete next.terrain;delete next.geometry.terrace;next.geometry.terrainImported=false;next.art=art;
  return next;
 });
}
el('modeImage').onclick=()=>{
 if(!currentMap()?.terrain)return;
 el('imagePanel').hidden=false;el('mapArt').value='';el('mapArt').placeholder='assets/world/…png';el('mapArt').focus();
 status('Wpisz ścieżkę grafiki tła albo wgraj PNG poniżej. Narysowane kafelki wtedy znikną (Ctrl+Z cofa).');
};
el('mapArt').onchange=()=>{const art=el('mapArt').value.trim();if(art&&!editorArtUrl(art)){status('Ścieżka musi zaczynać się od assets/ i kończyć na .png, .webp, .jpg lub .gif.');renderSettings();return;}if(currentMap()?.terrain){if(art){toImage(art);el('mapArt').blur();}return;}change(m=>{if(art)m.art=art;else delete m.art;});};
el('backgroundFile').onchange=()=>void run(async()=>{
 const file=el('backgroundFile').files[0];if(!file)return;
 const a=await uploadPng(file,token,embedded?request:undefined);el('backgroundFile').value='';
 if(currentMap()?.terrain)toImage(a.path);else changeMap(selected,m=>{m.art=a.path;});status('Wgrano i ustawiono nowe tło. Zapisz mapy.');
});

const slug=name=>name.toLowerCase().replaceAll('ł','l').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
const freeId=base=>{let id=base||'mapa';for(let n=2;maps().some(m=>m.id===id);n++)id=(base||'mapa')+'-'+n;return id;};
// shortcut: szablon to jednolity teren; proceduralne szablony lokacji z main można dodać, gdy będą potrzebne.
fill(el('newTemplate'),[['0','Równina'],['10','Jasna łąka'],['3','Pustynia'],['20','Śnieg'],['48','Namek'],['40','Obca planeta'],['4','Kamienna posadzka'],['45','Hangar']],'0');
el('newMap').onclick=()=>{
 if(busy||!project||fieldDirty)return;
 try{
  const name=el('newName').value.trim();if(!name)throw Error('Podaj nazwę mapy.');
  const id=el('newId').value.trim()||freeId(slug(name));
  if(isReservedConquestId(id))throw Error('To ID jest zarezerwowane dla podboju gildii. Wpisz inne ID mapy.');
  if(maps().some(m=>m.id===id))throw Error('To ID już istnieje.');
  const map=newTerrainMap({id,name,sizeX:Number(el('newWidth').value),sizeY:Number(el('newHeight').value),tile:Number(el('newTemplate').value)});
  map.spawn={x:128,y:128,label:'Start'};
  let next=[...structuredClone(maps()),map];
  const entry=next.find(m=>m.id===el('newEntry').value);
  if(entry){
   const out=crypto.randomUUID(),at=entry.spawn??{x:entry.sizeX*16,y:entry.sizeY*16};
   (entry.portals??=[]).push({portalId:out,x:Math.min(entry.sizeX*32-32,at.x+96),y:at.y,to:id,label:name});
   next=linkReturnPortal(next,{sourceId:entry.id,portalId:out,x:256,y:128,newId:crypto.randomUUID()});
   next.find(m=>m.id===id).portals[0].label=entry.name;
  }
  selected=id;el('newName').value='';el('newId').value='';stage.select(null);replaceMaps(next);
  status('Utworzono mapę'+(entry?' z portalem na „'+entry.name+'” (przesuń oba portale w wybrane miejsca)':'')+'. Zapisz mapy.');
 }catch(e){status(e.message==='Nieprawidłowe parametry mapy'?'ID: małe litery, cyfry i myślnik; szerokość 10–200, wysokość 10–100.':e.message);}
};
el('duplicateMap').onclick=()=>{
 const map=currentMap();if(busy||fieldDirty||!map)return;
 const copy={...structuredClone(map),id:freeId(slug(map.id)+'-kopia'),name:map.name+' (kopia)'};
 // Punkty walk są przypisane do ID mapy, misje NPC do oryginału.
 for(const kind of ['mobs','boss'])if(copy[kind])delete copy[kind].encounterIds;
 for(const p of [...copy.npc??[],...copy.scenery??[]]){delete p.questId;delete p.id;delete p.npcId;}
 if(copy.geometry)copy.geometry.complete=false;
 selected=copy.id;stage.select(null);replaceMaps([...maps(),copy]);status('Skopiowano mapę (bez przypisanych misji). Zapisz mapy.');
};
el('deleteMap').onclick=()=>{
 const map=currentMap();if(busy||fieldDirty||!map)return;
 // Serwer odrzuca każde wydanie bez mapy, która już działa w grze.
 if(liveMaps.has(map.id)){status('Ta mapa działa już w grze i nie można jej usunąć. Możesz ją przerobić albo usunąć prowadzące do niej portale.');return;}
 const incoming=maps().filter(m=>m.id!==map.id&&m.portals?.some(p=>p.to===map.id));
 if(incoming.length){status('Najpierw usuń portale prowadzące na tę mapę: '+incoming.map(m=>m.name).join(', '));return;}
 const used=[...content.quests().filter(q=>q.data.mapId===map.id||q.data.steps?.some(s=>s.mapId===map.id)),...content.enemies().filter(d=>d.data.mapId===map.id),...content.pickups().filter(d=>d.data.mapId===map.id)];
 if(used.length){status('Najpierw usuń lub przenieś to, co używa tej mapy: '+used.map(d=>d.data.name??d.data.itemId??d.id).join(', '));return;}
 if(!confirmClick('Usunąć mapę „'+map.name+'” ze szkicu? Mapy, na której stoją gracze lub trwa misja, serwer nie pozwoli opublikować jako usuniętej.'))return;
 const next=maps().filter(m=>m.id!==map.id);selected=next[0]?.id??null;stage.select(null);replaceMaps(next);
};
el('newQuestHere').onclick=()=>void run(async()=>{
 if(!currentMap())return;
 const id=await content.newQuest(selected);
 if(id)openTab('quests',{questId:id});
});
el('walkToggle').onclick=()=>{
 if(stopWalk){endWalk();return;}
 const map=currentMap();if(!map)return;
 stopWalk=startWalk(el('walkCanvas'),el('walkInfo'),map);el('walkToggle').textContent='Zakończ spacer';
};
function endWalk(){stopWalk?.();stopWalk=null;el('walkToggle').textContent='Przejdź się po mapie (test)';}

// --- Paleta terenu i obramowania ---
function swatch(id,hd){
 if(id>=80){
  const node=make('span',{className:'gme-swatch'}),slot=id-80;
  node.style.background="url('/world-editor-art/ui/map-editor/realm-floors.png') "+(slot%10*100/9)+"% "+(Math.floor(slot/10)*100/11)+"% / 1000% 1200%";
  return node;
 }
 const hdPos=hd&&renderer.hdSwatch(id),pos=hdPos||renderer.swatch(id),node=make('span',{className:'gme-swatch'});
 node.style.cssText="background-image:url('/world-editor-art/ui/map-editor/"+(hdPos?'terrain-v452.webp':'terrain-v411.png')+"');background-size:"+(hdPos?'6400% 8000%':'800% 5200%')+';background-position:'+pos.x+'% '+pos.y+'%';
 return node;
}
function renderPalette(){
 const map=currentMap(),hd=map?.terrain?renderer.settings(map).enabled:true,host=el('tilePalette'),chosen=terrainPalette[ui.tile];
 el('tileInfo').textContent='Materiał: '+chosen.name+(chosen.blocked?' (blokuje przejście na mapach z kafelków)':'');
 const open=new Set([...host.children].filter(d=>d.open).map(d=>d.dataset.group));
 host.replaceChildren(...renderer.groups.map(([a,b,title])=>{
  const tiles=terrainPalette.filter(t=>t.group===a||t.group===b).map(t=>{
   const node=button('',()=>{ui.tile=t.id;if(!['tile-brush','tile-fill','tile-rect'].includes(ui.tool))setTool('tile-brush');renderPalette();},{className:ui.tile===t.id?'active':'',title:t.name+(t.blocked?' — nieprzechodnie':'')});
   node.append(swatch(t.id,hd),t.name+(t.blocked?' ⛔':''));return node;
  });
  const details=make('details',{open:open.has(a)||chosen.group===a||chosen.group===b},make('summary',{textContent:title}),make('div',{className:'gme-tiles'},...tiles));details.dataset.group=a;
  return details;
 }));
}
fill(el('edgeStyle'),edgeSets,'forest');
el('edgeStyle').onchange=()=>{ui.edge.style=el('edgeStyle').value;setTool('edge-draw');};
el('edgeMode').onchange=()=>{ui.edge.mode=el('edgeMode').value;setTool('edge-draw');};
el('edgeSize').onchange=()=>{ui.edge.size=Number(el('edgeSize').value);stage.draw();};
el('edgeBlock').onchange=()=>{ui.edge.block=el('edgeBlock').checked;};
el('edgeAbove').onchange=()=>{ui.edge.above=el('edgeAbove').checked;};
el('edgeAll').onclick=()=>{if(currentMap())change(m=>edgeEdit(m,{x:0,y:0},{x:0,y:0},{...ui.edge,mode:'perimeter'}));};
el('brushSize').onchange=()=>{ui.brushSize=Number(el('brushSize').value);stage.draw();};
el('brushShape').onchange=()=>{ui.brushShape=el('brushShape').value;stage.draw();};
el('heightLevel').onchange=()=>{ui.height=Number(el('heightLevel').value);setTool('tile-height');};
el('grid').onchange=()=>{ui.grid=el('grid').checked;stage.draw();};
for(const input of all('[data-visual]'))input.onchange=()=>{
 const value=input.type==='checkbox'?input.checked:Number(input.value);
 change(m=>{if(m.terrain)m.terrain.visual={...renderer.settings(m),[input.dataset.visual]:value};});
};

// --- Biblioteka obiektów i NPC ---
const propAssets=[...renderer.props,...extraProps,...realmProps].map(a=>({...a,group:a.group||'Podstawowe',npc:a.group==='NPC'}));
const people=[...npcAssets,...extraNpcs,...realmNpcs].map(a=>({...a,group:a.series,npc:true}));
const library=()=>[...customAssets,...propAssets,...people];
function fillGroups(){
 const objects=[...new Set(propAssets.filter(a=>!a.npc).map(a=>a.group))],series=[...new Set(people.map(a=>a.group))];
 const select=el('libraryGroup'),old=select.value||'objects';
 const group=(label,rows)=>make('optgroup',{label},...rows.map(([v,t])=>new Option(t,v)));
 select.replaceChildren(group('Obiekty',[['objects','Wszystkie obiekty'],...objects.map(g=>['g:'+g,g])]),group('NPC',[['npc','Wszyscy NPC ('+people.length+')'],...series.map(g=>['g:'+g,g])]),group('Moje',[['custom','Własne grafiki ('+customAssets.length+')']]));
 select.value=old;
}
const searchText=text=>text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ł','l');
function renderLibrary(limit=160){
 if(!Number.isInteger(limit))limit=160;
 const group=el('libraryGroup').value,q=searchText(el('librarySearch').value.trim()).split(/\s+/).filter(Boolean);
 const rows=library().filter(a=>{
  if(q.length){
   const text=searchText(a.name+' '+(a.alias??'')+' '+(a.group??''));
   return q.every(word=>text.includes(word));
  }
  if(group==='custom')return a.custom;
  if(group==='npc')return a.npc;
  if(group==='objects')return !a.npc&&!a.custom;
  return 'g:'+a.group===group;
 });
 el('libraryTitle').textContent='Biblioteka obiektów i NPC ('+library().length+')';
 el('libraryHint').textContent=assigning?'Wybierz grafikę dla zaznaczonego elementu.':rows.length>limit?'Pokazano '+limit+' z '+rows.length+'. Więcej na dole listy.':'Kliknij grafikę, potem klikaj na mapie. Shift+klik zaznacza już postawiony element. Esc kończy.';
 el('library').replaceChildren(...rows.slice(0,limit).map(a=>{
  const b=button('',()=>choose(a),{title:a.name,className:ui.asset?.key===a.key?'active':''});b.dataset.key=a.key;
  b.append(make('img',{src:editorArtUrl(a.art)??'',alt:'',loading:'lazy'}),a.name);return b;
 }));
 if(rows.length>limit)el('library').append(button('Pokaż więcej ('+(rows.length-limit)+')',()=>renderLibrary(limit+160)));
}
function choose(a){
 if(assigning){
  assigning=false;const sel=stage.selection();
  change(m=>{
   const p=elementOf(m,sel);if(!p)return;
   p.art=a.art;delete p.source;delete p.file;
   if(sel.kind==='scenery'){p.width??=a.width;p.height??=a.height;}else{p.width=a.width;p.height=a.height;}
  });
  renderLibrary();status('Zmieniono wygląd. Zapisz mapy.');return;
 }
 ui.asset=a;ui.assetKind=a.npc?'npc':'scenery';el('assetKind').value=ui.assetKind;
 setTool('prop');
}
el('libraryGroup').onchange=()=>{el('librarySearch').value='';renderLibrary();};
el('librarySearch').oninput=renderLibrary;
el('assetKind').onchange=()=>{ui.assetKind=el('assetKind').value;};
function includeAsset(a){
 if(customAssets.some(v=>v.art===a.path))return;
 const scale=Math.min(1,128/Math.max(a.width,a.height));
 customAssets.push({key:a.path,name:a.name,group:'Własne grafiki',custom:true,npc:false,art:a.path,width:Math.max(1,Math.round(a.width*scale)),height:Math.max(1,Math.round(a.height*scale))});
}
el('mapArtUpload').onclick=()=>void run(async()=>{
 const a=await uploadPng(el('mapArtFile').files[0],token,embedded?request:undefined);includeAsset(a);fillGroups();
 el('mapArtFile').value='';el('libraryGroup').value='custom';el('librarySearch').value='';renderLibrary();
 status('Grafika dodana do „Własne grafiki”. Kliknij ją, aby postawić.');
});

// --- Właściwości zaznaczenia ---
const portalKey=p=>p.portalId||('xy:'+p.x+':'+p.y);
function renderElementSelect(){
 const map=currentMap(),rows=[['','— nic —']];
 if(map){
  for(const kind of ['spawn','mobs','boss','dungeon','city'])if(map[kind])rows.push([kind+':',kindNames[kind]]);
  for(const kind of ['npc','portals','fishing','scenery'])(map[kind]??[]).forEach((p,i)=>{if(!p.edgeTile)rows.push([kind+':'+i,kindNames[kind]+' · '+(p.label||(p.to?mapName(p.to):p.art?.split('/').pop()??i+1))]);});
 }
 const sel=stage.selection();
 fill(el('elementSelect'),rows,sel?sel.kind+':'+(sel.index??''):'');
}
el('elementSelect').onchange=()=>{
 const [kind,index]=el('elementSelect').value.split(':');
 setTool('select');stage.select(kind?{kind,index:index===''?null:Number(index)}:null);renderInspector();
};
function selectElement(sel){stage.select(sel);renderInspector();renderElementSelect();}
function renderInspector(){
 const host=el('inspector'),map=currentMap(),sel=stage.selection(),p=elementOf(map,sel);
 host.replaceChildren();
 if(!p){host.append(para('Wybierz element na mapie (narzędzie „Wybierz / przesuń”) albo z listy „Wybierz element”.'));return;}
 const edit=fn=>change(m=>{fn(elementOf(m,sel),m);if(m.geometry)m.geometry.complete=false;});
 const grid=make('div',{className:'gme-fields'});
 const field=(label,input)=>{grid.append(make('label',{className:'gme-field'},make('span',{textContent:label}),input));return input;};
 const text=(label,key)=>field(label,make('input',{value:p[key]??'',maxLength:90,onchange:e=>{const value=e.target.value.trim();edit(t=>{t[key]=value;});}}));
 const number=(label,value,apply)=>field(label,make('input',{type:'number',value:value??'',onchange:e=>{const n=e.target.valueAsNumber;if(!Number.isFinite(n)){renderInspector();return;}apply(n);}}));
 const pick=(label,rows,value,apply)=>{const select=make('select');fill(select,value&&!rows.some(r=>r[0]===value)?[...rows,[value,value+' (brak w katalogu)']]:rows,value??'');select.onchange=()=>apply(select.value);return field(label,select);};
 const position=()=>{
  // Portal bez ID jest wskazywany po pozycji: nadaj ID przed przesunięciem.
  const move=(axis,n)=>edit(t=>{if(sel.kind==='portals')t.portalId??=portalKey(t);t[axis]=n;});
  number('X',p.x,n=>move('x',n));
  number('Y',p.y,n=>move('y',n));
 };
 const clampSize=n=>Math.max(1,Math.min(3200,n));
 const size=([width,height])=>{
  number('Szerokość grafiki',p.width??width,n=>edit(t=>{t.width=clampSize(n);t.height??=height;}));
  number('Wysokość grafiki',p.height??height,n=>edit(t=>{t.height=clampSize(n);t.width??=width;}));
  number('Obrót (stopnie)',p.rotation??0,n=>edit(t=>{t.rotation=((n%360)+360)%360;t.width??=width;t.height??=height;}));
 };
 const art=()=>{
  const row=make('div',{className:'gme-row'}),url=editorArtUrl(p.art);
  if(url){const image=make('img',{src:url,alt:'Obecny wygląd'});image.style.cssText='width:72px;height:72px;object-fit:contain';row.append(image);}
  row.append(button('🖼 Zmień grafikę',()=>{assigning=true;el('libraryPanel').open=true;if(sel.kind!=='scenery'&&el('libraryGroup').value==='objects')el('libraryGroup').value='npc';renderLibrary();el('libraryPanel').scrollIntoView({block:'nearest'});}));
  if(p.art&&sel.kind!=='scenery')row.append(button('Usuń grafikę',()=>edit(t=>{delete t.art;delete t.source;})));
  return row;
 };
 // Niewidoczny punkt: w grze bez grafiki i napisu, do wskazania w kreatorze questów.
 const hiddenToggle=()=>{
  const input=make('input',{type:'checkbox',checked:p.hidden===true&&!p.art});
  input.onchange=()=>edit(t=>{if(input.checked){t.hidden=true;delete t.art;delete t.source;}else delete t.hidden;});
  return make('label',{title:'Punkt nie ma grafiki ani napisu w grze, ale można do niego przypisać quest. Dodanie grafiki robi go widocznym.'},input,' Niewidoczny punkt (bez grafiki i napisu)');
 };
 const actions=make('div',{className:'gme-row'});
 host.append(make('strong',{textContent:kindNames[sel.kind]+(p.label?' · '+p.label:'')}));
 if(sel.kind==='block'){
  ['Lewo','Góra','Prawo','Dół'].forEach((label,i)=>number(label,p[i],n=>{const next=[...p];next[i]=n;if(next[0]>=next[2]||next[1]>=next[3]){status('Nieprawidłowy prostokąt.');renderInspector();return;}edit(t=>{t[i]=n;});}));
 }else if(sel.kind==='circle'){position();number('Promień',p.r,n=>edit(t=>{t.r=Math.max(1,n);}));}
 else if(sel.kind==='spawn')position();
 else if(sel.kind==='npc'){
  host.append(art(),hiddenToggle());
  text('Nazwa (widoczna w grze)','label');position();size([34,49]);
  pick('Quest tej postaci',[['','Brak'],...content.quests().map(q=>[q.id,q.data.name])],p.questId,value=>edit(t=>{if(value)t.questId=value;else delete t.questId;}));
  pick('Handlarz',[['','Nie jest handlarzem'],...content.traders().map(t=>[t.id,t.name])],p.traderId??'',value=>edit(t=>{if(value){t.traderId=value;delete t.smithId;delete t.hunterId;delete t.keeperId;delete t.fisher;delete t.markTraderId;delete t.elderKai;}else delete t.traderId;}));
  pick('Kowal',[['','Nie jest kowalem'],...content.smiths().map(t=>[t.id,t.name])],p.smithId??'',value=>edit(t=>{if(value){t.smithId=value;delete t.traderId;delete t.hunterId;delete t.keeperId;delete t.fisher;delete t.markTraderId;delete t.elderKai;}else delete t.smithId;}));
  pick('Łowca głów',[['','Nie jest łowcą'],...content.hunters().map(t=>[t.id,t.name])],p.hunterId??'',value=>edit(t=>{if(value){t.hunterId=value;delete t.traderId;delete t.smithId;delete t.keeperId;delete t.fisher;delete t.markTraderId;delete t.elderKai;}else delete t.hunterId;}));
  pick('Bulma (magazyn)',[['','Nie jest Bulmą'],...content.keepers().map(t=>[t.id,t.name])],p.keeperId??'',value=>edit(t=>{if(value){t.keeperId=value;delete t.traderId;delete t.smithId;delete t.hunterId;delete t.fisher;delete t.markTraderId;delete t.elderKai;}else delete t.keeperId;}));
  pick('Rybak (daje wędkę)',[['','Nie jest Rybakiem'],['tak','Rybak']],p.fisher?'tak':'',value=>edit(t=>{if(value){t.fisher=true;delete t.traderId;delete t.smithId;delete t.hunterId;delete t.keeperId;delete t.markTraderId;delete t.elderKai;}else delete t.fisher;}));
  pick('Mistrz Znaków',[['','Nie jest Mistrzem Znaków'],...content.markTraders().map(t=>[t.id,t.name])],p.markTraderId??'',value=>edit(t=>{if(value){t.markTraderId=value;delete t.traderId;delete t.smithId;delete t.hunterId;delete t.keeperId;delete t.fisher;delete t.elderKai;}else delete t.markTraderId;}));
  pick('Starszy Kai',[['','Nie jest Starszym Kai'],['elder-kai','Starszy Kai (wyniesienie)']],p.elderKai??'',value=>edit(t=>{if(value){t.elderKai=value;delete t.traderId;delete t.smithId;delete t.hunterId;delete t.keeperId;delete t.fisher;delete t.markTraderId;}else delete t.elderKai;}));
  if(p.questId)actions.append(button('✎ Edytuj dialogi i quest',()=>openTab('quests',{questId:p.questId})));
  actions.append(button('+ Nowy quest dla tej postaci',()=>void run(async()=>{
   const id=await content.newQuest(selected);if(!id)return;
   changeMap(selected,m=>{elementOf(m,sel).questId=id;});
   openTab('quests',{questId:id});status('Dodano quest i przypisano do postaci. Zapisz mapy.');
  })));
 }else if(sel.kind==='scenery'&&p.edgeTile){host.append(para('Element obramowania. Usuń go gumką obramowania lub prawym przyciskiem.'));}
 else if(sel.kind==='scenery'){
  host.append(art());
  text('Nazwa (tylko dla Ciebie)','label');position();size([p.width,p.height]);
  pick('Warstwa',[['below','Pod postacią'],['above','Nad postacią']],(p.editorLayer??0)>=20?'above':'below',value=>edit(t=>{t.editorLayer=value==='above'?30:0;}));
  number('Kolejność rysowania (-100…100)',p.editorLayer??0,n=>edit(t=>{t.editorLayer=Math.max(-100,Math.min(100,Math.round(n)));}));
  pick('Animacja',[['','Brak'],['campfire','Ognisko'],['fire','Ogień'],['smoke','Dym'],['fireflies','Świetliki'],['ripple','Kręgi na wodzie'],['waterfall','Wodospad']],p.effect??'',value=>edit(t=>{if(value)t.effect=value;else delete t.effect;}));
  actions.append(button('👤 Zamień na NPC (może mieć quest)',()=>{
   if(change(m=>{
    const t=m.scenery.splice(sel.index,1)[0];
    const inside=(n,cells)=>Math.max(0,Math.min(cells*32-1,Math.round(n)));
    (m.npc??=[]).push({x:inside(t.x+t.width/2,m.sizeX),y:inside(t.y+t.height,m.sizeY),label:t.label||'NPC',art:t.art,width:t.width,height:t.height,...(t.questId?{questId:t.questId}:{}),...(t.source?{source:t.source}:{}),...(t.rotation?{rotation:t.rotation}:{})});
    if(m.geometry)m.geometry.complete=false;
   }))selectElement({kind:'npc',index:currentMap().npc.length-1});
  }));
 }else if(sel.kind==='portals')portalFields(host,actions,{map,sel,p,edit,text,position,number,pick});
 else{
  host.append(art(),hiddenToggle());
  text('Nazwa na mapie','label');position();size([36,36]);
  if(sel.kind==='mobs'||sel.kind==='boss'){
   const mode=sel.kind==='boss'?'boss':'mob';
   const rows=content.enemies().filter(d=>d.data.mode===mode&&d.data.mapId===map.id).sort((a,b)=>(a.data.variant??0)-(b.data.variant??0));
   const box=make('div',{className:'gme-row'},make('strong',{textContent:'Przeciwnicy w tym punkcie:'}));
   for(const d of rows){
    const input=make('input',{type:'checkbox',checked:p.encounterIds?p.encounterIds.includes(d.id):true});
    input.dataset.id=d.id;
    input.onchange=()=>{
     const ids=[...box.querySelectorAll('input:checked')].map(i=>i.dataset.id);
     if(!ids.length){status('Zostaw co najmniej jednego przeciwnika.');renderInspector();return;}
     edit(t=>{if(ids.length===rows.length)delete t.encounterIds;else t.encounterIds=ids;});
    };
    box.append(make('label',{},input,' '+d.data.name+' (poz. '+d.data.level+')'));
   }
   if(!rows.length)box.append('brak — utwórz ich w zakładce „Moby i bossowie”.');
   host.append(box);
   actions.append(button('✎ Edytuj przeciwników tej mapy',()=>openTab('enemies',{mapId:map.id,enemyMode:mode})));
  }
 }
 if(['npc','scenery'].includes(sel.kind)&&!p.edgeTile)actions.append(button('⧉ Duplikuj',()=>{
  if(change(m=>{
   const copy=structuredClone(m[sel.kind][sel.index]);copy.x=Math.min(m.sizeX*32-1,copy.x+32);delete copy.id;delete copy.npcId;delete copy.questId;
   m[sel.kind].push(copy);if(m.geometry)m.geometry.complete=false;
  }))selectElement({kind:sel.kind,index:currentMap()[sel.kind].length-1});
 }));
 actions.append(button('🗑 Usuń',removeSelection,{className:'danger'}));
 // Siatka pól po funkcjach: portal dodaje podgląd pod nimi.
 host.insertBefore(grid,host.querySelector('[data-after-fields]'));
 host.append(actions);
}
function portalFields(host,actions,{map,sel,p,edit,text,position,number,pick}){
 const dest=maps().find(m=>m.id===p.to);
 const mode=p.arrivalMode==='portal'?'portal':p.arrivalMode==='spawn'?'spawn':p.destinationArrival?'point':'legacy';
 text('Nazwa portalu','label');position();
 pick('Prowadzi do mapy',maps().filter(m=>m.id!==map.id).map(m=>[m.id,m.name]),p.to,value=>edit(t=>{t.to=value;delete t.targetPortalId;delete t.destinationArrival;t.arrivalMode='spawn';}));
 pick('Miejsce przybycia',[['spawn','Start mapy docelowej'],['portal','Wybrany portal'],['point','Własny punkt'],['legacy','Dotychczasowe (oryginalne)']],mode,value=>edit(t=>{
  delete t.arrivalMode;delete t.targetPortalId;delete t.destinationArrival;
  if(value==='spawn')t.arrivalMode='spawn';
  else if(value==='portal'){
   const back=dest?.portals?.find(x=>x.to===map.id);
   if(!back){status('Mapa docelowa nie ma portalu powrotnego. Użyj „Połącz w drugą stronę”.');t.arrivalMode='spawn';return;}
   t.arrivalMode='portal';t.targetPortalId=portalKey(back);
  }else if(value==='point')t.destinationArrival={x:Math.round(dest?.spawn?.x??64),y:Math.round(dest?.spawn?.y??64)};
 }));
 if(mode==='portal')pick('Portal docelowy',(dest?.portals??[]).map(t=>[portalKey(t),(t.label||'→ '+mapName(t.to))+' ('+Math.round(t.x)+', '+Math.round(t.y)+')']),p.targetPortalId,value=>edit(t=>{t.targetPortalId=value;}));
 number('Wymagany poziom (0 = brak)',p.requiredLevel??0,n=>edit(t=>{if(n>0)t.requiredLevel=Math.round(n);else delete t.requiredLevel;}));
 pick('Wymagany quest',[['','Brak'],...content.quests().map(q=>[q.id,q.data.name])],p.requiredQuestId,value=>edit(t=>{delete t.requiredQuestStep;if(value)t.requiredQuestId=value;else delete t.requiredQuestId;}));
 if(p.requiredQuestId){
  const steps=content.quests().find(q=>q.id===p.requiredQuestId)?.data.steps??[];
  pick('Od którego etapu',[['','Po ukończeniu questa'],...steps.map((s,i)=>[String(i),'Etap '+(i+1)])],p.requiredQuestStep===undefined?'':String(p.requiredQuestStep),value=>edit(t=>{if(value==='')delete t.requiredQuestStep;else t.requiredQuestStep=Number(value);}));
 }
 if(mode==='point'&&dest){
  const canvas=make('canvas',{className:'gme-preview'});canvas.setAttribute('aria-label','Wybór miejsca przybycia');
  let scale=1;
  const paint=()=>{
   scale=renderMapPreview(canvas,dest,{maxWidth:640,redraw:paint});
   const ctx=canvas.getContext('2d'),at=p.destinationArrival;ctx.strokeStyle='#f8db70';ctx.lineWidth=3/scale;ctx.beginPath();ctx.arc(at.x,at.y,12,0,Math.PI*2);ctx.stroke();
  };
  paint();
  canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),x=Math.round((e.clientX-r.left)/r.width*canvas.width/scale),y=Math.round((e.clientY-r.top)/r.height*canvas.height/scale);edit(t=>{t.destinationArrival={...t.destinationArrival,x,y};});};
  const box=make('div',{},para('Kliknij na mapie „'+dest.name+'”, gdzie gracz ma się pojawić.'),canvas);box.dataset.afterFields='1';
  host.append(box);
 }
 if(dest)actions.append(button('⇄ Połącz w drugą stronę',()=>{
  try{
   const next=structuredClone(maps()),source=next.find(m=>m.id===map.id).portals[sel.index];
   source.portalId??=portalKey(source);delete source.arrivalMode;delete source.targetPortalId;delete source.destinationArrival;
   const target=next.find(m=>m.id===source.to),free=(target.portals??=[]).find(t=>t.to===map.id&&t.arrivalMode!=='portal');
   const at=target.spawn??{x:target.sizeX*16,y:target.sizeY*16};
   replaceMaps(linkReturnPortal(next,{sourceId:map.id,portalId:source.portalId,...(free?{targetPortalId:portalKey(free)}:{x:Math.min(target.sizeX*32-32,at.x+96),y:at.y,newId:crypto.randomUUID()})}));
   status(free?'Połączono z istniejącym portalem powrotnym.':'Dodano portal powrotny obok startu mapy docelowej — przesuń go w wybrane miejsce.');
  }catch(e){status(e.message);}
 }),button('Otwórz mapę docelową',()=>{selected=dest.id;stage.select(null);renderAll();}));
}

// --- JSON ---
el('definition').oninput=()=>{if(!fieldDirty)status('Edytujesz pole Definicja JSON: kliknij „Zastosuj do szkicu” albo „Odrzuć edycję pola”, wtedy mapa i zapis znów działają.');fieldDirty=true;controls();};
el('revert').onclick=()=>{renderSettings();controls();};
el('apply').onclick=()=>{
 try{
  const map=JSON.parse(el('definition').value);
  if(map?.id!==selected||typeof map.name!=='string'||!map.name.trim())throw Error('Nie zmieniaj identyfikatora mapy; nazwa jest wymagana.');
  validateMapMarkers(map);if(map.geometry)map.geometry.complete=false;
  checkpoint();project.maps[project.maps.findIndex(m=>m.id===selected)]=map;dirty=true;stage.select(null);renderAll();status('Zastosowano lokalnie. Zapisz mapy.');
 }catch(e){status(messages[e.message]??e.message);}
 controls();
};

// --- Zakładki ---
const content=createContentTabs({
 pictures:{installItemPicker,pictureList,picture,artUrl,portraitUrl,npcPicture,questPicture},
 request,
 hosts:{quests:document.querySelector('[data-pane=quests]'),enemies:document.querySelector('[data-pane=enemies]'),pickups:document.querySelector('[data-pane=pickups]')},
 maps,
 selectedMapId:()=>selected,
 changeMap,
 drawPreview:(canvas,map,options)=>renderMapPreview(canvas,map,options),
 status,
 lastStatus:()=>el('status').textContent,
 saveHint:embedded?'Niezapisane zmiany: zapisz je przyciskiem „Zapisz wszystko” u góry (Ctrl+S).':'Niezapisane zmiany',
 onContentChanged:(revision,definitions)=>{if(embedded)window.parent.dboCreatorContentChanged?.(revision,definitions);}
});
function openTab(next,options={}){
 tab=next;
 if(embedded)window.parent.dboMapsShown?.(next);
 for(const pane of all('[data-pane]'))pane.hidden=pane.dataset.pane!==next;
 for(const b of all('[data-tab]'))b.classList.toggle('active',b.dataset.tab===next);
 if(next==='maps')renderAll();
 else if(next==='publish')renderWorldGraph();
 else content.show(next,{mapId:selected,...options});
 controls();
}
for(const b of all('[data-tab]'))b.onclick=()=>openTab(b.dataset.tab);

// --- Narzędzia i widok ---
function showBlocks(){ui.layers.blocks=true;document.querySelector('[data-layer=blocks]').checked=true;}
for(const b of all('[data-tool]'))b.onclick=()=>{
 if(b.dataset.tool==='portal'&&!el('portalTo').value){status('Potrzebna jest druga mapa, do której poprowadzi portal.');return;}
 if(b.dataset.tool==='block')showBlocks();
 setTool(b.dataset.tool);
};
el('blockShape').onchange=()=>{ui.roundBlock=el('blockShape').value==='circle';showBlocks();setTool('block');};
el('portalTo').onchange=()=>{ui.portalTo=el('portalTo').value;setTool('portal');};
el('invisiblePoint').onchange=()=>{ui.invisible=el('invisiblePoint').checked;};
for(const input of all('[data-layer]'))input.onchange=()=>{ui.layers[input.dataset.layer]=input.checked;stage.draw();};
el('animation').onchange=()=>{ui.animation=el('animation').checked;stage.draw();stage.sync();};
el('zoom').onchange=()=>{ui.zoom=el('zoom').value;stage.draw();};
const setZoom=value=>{ui.zoom=value;el('zoom').value=value;stage.draw();};
function stepZoom(by){
 const steps=[50,100,150,200,300],map=currentMap();if(!map)return;
 const current=ui.zoom==='fit'?el('mapCanvas').clientWidth/(map.sizeX*32)*100:Number(ui.zoom);
 const next=by>0?steps.find(s=>s>current+1)??300:[...steps].reverse().find(s=>s<current-1);
 setZoom(next?String(next):'fit');
}
el('mapWrap').addEventListener('wheel',e=>{
 if(!e.ctrlKey)return;e.preventDefault();stepZoom(e.deltaY<0?1:-1);
},{passive:false});
el('bigBoard').onclick=()=>{
 const big=document.querySelector('[data-pane=maps]').classList.toggle('big');
 el('bigBoard').setAttribute('aria-pressed',String(big));el('bigBoard').classList.toggle('active',big);
 stage.draw();el('mapWrap').scrollIntoView({block:'end'});
};
el('zoomIn').onclick=()=>stepZoom(1);el('zoomOut').onclick=()=>stepZoom(-1);el('zoomFit').onclick=()=>setZoom('fit');
// Przesuwanie widoku lewym przyciskiem: przełącznikiem albo ze spacją. Przechwytujemy przed planszą.
let panLocked=false,spaceHeld=false,pan=null;
const panning=()=>panLocked||spaceHeld;
const showPan=()=>el('mapWrap').classList.toggle('panning',panning());
el('panTool').onclick=()=>{panLocked=!panLocked;el('panTool').setAttribute('aria-pressed',String(panLocked));el('panTool').classList.toggle('active',panLocked);showPan();};
el('mapWrap').addEventListener('pointerdown',e=>{
 if(!panning()||e.button!==0)return;e.preventDefault();e.stopPropagation();
 const wrap=el('mapWrap');pan={x:e.clientX,y:e.clientY,left:wrap.scrollLeft,top:wrap.scrollTop};wrap.setPointerCapture(e.pointerId);
},true);
el('mapWrap').addEventListener('pointermove',e=>{
 if(!pan)return;e.stopPropagation();
 const wrap=el('mapWrap');wrap.scrollLeft=pan.left+pan.x-e.clientX;wrap.scrollTop=pan.top+pan.y-e.clientY;
},true);
for(const type of ['pointerup','pointercancel','lostpointercapture'])el('mapWrap').addEventListener(type,()=>{pan=null;},true);
document.addEventListener('keyup',e=>{if(e.key===' '){spaceHeld=false;showPan();}});
window.addEventListener('blur',()=>{spaceHeld=false;showPan();});
// W trybie przesuwania prawy przycisk nie usuwa elementów.
el('mapWrap').addEventListener('contextmenu',e=>{if(panning()){e.preventDefault();e.stopPropagation();}},true);
// Po kliknięciu myszą spacja ma przesuwać widok, a nie powtarzać przycisk.
for(const b of all('.gme-viewbar button,#toolbar button'))b.addEventListener('pointerup',()=>setTimeout(()=>b.blur()));
window.addEventListener('resize',()=>stage.draw());
document.addEventListener('keydown',e=>{
 if(!project)return;
 const key=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
 // Ctrl+S zapisuje wszystko w każdym dziale (a nie tylko mapy na zakładce Mapy).
 if(ctrl&&key==='s'){
  e.preventDefault();document.activeElement?.blur();
  if(embedded&&window.parent.dboSaveAll)void window.parent.dboSaveAll();else if(!el('save').disabled)el('save').click();
  return;
 }
 if(tab!=='maps'||stopWalk||e.target.closest?.('input,textarea,select'))return;
 if(key===' '&&!e.target.closest?.('button,summary')){e.preventDefault();spaceHeld=true;showPan();return;}
 if(ctrl&&key==='z'){e.preventDefault();if(e.shiftKey)travel(redoStack,undoStack);else travel(undoStack,redoStack);}
 else if(ctrl&&key==='y'){e.preventDefault();travel(redoStack,undoStack);}
 else if(key==='delete'){e.preventDefault();removeSelection();}
 else if(key==='escape'){setTool('select');selectElement(null);renderLibrary();}
});
window.addEventListener('beforeunload',e=>{if(dirty||fieldDirty||content.hasUnsaved())e.preventDefault();});

function renderAll(){
 if(!project)return;
 if(!currentMap())selected=maps()[0]?.id??null;
 endWalk();listMaps();renderSettings();renderPalette();stage.setMap(currentMap());renderElementSelect();renderInspector();controls();
}
function controls(){
 const loaded=!!project;
 el('workspace').hidden=!loaded;el('logout').hidden=!token||embedded;
 for(const id of ['undo','redo','save'])el(id).hidden=!loaded;
 for(const input of el('login').elements)input.disabled=busy||!!token;
 el('login').hidden=embedded||!!token;
 stage.setDisabled(busy||fieldDirty||!loaded);
 el('undo').disabled=busy||fieldDirty||!undoStack.length;el('redo').disabled=busy||fieldDirty||!redoStack.length;
 el('apply').disabled=busy||!selected||!fieldDirty;el('revert').disabled=busy||!fieldDirty;
 if(embedded){
  // W Panelu Twórcy ten przycisk zapisuje wszystko (mapy, questy, przeciwników, przedmioty), tak samo jak ten u góry.
  const pending=dirty||fieldDirty||content.hasUnsaved();
  el('save').disabled=busy||!pending;el('save').textContent=pending?'💾 Zapisz wszystko ●':'✓ Wszystko zapisane';
  el('save').title=pending?'Zapisuje wszystkie zmiany naraz (Ctrl+S).':'Brak zmian do zapisania.';
 }else{
  el('save').disabled=busy||!dirty||fieldDirty;el('save').textContent=dirty?'Zapisz mapy ●':'Zapisz mapy';
  // Wyszarzony przycisk ma mówić dlaczego.
  el('save').title=fieldDirty?'Najpierw kliknij „Zastosuj do szkicu” albo „Odrzuć edycję pola” w sekcji Definicja JSON.':!dirty?'Brak zmian do zapisania.':'';
 }
 el('restore').disabled=busy||!el('history').value||dirty||fieldDirty;
 el('publish').disabled=busy||dirty||fieldDirty||!revisionId||revisionId===publishedRevision;
 el('draftReview').disabled=busy||dirty||fieldDirty||!revisionId;
 el('geometryReview').disabled=busy||!publicationId;
 el('geometryApprove').disabled=!canApproveGeometry||busy||!publicationId||geometryReview?.publicationId!==publicationId||!geometryReview?.maps?.some(m=>m.ok);
 for(const id of ['search','maps','reload','newMap','mapArtUpload','logout'])el(id).disabled=busy;
 el('revision').textContent='Szkic map: '+(revisionId??'początkowy')+' • Kandydat: '+(publishedRevision??'brak')+' • Aktywny świat: '+(activeRevision??'początkowy')+(dirty||fieldDirty?' • Niezapisane zmiany':'');
}

// --- Serwer ---
async function loadHistory(){
 const history=await request(root+'/history');
 el('history').replaceChildren(...history.revisions.map(r=>new Option(new Date(r.created_at).toLocaleString('pl-PL')+' • '+r.id.slice(0,8),r.id)));
}
async function load(){
 const [draft,published,custom,catalog]=await Promise.all([request(root),request(root+'/published'),request('/api/v1/gm/assets'),request('/api/v1/gm/content-studio/catalog')]);
 liveMaps=new Set(catalog.maps.map(m=>m.id));
 customAssets=[];for(const a of custom.assets)includeAsset(a);
 thumbs.clear();
 project=draft.snapshot;base=structuredClone(project);revisionId=draft.revisionId;publicationId=published.publicationId;publishedRevision=published.revisionId;activeRevision=published.activeRevisionId;resetGeometryReview();
 selected=project.maps.some(m=>m.id===selected)?selected:project.maps[0]?.id??null;
 dirty=false;fieldDirty=false;undoStack.length=0;redoStack.length=0;
 await content.load();
 await loadHistory();
 fillGroups();renderLibrary();controls();openTab(tab);
}
el('login').addEventListener('submit',e=>{e.preventDefault();void run(async()=>{
 try{
  const password=el('password').value;el('password').value='';
  const code=el('totp').value.replaceAll(' ','');el('totp').value='';
  token=(await request('/api/v1/auth/login',{login:el('user').value,password,code})).token;
  const account=await request('/api/v1/auth/me');canApproveGeometry=account.roles?.includes('admin')===true;
  if(!canApproveGeometry)throw Error('panel jest tylko dla konta administratora');
  await load();status('Zalogowano.');
 }catch(e){if(token)try{await request('/api/v1/auth/logout',{});}catch{}token=null;project=null;canApproveGeometry=false;throw e;}
});});
el('logout').onclick=()=>{
 if((dirty||fieldDirty||content.hasUnsaved())&&!confirmClick('Odrzucić niezapisane zmiany?'))return;
 void run(async()=>{try{await request('/api/v1/auth/logout',{});}finally{
  endWalk();content.reset();stage.setMap(null);token=null;project=null;canApproveGeometry=false;resetGeometryReview();
  revisionId=publicationId=publishedRevision=activeRevision=selected=null;dirty=fieldDirty=false;undoStack.length=0;redoStack.length=0;
  el('definition').value='';el('maps').replaceChildren();el('history').replaceChildren();tab='maps';
 }});
};
el('undo').onclick=()=>travel(undoStack,redoStack);
el('redo').onclick=()=>travel(redoStack,undoStack);
// Zapis map do szkicu świata (z dołączeniem do nowszej wersji, gdy szkic zmienił się gdzie indziej).
async function saveMaps(){
 const sel=stage.selection();
 let r,merged=false;
 try{r=await request(root+'/save',{expectedRevisionId:revisionId,snapshot:project});}
 catch(e){
  if(e.status!==409)throw e;
  // Szkic zmienił się poza tą kartą (publikacja, przywrócenie, inna karta): dołącz moje mapy do najnowszego i zapisz jeszcze raz.
  if(!await rebase())return;
  merged=true;r=await request(root+'/save',{expectedRevisionId:revisionId,snapshot:project});
 }
 revisionId=r.revisionId;project=r.snapshot;base=structuredClone(project);dirty=false;undoStack.length=0;redoStack.length=0;
 if(tab==='maps'){renderAll();selectElement(sel);}
 status(merged?'Zapisano szkic. Był zmieniony gdzie indziej, więc Twoje mapy dołączyłem do najnowszej wersji.':'Zapisano szkic.');await loadHistory();
}
// Osadzony w Panelu Twórcy zapisuje wszystko (mapy i treść) przez jeden wspólny przycisk.
el('save').onclick=()=>{if(embedded&&window.parent.dboSaveAll)void window.parent.dboSaveAll();else void run(saveMaps);};
const waitIdle=async()=>{for(let i=0;i<400&&busy;i++)await new Promise(r=>setTimeout(r,25));};
// Mapy i treść z tej karty: najpierw zastosowanie pola JSON, potem mapy, potem quest/przeciwnicy/przedmioty na mapie.
async function saveEverything(){
 await waitIdle();
 const sections=[
  {label:'definicja JSON mapy',dirty:()=>fieldDirty,save:async()=>{el('apply').click();}},
  {label:'mapy',dirty:()=>dirty,save:async()=>{await run(saveMaps);}}
 ];
 const maps=await saveSections(sections,{failure:()=>el('status').textContent});
 const rest=await content.saveAll();
 return {ok:maps.ok&&rest.ok,saved:[...maps.saved,...rest.saved],problems:[...maps.problems,...rest.problems]};
}
const unsavedLabels=()=>[...(dirty||fieldDirty?['mapy']:[]),...content.unsaved()];
async function rebase(){
 const head=await request(root),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),find=(snap,id)=>snap.maps.find(m=>m.id===id);
 const mine=project.maps.filter(m=>!same(m,find(base,m.id)));
 const removed=base.maps.filter(b=>!find(project,b.id));
 const clash=[...mine,...removed].filter(m=>!same(find(base,m.id),find(head.snapshot,m.id)));
 if(clash.length){status('Te mapy zmieniono też w nowszym szkicu: '+clash.map(m=>mapName(m.id)).join(', ')+'. Zapis wstrzymany, żeby niczego nie nadpisać. Skopiuj swoje zmiany i użyj „Wczytaj ponownie”.');return false;}
 const next=structuredClone(head.snapshot);
 next.maps=next.maps.filter(m=>!removed.some(r=>r.id===m.id));
 for(const m of mine){const i=next.maps.findIndex(x=>x.id===m.id);if(i<0)next.maps.push(structuredClone(m));else next.maps[i]=structuredClone(m);}
 project=next;base=structuredClone(head.snapshot);revisionId=head.revisionId;return true;
}
el('reload').onclick=()=>{
 if((dirty||fieldDirty||content.hasUnsaved())&&!confirmClick('Odrzucić niezapisane zmiany?'))return;
 void run(load);
};
el('history').onchange=controls;
el('restore').onclick=()=>{
 if(!confirmClick((content.hasUnsaved()?'Niezapisane zmiany w questach, przeciwnikach i przedmiotach przepadną. ':'')+'Przywrócić wybraną wersję jako nowy szkic?'))return;
 void run(async()=>{await request(root+'/restore',{revisionId:el('history').value,expectedRevisionId:revisionId});await load();status('Przywrócono szkic.');});
};

// --- Przegląd i publikacja ---
function renderStoryReview(host,report){
 if(!report)return;
 host.append(para('Analiza fabuły: '+report.completedQuests+'/'+report.questCount+' potencjalnie ukończalnych misji, '+report.reachableMaps.length+' dostępnych map, '+report.warningCount+' ostrzeżeń.',''),
  para('Symulacja logiczna, nie pełny test gry. Zakłada możliwość zdobycia poziomów, przedmiotów i zwycięstw; nie sprawdza drogi powrotnej ani kolizji.'),
  ...report.warnings.map(w=>para(w.id+(w.step===null?'':' · etap '+(w.step+1))+' · '+w.code+(w.target?' · '+w.target:''))));
 if(report.status==='inconclusive'||report.truncated)host.append(para('Raport niepełny – wymagana dodatkowa kontrola.'));
}
function renderConnectivity(host,report){
 if(!report)return;
 const labels={entry_path_not_found:'Nie znaleziono połączenia od miejsca wejścia',portal_path_not_found_from_entry:'Nie znaleziono drogi do portalu od co najmniej jednego wejścia',portal_interaction_not_found:'Nie znaleziono dostępnego punktu portalu',connectivity_budget_exhausted:'Przekroczono limit analizy',no_sampled_portal_route_from_starter:'Nie znaleziono trasy portalowej od startu'};
 host.append(para('Przechodniość (siatka '+report.step+' px): '+report.mapResults.filter(m=>m.status==='sampled').length+'/'+report.mapResults.length+' map, '+report.targetsChecked+' punktów, '+report.warningCount+' ostrzeżeń.',''),
  para('Brak znalezionej trasy nie dowodzi blokady. Wąskie przejścia wymagają ręcznej kontroli; trasy portalowe pomijają bramki poziomu, misji i teleporty fabularne. Punkty misji są informacyjne.'),
  ...report.warnings.map(w=>para((labels[w.code]??w.code)+' · '+mapName(w.mapId)+(w.target?' · '+w.target:''))));
 if(report.truncated)host.append(para('Raport ograniczony przez limit analizy lub liczby ostrzeżeń.'));
}
el('draftReview').onclick=()=>void run(async()=>{
 const report=await request(root+'/draft-review',{revisionId}),host=el('draftReport');
 host.replaceChildren(para('Geometria: '+report.maps.filter(m=>m.ok).length+' / '+report.maps.length+'; powiązania: '+report.issues.length+'; '+(report.publicationBlocked?'publikacja zablokowana przez pozycje, start postaci lub aktywne misje.':'brak blokujących konfliktów świata.'),''));
 for(const m of report.maps.filter(m=>!m.ok))for(const issue of m.issues)host.append(para(mapName(m.mapId)+' · '+issue));
 for(const issue of report.issues)host.append(para(issue.code+' · '+mapName(issue.mapId)+(issue.target?' · '+issue.target:'')+(issue.affected?' · postaci: '+issue.affected:'')));
 renderConnectivity(host,report.connectivity);renderStoryReview(host,report.story);
 status('Sprawdzono zapisany szkic. Wyniki nie zatwierdzają geometrii.');
});
el('publish').onclick=()=>{
 if(!confirmClick('Zapisać kandydata do publikacji? Aktywny świat zmieni się dopiero po zatwierdzeniu geometrii przez administratora.'))return;
 void run(async()=>{const r=await request(root+'/publish',{revisionId,expectedPublicationId:publicationId});publicationId=r.publicationId;publishedRevision=r.revisionId;resetGeometryReview();status('Zapisano kandydata. Aktywny świat pozostaje bez zmian.');});
};
function resetGeometryReview(){geometryReview=null;el('geometryReport').replaceChildren();el('geometrySummary').textContent='';}
function renderGeometryReview(review,approved=null){
 const rows=review.maps??[],valid=rows.filter(m=>m.ok).length;
 el('geometrySummary').textContent=approved?'Zatwierdzono '+approved.length+' map.':'Poprawne mapy: '+valid+' / '+rows.length+'.';
 const host=el('geometryReport');host.replaceChildren();
 const labels={invalid_geometry:'Nieprawidłowa geometria',blocked_or_missing_spawn:'Brak dostępnego punktu startowego',blocked_portal:'Zablokowany portal',missing_destination_geometry:'Brak geometrii mapy docelowej',blocked_or_missing_arrival:'Zablokowane lub brakujące miejsce docelowe'};
 for(const row of rows){
  const block=make('div',{},make('strong',{textContent:(row.ok?'✓ ':'✗ ')+mapName(row.mapId)}));
  if(row.issues?.length)block.append(make('ul',{},...row.issues.map(issue=>{const [kind,...rest]=issue.split(':');return make('li',{textContent:(labels[kind]??kind)+(rest.length?' — '+rest.join(':'):'')});})));
  host.append(block);
 }
}
el('geometryReview').onclick=()=>void run(async()=>{
 resetGeometryReview();geometryReview=await request(root+'/geometry-review',{publicationId});renderGeometryReview(geometryReview);renderConnectivity(el('geometryReport'),geometryReview.connectivity);renderStoryReview(el('geometryReport'),geometryReview.story);
});
el('geometryApprove').onclick=()=>{
 if(!canApproveGeometry||!geometryReview||geometryReview.publicationId!==publicationId||!confirmClick('Aktywować zatwierdzone mapy? Serwer ponownie sprawdzi pozycje graczy i aktywne zadania.'))return;
 void run(async()=>{const result=await request(root+'/geometry-approve',{publicationId});geometryReview=result.review;geometryReview.publicationId=result.publicationId;renderGeometryReview(geometryReview,result.approvedMapIds);activeRevision=publishedRevision;for(const id of result.approvedMapIds)liveMaps.add(id);status('Aktywowano zatwierdzoną wersję map.');});
};
function renderWorldGraph(){
 const picker=el('graphStart'),previous=picker.value;
 fill(picker,maps().map(m=>[m.id,m.name]),maps().some(m=>m.id===previous)?previous:'laguna');
 const svg=el('graphCanvas'),warnings=el('graphWarnings');svg.replaceChildren();warnings.replaceChildren();
 if(!maps().length){el('graphSummary').textContent='Brak map.';return;}
 const graph=analyzeMapGraph(maps(),picker.value);
 const ns='http://www.w3.org/2000/svg',node=(tag,attrs={},label)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;return n;};
 const positions=new Map(),cols=4,w=880;let row=0;
 for(const group of graph.components){group.forEach((id,i)=>positions.set(id,{x:110+(i%cols)*220,y:55+(row+Math.floor(i/cols))*110}));row+=Math.ceil(group.length/cols);}
 const height=Math.max(120,row*110);svg.setAttribute('width',w);svg.setAttribute('height',height);svg.setAttribute('viewBox','0 0 '+w+' '+height);
 const defs=node('defs'),arrow=node('marker',{id:'worldGraphArrow',markerWidth:8,markerHeight:8,refX:7,refY:4,orient:'auto-start-reverse'});arrow.append(node('path',{d:'M0 0 L8 4 L0 8 Z',fill:'#94a3b8'}));defs.append(arrow);svg.append(defs);
 for(const l of graph.links){const a=positions.get(l.from),b=positions.get(l.to);if(!a||!b)continue;const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(!len)continue;
  const line=node('line',{x1:a.x+dx/len*28,y1:a.y+dy/len*28,x2:b.x-dx/len*28,y2:b.y-dy/len*28,stroke:l.gated?'#d6a84c':'#94a3b8','stroke-width':2,'stroke-dasharray':l.gated?'6 4':'none','marker-end':'url(#worldGraphArrow)'});line.append(node('title',{},l.from+' → '+l.to));svg.append(line);}
 for(const [id,p] of positions){const g=node('g');g.append(node('rect',{x:p.x-86,y:p.y-22,width:172,height:44,rx:7,fill:graph.isolated.includes(id)?'#713b3b':id===picker.value?'#345e45':'#293b50',stroke:'#94a3b8'}),node('text',{x:p.x,y:p.y+4,'text-anchor':'middle','font-size':11,fill:'#fff'},mapName(id).slice(0,25)),node('title',{},mapName(id)));svg.append(g);}
 el('graphSummary').textContent=maps().length+' map • '+graph.links.length+' portali • '+graph.components.length+' grup połączeń. Linie przerywane: wymagania. Analiza pomija kolizje i dostęp fabularny.';
 for(const [label,values] of [['Odizolowane',graph.isolated],['Nieosiągalne ze startu',graph.unreachable],['Bez drogi powrotnej',graph.noReturn],['Brakujący cel',graph.missing.map(l=>l.from+' → '+l.to)]])warnings.append(para(label+': '+(values.length?values.map(mapName).join(', '):'brak')));
}
el('graphStart').onchange=renderWorldGraph;

setTool('select');controls();
setTool(ui.tool);
if(embedded){document.documentElement.classList.add('embedded');token='parent';tab=window.parent.dboMapsTab??tab;window.dboOpenTab=next=>{if(!project)tab=next;else if(next!==tab)openTab(next);};
 // Publikacja w panelu pyta, czy coś tu czeka na zapis.
 window.dboUnsaved=()=>({maps:dirty||fieldDirty,content:content.hasUnsaved(),what:unsavedLabels()});
 // Jeden zapis dla wszystkiego, co jest w tej karcie; woła go przycisk „Zapisz wszystko” z Panelu.
 window.dboSaveEverything=saveEverything;
 // Edycja questa, przeciwnika i przedmiotu nie odświeża przycisków sama, więc stan zapisu sprawdzamy co chwilę.
 setInterval(()=>{if(project)controls();},400);
 // Szkic utworzony w panelu: wczytaj treść, o ile nie ma niezapisanych zmian.
 window.dboContentRefresh=()=>project&&!content.hasUnsaved()?Promise.resolve(run(()=>content.load())):Promise.resolve();void run(async()=>{canApproveGeometry=(await request('/api/v1/auth/me')).roles?.includes('admin')===true;await load();});}
