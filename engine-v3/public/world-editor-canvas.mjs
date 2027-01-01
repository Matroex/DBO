// Plansza kreatora: rysowanie, zaznaczanie i przeciąganie. Współrzędne to piksele świata.
import './world-editor-renderer.mjs';
import {terrainPalette,commitTerrain} from './world-editor-terrain.mjs';
import {drawWorldMarker} from '/world-visual.mjs';
const renderer=()=>globalThis.DBIEditorTerrain;
const TILE=32,ZONES=['mobs','boss','dungeon','city'],POINTS=['spawn',...ZONES],LISTS=['npc','scenery','portals','fishing'];
export const kindNames={spawn:'Start',npc:'NPC',scenery:'Obiekt',portals:'Portal',mobs:'Expowisko',boss:'Boss',dungeon:'Loch',city:'Miasto',fishing:'Łowisko',block:'Kolizja',circle:'Kolizja okrągła'};
const icons={spawn:'🏁',dungeon:'🕳',city:'🏙',mobs:'⚔',boss:'👑'};

export function elementOf(map,sel){
 if(!map||!sel)return null;
 if(sel.kind==='block')return map.geometry?.blocked?.[sel.index]??null;
 if(sel.kind==='circle')return map.geometry?.circles?.[sel.index]??null;
 return (sel.index===null?map[sel.kind]:map[sel.kind]?.[sel.index])??null;
}
const inside=(map,x,y)=>[x,y].every(Number.isFinite)&&x>=0&&y>=0&&x<map.sizeX*TILE&&y<map.sizeY*TILE;
const dirtyGeometry=map=>{if(map.geometry)map.geometry.complete=false;return map;};
const ensureGeometry=map=>map.geometry??={width:map.sizeX*TILE,height:map.sizeY*TILE,blocked:[],complete:false};
const sameRect=(a,b)=>a.every((n,i)=>n===b[i]);

export function addElement(map,kind,x,y,options={}){
 if(!POINTS.includes(kind)&&!LISTS.includes(kind))throw Error('Nieznany rodzaj elementu');
 if(!inside(map,x,y))throw Error('Pozycja poza mapą');
 const next=structuredClone(map),a=options.asset;
 const p={x:Math.round(x),y:Math.round(y),label:String(options.label??'').slice(0,90)};
 if(options.hidden===true)p.hidden=true;
 if(a)Object.assign(p,{art:a.art,width:a.width,height:a.height,...(a.effect?{effect:a.effect}:{}),...(a.source?{source:structuredClone(a.source)}:{})});
 if(kind==='scenery'){
  if(!p.art)throw Error('Wybierz grafikę z biblioteki obiektów.');
  // Dekoracja stoi na klikniętym punkcie (dolny środek), płoty trafiają w kratkę.
  if(a?.snapToTile){p.x=Math.floor(x/TILE)*TILE;p.y=Math.floor(y/TILE)*TILE;}
  else {p.x=Math.round(x-p.width/2);p.y=Math.round(y-p.height);}
  if(options.effect)p.effect=options.effect;
 }
 if(kind==='portals'){
  if(!options.to||options.to===map.id)throw Error('Wybierz mapę docelową portalu.');
  if(!options.portalId)throw Error('Brak ID portalu');
  Object.assign(p,{to:options.to,portalId:options.portalId,arrivalMode:'spawn'});
 }
 if(LISTS.includes(kind))(next[kind]??=[]).push(p);
 else {if(next[kind]&&kind!=='spawn')throw Error(kindNames[kind]+' już jest na mapie — przeciągnij go.');next[kind]=p;}
 dirtyGeometry(next);
 return {map:next,selection:{kind,index:LISTS.includes(kind)?next[kind].length-1:null}};
}
export function moveElement(map,sel,x,y){
 const next=structuredClone(map),p=elementOf(next,sel);
 if(!p)throw Error('Brak elementu');
 if(sel.kind==='block'){
  const w=p[2]-p[0],h=p[3]-p[1],l=Math.max(0,Math.min(map.sizeX*TILE-w,Math.round(x))),t=Math.max(0,Math.min(map.sizeY*TILE-h,Math.round(y)));
  p.splice(0,4,l,t,l+w,t+h);return dirtyGeometry(next);
 }
 const px=Math.round(x),py=Math.round(y);
 if(sel.kind!=='scenery'&&!inside(map,px,py))throw Error('Pozycja poza mapą');
 // Blokujące obramowanie przenosi swój prostokąt kolizji razem ze sobą.
 if(sel.kind==='scenery'&&p.edgeBlock){const r=next.geometry?.blocked?.find(v=>sameRect(v,[p.x,p.y,p.x+p.width,p.y+p.height]));if(r)r.splice(0,4,px,py,px+p.width,py+p.height);}
 // Portale bez ID są wskazywane po pozycji, więc nadajemy ID przed przesunięciem.
 if(sel.kind==='portals'&&!p.portalId)p.portalId='xy:'+p.x+':'+p.y;
 p.x=px;p.y=py;
 return dirtyGeometry(next);
}
export function removeElement(map,sel){
 const next=structuredClone(map),p=elementOf(next,sel);
 if(!p)throw Error('Brak elementu');
 if(sel.kind==='block')next.geometry.blocked.splice(sel.index,1);
 else if(sel.kind==='circle')next.geometry.circles.splice(sel.index,1);
 else {
  if(sel.kind==='scenery'&&p.edgeBlock&&next.geometry){const i=next.geometry.blocked.findIndex(v=>sameRect(v,[p.x,p.y,p.x+p.width,p.y+p.height]));if(i>=0)next.geometry.blocked.splice(i,1);}
  if(sel.index===null)delete next[sel.kind];else next[sel.kind].splice(sel.index,1);
 }
 return dirtyGeometry(next);
}
export function addBlock(map,a,b,round=false){
 const next=structuredClone(map),w=map.sizeX*TILE,h=map.sizeY*TILE,g=ensureGeometry(next);
 if(![a.x,a.y,b.x,b.y].every(Number.isFinite))throw Error('Nieprawidłowa pozycja');
 if(round){
  const r=Math.round(Math.hypot(b.x-a.x,b.y-a.y));if(r<4)throw Error('Przeciągnij od środka do krawędzi.');
  (g.circles??=[]).push({x:Math.round(a.x),y:Math.round(a.y),r,closed:true});
 }else{
  const clamp=(v,max)=>Math.round(Math.max(0,Math.min(max,v)));
  const r=[clamp(Math.min(a.x,b.x),w),clamp(Math.min(a.y,b.y),h),clamp(Math.max(a.x,b.x),w),clamp(Math.max(a.y,b.y),h)];
  if(r[2]-r[0]<8||r[3]-r[1]<8)throw Error('Przeciągnij, aby narysować prostokąt kolizji.');
  g.blocked.push(r);
 }
 return dirtyGeometry(next);
}

// Teren: pociągnięcie maluje na kopii mapy, kolizje kafelków liczy commitTerrain na końcu.
const tileAt=(map,p)=>({col:Math.max(0,Math.min(map.sizeX-1,Math.floor(p.x/TILE))),row:Math.max(0,Math.min(map.sizeY-1,Math.floor(p.y/TILE)))});
function brushCells(map,col,row,size,shape){
 const cells=[],half=Math.floor((size-1)/2),center=(size-1)/2-half,radius=size/2;
 for(let y=row-half;y<row-half+size;y++)for(let x=col-half;x<col-half+size;x++){
  if(x<0||y<0||x>=map.sizeX||y>=map.sizeY)continue;
  if(size>1&&shape!=='square'){
   const d=Math.hypot(x-col-center,y-row-center);
   const noise=(((Math.imul(x+217,73856093)^Math.imul(y+931,19349663))>>>0)%1000)/1000;
   if(shape==='round'?d>radius+.12:d>radius+(noise-.5)*1.04&&d>=.8)continue;
  }
  cells.push(y*map.sizeX+x);
 }
 return cells;
}
export function strokeCells(map,a,b,size,shape){
 const from=tileAt(map,a),to=tileAt(map,b),steps=Math.max(Math.abs(to.col-from.col),Math.abs(to.row-from.row),1),out=new Set();
 for(let i=0;i<=steps;i++)for(const c of brushCells(map,Math.round(from.col+(to.col-from.col)*i/steps),Math.round(from.row+(to.row-from.row)*i/steps),size,shape))out.add(c);
 return [...out];
}
export function rectCells(map,a,b){
 const p=tileAt(map,a),q=tileAt(map,b),out=[];
 for(let y=Math.min(p.row,q.row);y<=Math.max(p.row,q.row);y++)for(let x=Math.min(p.col,q.col);x<=Math.max(p.col,q.col);x++)out.push(y*map.sizeX+x);
 return out;
}
export function floodCells(map,p){
 if(!map.terrain)return [];
 const {col,row}=tileAt(map,p),w=map.sizeX,values=map.terrain.tiles,start=row*w+col,target=values[start],seen=new Set([start]),queue=[start];
 for(let i=0;i<queue.length;i++){const c=queue[i],x=c%w;for(const n of [x>0?c-1:-1,x<w-1?c+1:-1,c-w,c+w])if(n>=0&&n<values.length&&!seen.has(n)&&values[n]===target){seen.add(n);queue.push(n);}}
 return queue;
}
export function paintCells(map,indexes,{tile,height=null,erase=false}){
 if(map.terrain){
  const values=height===null?map.terrain.tiles:(map.terrain.heights??=Array(map.sizeX*map.sizeY).fill(0));
  for(const i of indexes)values[i]=height??(erase?0:tile);
 }else{
  // Mapa z tłem PNG: kafelki to wizualna nakładka, kolizje rysuje się osobno.
  // Serwer odrzuca nakładkę na mapach o niepełnych wymiarach, a z nią cały zapis świata.
  if(![map.sizeX,map.sizeY].every(Number.isInteger))throw Error('Ta mapa ma niepełne wymiary w polach — nie można domalowywać kafelków na jej obrazku.');
  const overlay=map.editorOverlay??={version:1,cells:{}};
  for(const i of indexes){if(erase)delete overlay.cells[i];else overlay.cells[i]=tile;}
 }
}
const finishPaint=(before,after)=>after.terrain?commitTerrain(before,after):dirtyGeometry(after);

// Obramowania: te same zestawy i samoczynne łączenie co w kreatorze z main.
export const edgeSets=[...[["emma0","Zaświaty · Złote obłoki"],["emma1","Zaświaty · Białe obłoki"],["emma2","Zaświaty · Chmury zachodu"],["emma3","Zaświaty · Chmury dusz"],["emma4","Zaświaty · Chmury nocy"],["emma5","Zaświaty · Mur zamku Emmy"],["emma6","Zaświaty · Karmazynowa balustrada"],["emma7","Zaświaty · Złote ogrodzenie"]],...[["realm0","Krainy · Palmy kokosowe"],["realm1","Krainy · Palmy wachlarzowe"],["realm2","Krainy · Palmy szkarłatne"],["realm3","Krainy · Palmy astralne"],["realm4","Krainy · Złote daktylowce"],["realm5","Krainy · Dąb górski"],["realm6","Krainy · Klony ogniste"],["realm7","Krainy · Klony złote"],["realm8","Krainy · Wiśnie"],["realm9","Krainy · Drzewa gwiezdne"],["realm10","Krainy · Świerki"],["realm11","Krainy · Jodły mrozu"],["realm12","Krainy · Sosny jesienne"],["realm13","Krainy · Cedry"],["realm14","Krainy · Iglice ametystu"],["realm15","Krainy · Gaj różowy"],["realm16","Krainy · Gaj perłowy"],["realm17","Krainy · Gaj fioletowy"],["realm18","Krainy · Gaj Nameczan"],["realm19","Krainy · Gaj limonkowy"],["realm20","Krainy · Kaktusy"],["realm21","Krainy · Kaktusy w kwiatach"],["realm22","Krainy · Opuncje"],["realm23","Krainy · Kwiaty lodowe"],["realm24","Krainy · Ciernie demonów"],["realm25","Krainy · Filary pustyni"],["realm26","Krainy · Skalne iglice"],["realm27","Krainy · Płaskowyż"],["realm28","Krainy · Łuki skalne"],["realm29","Krainy · Wąwóz"],["realm30","Krainy · Ośnieżone szczyty"],["realm31","Krainy · Kry lodowe"],["realm32","Krainy · Góry lodowe"],["realm33","Krainy · Wulkany"],["realm34","Krainy · Góry popiołu"],["realm35","Krainy · Skały planety oceanów"],["realm36","Krainy · Pierścień pustynnej planety"],["realm37","Krainy · Skały planety róż"],["realm38","Krainy · Lodowe asteroidy"],["realm39","Krainy · Odłamki lawy"],["realm40","Krainy · Mur smoczego miasta"],["realm41","Krainy · Bastion stolicy"],["realm42","Krainy · Mur świątyni"],["realm43","Krainy · Mur nocnego pałacu"],["realm44","Krainy · Wał pustyni"],["realm45","Krainy · Granica kosmodromu"],["realm46","Krainy · Bunkier lodowy"],["realm47","Krainy · Mur ogrodu"],["realm48","Krainy · Baza bojowa"],["realm49","Krainy · Granica zaświatów"]],['forest','Las HD — zwarte drzewa'],['hedge','Żywopłot'],['rock','Kamienie i skały'],['brick','Mur ceglany'],['wood','Płot drewniany'],['desert','Pustkowia — skały piaskowe'],['cliff','Klify górskie'],['snow','Lodowe skały'],['volcano','Wulkaniczne skały'],['namek-rock','Namek — niebieskie skały'],['namek-tree','Namek — turkusowa roślinność'],['army','Baza armii — stalowe mury'],['capsule','Metropolia — panele'],['arena','Arena turniejowa — mur'],['temple','Świątynia — czerwone ogrodzenie'],['space','Kosmiczna baza — panele']];
const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
function blobMask(p,tiles){
 let mask=0;const same=tiles.filter(q=>q!==p&&q.edgeStyle===p.edgeStyle);
 for(const q of same){
  const across=p.x<q.x+q.width&&p.x+p.width>q.x,down=p.y<q.y+q.height&&p.y+p.height>q.y;
  if(across&&q.y+q.height===p.y)mask|=1;
  if(down&&q.x===p.x+p.width)mask|=2;
  if(across&&q.y===p.y+p.height)mask|=4;
  if(down&&q.x+q.width===p.x)mask|=8;
 }
 const at=(x,y)=>same.some(q=>x>=q.x&&x<q.x+q.width&&y>=q.y&&y<q.y+q.height);
 if((mask&3)===3&&at(p.x+p.width,p.y-1))mask|=16;
 if((mask&6)===6&&at(p.x+p.width,p.y+p.height))mask|=32;
 if((mask&12)===12&&at(p.x-1,p.y+p.height))mask|=64;
 if((mask&9)===9&&at(p.x-1,p.y-1))mask|=128;
 return mask;
}
export function edgeEdit(map,a,b,{style='forest',mode='line',size=2,block=true,above=false,erase=false}={}){
 const next=structuredClone(map),span=erase?1:size,cols=Math.ceil(map.sizeX/span),rows=Math.ceil(map.sizeY/span);
 const snap=p=>({x:Math.max(0,Math.min(cols-1,Math.floor(p.x/TILE/span))),y:Math.max(0,Math.min(rows-1,Math.floor(p.y/TILE/span)))});
 const cells=new Map(),add=(x,y)=>cells.set(x+':'+y,{x:x*span*TILE,y:y*span*TILE,width:Math.min(span,map.sizeX-x*span)*TILE,height:Math.min(span,map.sizeY-y*span)*TILE});
 const from=mode==='perimeter'?{x:0,y:0}:snap(a),to=mode==='perimeter'?{x:cols-1,y:rows-1}:snap(b);
 const x0=Math.min(from.x,to.x),x1=Math.max(from.x,to.x),y0=Math.min(from.y,to.y),y1=Math.max(from.y,to.y);
 if(erase||mode==='fill'){for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)add(x,y);}
 else if(mode==='rect'||mode==='perimeter'){for(let x=x0;x<=x1;x++){add(x,y0);add(x,y1);}for(let y=y0;y<=y1;y++){add(x0,y);add(x1,y);}}
 else {for(let x=x0;x<=x1;x++)add(x,from.y);for(let y=y0;y<=y1;y++)add(to.x,y);}
 const removed=[],kept=(next.scenery??[]).filter(p=>{const hit=p.edgeTile&&[...cells.values()].some(c=>overlaps(p,c));if(hit)removed.push(p);return !hit;});
 for(const p of removed)if(p.edgeBlock&&next.geometry){const i=next.geometry.blocked.findIndex(v=>sameRect(v,[p.x,p.y,p.x+p.width,p.y+p.height]));if(i>=0)next.geometry.blocked.splice(i,1);}
 if(!erase)for(const c of cells.values()){
  kept.push({...c,label:'',art:'',edgeTile:true,edgeSize:span,edgeStyle:style,edgeBlock:block,...(above?{editorLayer:30}:{})});
  if(block)ensureGeometry(next).blocked.push([c.x,c.y,c.x+c.width,c.y+c.height]);
 }
 const edges=kept.filter(p=>p.edgeTile);
 if(edges.length>1200)throw Error('Limit 1200 kafelków obramowania na mapę.');
 for(const p of edges){
  if(p.edgeManual)continue;
  const step=Math.max(1,Number(p.edgeSize)||Math.round(p.width/TILE)||1)*TILE,variant=(Math.floor(p.x/step)%2)+2*(Math.floor(p.y/step)%2);
  p.art='assets/ui/map-editor/edges/'+p.edgeStyle+'-block-'+blobMask(p,edges)+(p.edgeStyle==='forest'?'-v'+variant:'')+'.png';
 }
 next.scenery=kept;
 return dirtyGeometry(next);
}

export function editorArtUrl(art){
 if(typeof art!=='string'||!art.startsWith('assets/'))return null;
 const relative=art.slice(7);
 return /\.(png|webp|jpe?g|gif)$/i.test(relative)&&relative.split('/').every(p=>/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(p))?'/world-editor-art/'+relative:null;
}
const images=new Map(),waiting=new Set();
let missing=false; // czy bieżące malowanie trafiło na obrazek w trakcie wczytywania
function imageFor(art){
 const url=editorArtUrl(art);if(!url)return null;
 let image=images.get(url);
 if(!image){image=new Image();images.set(url,image);image.onload=()=>{for(const fn of [...waiting])fn();};image.src=url;}
 if(!image.complete)missing=true;
 return image.complete&&image.naturalWidth?image:null;
}
function drawSprite(ctx,image,p,x,y,w,h){
 ctx.save();ctx.translate(x+w/2,y+h/2);ctx.rotate((p.rotation||0)*Math.PI/180);
 if(Array.isArray(p.source)&&p.source.length===4)ctx.drawImage(image,...p.source,-w/2,-h/2,w,h);else ctx.drawImage(image,-w/2,-h/2,w,h);
 ctx.restore();
}
let terrainCache=new WeakMap();
renderer().onReady(()=>{
 terrainCache=new WeakMap();
 for(const fn of [...waiting])fn();
});
function terrainLayer(map){
 let layer=terrainCache.get(map);
 if(layer)return layer;
 const w=map.sizeX*TILE,h=map.sizeY*TILE,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');let complete=true;
 if(map.terrain?.tiles?.length===map.sizeX*map.sizeY){
  if(!renderer().draw(ctx,map)){complete=false;map.terrain.tiles.forEach((id,i)=>{ctx.fillStyle=terrainPalette[id]?.color??'#555';ctx.fillRect(i%map.sizeX*TILE,Math.floor(i/map.sizeX)*TILE,TILE,TILE);});}
 }else if(map.editorOverlay?.version===1){
  const cells=Object.entries(map.editorOverlay.cells??{}).map(([k,t])=>[Number(k),t]).filter(([i,t])=>Number.isInteger(i)&&i>=0&&i<map.sizeX*map.sizeY&&terrainPalette[t]);
  const tiles=Array(map.sizeX*map.sizeY).fill(0);for(const [i,t] of cells)tiles[i]=t;
  const view={...map,terrain:{version:1,tiles}};
  for(const [i] of cells){const x=i%map.sizeX,y=Math.floor(i/map.sizeX);ctx.save();ctx.beginPath();ctx.rect(x*TILE,y*TILE,TILE,TILE);ctx.clip();renderer().drawCell(ctx,view,x,y);ctx.restore();}
 }
 if(!renderer().realmReady()&&(map.terrain?.tiles?.some(id=>id>=80)||Object.values(map.editorOverlay?.cells??{}).some(id=>id>=80))){
  complete=false;missing=true;
 }
 if(complete)terrainCache.set(map,canvas);
 return canvas;
}
// Obraz mapy jak w grze (tło, teren, dekoracje, NPC) plus pomocnicze znaczniki kreatora.
export function paintMap(ctx,map,{layers={},time=0,animation=false}={}){
 const w=map.sizeX*TILE,h=map.sizeY*TILE,show={scenery:true,above:true,markers:true,blocks:false,...layers};
 ctx.fillStyle='#293b35';ctx.fillRect(0,0,w,h);
 if(!map.terrain){const background=imageFor(map.art);if(background)ctx.drawImage(background,0,0,w,h);}
 ctx.drawImage(terrainLayer(map),0,0);
 if(animation&&map.terrain?.tiles)renderer().drawWater(ctx,map,time);
 const scenery=[...(map.scenery??[])].sort((a,b)=>(a.editorLayer??0)-(b.editorLayer??0));
 const drawScenery=above=>{for(const p of scenery){
  if(((p.editorLayer??0)>=20)!==above||![p.x,p.y,p.width,p.height].every(Number.isFinite))continue;
  const image=imageFor(p.art||(p.file?'assets/world/army/'+p.file:null));
  if(image)drawSprite(ctx,image,p,p.x,p.y,p.width,p.height);
  if(animation)renderer().drawEffect(ctx,p.effect,p.x,p.y,p.width,p.height,time);
  if(p.effect==='campfire'||p.effect==='fire'){ctx.font='18px sans-serif';ctx.textAlign='center';ctx.fillText('🔥',p.x+p.width/2,p.y+p.height*.7);}
 }};
 if(show.scenery)drawScenery(false);
 if(show.markers){
  const view={...map,width:w,height:h},marker=(p,kind)=>{
   if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return;
   // Niewidoczny punkt: w grze nie ma go widać, w edytorze to mała kropka bez napisu.
   if(p.hidden===true&&!p.art){ctx.save();ctx.fillStyle='#7fd0ff99';ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.x,p.y,7,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();return;}
   drawWorldMarker(ctx,{...p,kind},view,imageFor,time);
  };
  for(const p of map.npc??[]){marker(p,'npc');if(p.questId)marker(p,'quest');}
  for(const p of map.fishing??[])marker(p,'fishing');
  for(const p of map.portals??[])marker({...p,label:p.label||'→ '+p.to},'portal');
  for(const [key,kind] of [['mobs','mob'],['boss','boss']])if(map[key])marker(map[key],kind);
 }
 if(show.above)drawScenery(true);
 if(show.blocks){
  ctx.fillStyle='#ef52594d';ctx.strokeStyle='#e54549';ctx.lineWidth=1;
  for(const r of map.geometry?.blocked??[]){ctx.fillRect(r[0],r[1],r[2]-r[0],r[3]-r[1]);ctx.strokeRect(r[0],r[1],r[2]-r[0],r[3]-r[1]);}
  for(const c of map.geometry?.circles??[]){ctx.beginPath();ctx.arc(c.x,c.y,c.r,0,Math.PI*2);ctx.fill();ctx.stroke();}
  for(const p of map.geometry?.polygons??[]){ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();}
 }
 if(show.markers){ctx.save();ctx.font='20px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';for(const key of POINTS){const p=map[key];if(p&&Number.isFinite(p.x))ctx.fillText(icons[key],p.x,p.y);}ctx.restore();}
}
// Mapa tylko do wskazywania miejsc: zwraca skalę (piksele płótna na piksel mapy).
// crop {x,y,size}: kwadratowy wycinek mapy w pikselach mapy, np. portret NPC.
export function renderMapPreview(canvas,map,{maxWidth=640,redraw=null,crop=null,done=null}={}){
 const scale=crop?maxWidth/crop.size:Math.min(1,maxWidth/(map.sizeX*TILE));
 canvas.width=Math.max(1,Math.round((crop?crop.size:map.sizeX*TILE)*scale));canvas.height=Math.max(1,Math.round((crop?crop.size:map.sizeY*TILE)*scale));
 const ctx=canvas.getContext('2d');ctx.setTransform(scale,0,0,scale,crop?-crop.x*scale:0,crop?-crop.y*scale:0);
 missing=false;paintMap(ctx,map);
 // Teren narysowany przed doczytaniem atlasów to płaskie kolory: podgląd czeka na odrysowanie i nie trafia do cache portretów.
 if((map.terrain||Object.keys(map.editorOverlay?.cells??{}).length)&&renderer().atlasesPending())missing=true;
 if(!missing)done?.();
 else if(redraw){const once=()=>{waiting.delete(once);if(canvas.isConnected)redraw();};waiting.add(once);}
 return scale;
}

// Pole trafienia to to, co widać na obrazku, a nie punkt zaczepienia.
function bounds(kind,p){
 if(kind==='scenery')return [p.x,p.y,p.x+(p.width||32),p.y+(p.height||32)];
 if(p.hidden===true&&!p.art)return [p.x-20,p.y-34,p.x+20,p.y+8];
 if(kind==='npc'){const w=p.width||34,h=p.height||49,o=p.offsetY??0;return [p.x-w/2,p.y-h+o,p.x+w/2,p.y+o+4];}
 if(kind==='mobs'||kind==='boss'){const w=p.width||36,h=p.height||36,o=p.offsetY??0;return [p.x-w/2,p.y-h+o,p.x+w/2,p.y+14];}
 return [p.x-18,p.y-18,p.x+18,p.y+18];
}
const contains=(r,p)=>p.x>=r[0]&&p.x<=r[2]&&p.y>=r[1]&&p.y<=r[3];
export function hitTest(map,point,layers={}){
 const show={scenery:true,above:true,markers:true,blocks:false,...layers},found=[];
 if(show.markers)for(const kind of [...POINTS,'portals','npc','fishing']){
  const rows=LISTS.includes(kind)?(map[kind]??[]).map((p,i)=>[p,i]):[[map[kind],null]];
  for(const [p,index] of rows)if(p&&contains(bounds(kind,p),point))found.push({kind,index,rank:3,area:0});
 }
 (map.scenery??[]).forEach((p,index)=>{const above=(p.editorLayer??0)>=20;if((above?show.above:show.scenery)&&contains(bounds('scenery',p),point))found.push({kind:'scenery',index,rank:p.edgeTile?0:above?2:1,area:(p.width||32)*(p.height||32)});});
 if(show.blocks){
  (map.geometry?.blocked??[]).forEach((r,index)=>{if(contains(r,point))found.push({kind:'block',index,rank:2.5,area:(r[2]-r[0])*(r[3]-r[1])});});
  (map.geometry?.circles??[]).forEach((c,index)=>{if(Math.hypot(point.x-c.x,point.y-c.y)<=c.r)found.push({kind:'circle',index,rank:2.5,area:Math.PI*c.r*c.r});});
 }
 found.sort((a,b)=>b.rank-a.rank||a.area-b.area||(b.index??0)-(a.index??0));
 return found.length?{kind:found[0].kind,index:found[0].index}:null;
}

const STROKES=new Set(['tile-brush','tile-erase','tile-height']);
export function createMapStage(canvas,{getState,onCommit,onSelect,onPick,status}){
 const ctx=canvas.getContext('2d');
 let map=null,view=null,selection=null,disabled=false,gesture=null,hover=null,scale=1,frame=0,last=0;
 function draw(){
  const shown=view??map;
  if(!shown){canvas.width=canvas.height=1;return;}
  const {zoom,layers,grid,animation}=getState(),w=shown.sizeX*TILE,h=shown.sizeY*TILE;
  if(!(w>0&&h>0&&w<=6400&&h<=3200))return;
  scale=zoom==='fit'?Math.min(1.5,((canvas.parentElement.clientWidth||900)-4)/w):Number(zoom)/100;
  const cw=Math.round(w*scale),ch=Math.round(h*scale);
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
  ctx.setTransform(scale,0,0,scale,0,0);
  paintMap(ctx,shown,{layers,animation,time:performance.now()});
  if(grid){ctx.strokeStyle='#ffffff33';ctx.lineWidth=1/scale;ctx.beginPath();for(let x=0;x<=w;x+=TILE){ctx.moveTo(x,0);ctx.lineTo(x,h);}for(let y=0;y<=h;y+=TILE){ctx.moveTo(0,y);ctx.lineTo(w,y);}ctx.stroke();}
  const chosen=elementOf(shown,selection);
  if(chosen){
   const r=selection.kind==='block'?chosen:selection.kind==='circle'?[chosen.x-chosen.r,chosen.y-chosen.r,chosen.x+chosen.r,chosen.y+chosen.r]:bounds(selection.kind,chosen);
   ctx.strokeStyle='#ffd97f';ctx.lineWidth=2/scale;ctx.setLineDash([6/scale,4/scale]);ctx.strokeRect(r[0]-2,r[1]-2,r[2]-r[0]+4,r[3]-r[1]+4);ctx.setLineDash([]);
  }
  drawGhost(shown);
 }
 function drawGhost(shown){
  if(!hover||disabled)return;
  const state=getState(),tool=state.tool;
  ctx.save();ctx.lineWidth=1.5/scale;ctx.strokeStyle='#ffe08a';ctx.fillStyle='#ffe08a33';
  if(gesture?.type==='drag-rect'){
   const a=gesture.start,b=hover;
   if(gesture.round){ctx.beginPath();ctx.arc(a.x,a.y,Math.hypot(b.x-a.x,b.y-a.y),0,Math.PI*2);ctx.fill();ctx.stroke();}
   else{const s=gesture.snap??1,l=Math.floor(Math.min(a.x,b.x)/s)*s,t=Math.floor(Math.min(a.y,b.y)/s)*s,r=Math.ceil(Math.max(a.x,b.x)/s)*s,bottom=Math.ceil(Math.max(a.y,b.y)/s)*s;ctx.fillRect(l,t,r-l,bottom-t);ctx.strokeRect(l,t,r-l,bottom-t);}
  }else if(STROKES.has(tool)){
   for(const i of strokeCells(shown,hover,hover,state.brushSize,state.brushShape))ctx.fillRect(i%shown.sizeX*TILE,Math.floor(i/shown.sizeX)*TILE,TILE,TILE);
  }else if(tool==='edge-draw'||tool==='edge-erase'){
   const size=(tool==='edge-erase'?1:state.edge.size)*TILE,x=Math.floor(hover.x/size)*size,y=Math.floor(hover.y/size)*size;ctx.fillRect(x,y,size,size);ctx.strokeRect(x,y,size,size);
  }else if(tool==='prop'&&state.asset){
   const a=state.asset,image=imageFor(a.art);
   if(image){ctx.globalAlpha=.6;drawSprite(ctx,image,a,a.snapToTile?Math.floor(hover.x/TILE)*TILE:hover.x-a.width/2,a.snapToTile?Math.floor(hover.y/TILE)*TILE:hover.y-a.height,a.width,a.height);}
  }
  ctx.restore();
 }
 const point=e=>{const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width/scale,y=(e.clientY-r.top)*canvas.height/r.height/scale;return {x:Math.max(0,Math.min(map.sizeX*TILE-.1,x)),y:Math.max(0,Math.min(map.sizeY*TILE-.1,y))};};
 const reset=()=>{gesture=null;view=null;};
 function commit(next,sel=selection){reset();selection=sel;onCommit(next,sel);}
 function attempt(fn){try{fn();}catch(e){reset();status(e.message);draw();}}
 function place(kind,p,extra={}){
  const result=addElement(map,kind,p.x,p.y,{...extra,portalId:crypto.randomUUID()});
  commit(result.map,result.selection);getState().placed(kind);
 }
 function paintStep(p){
  const state=getState();
  paintCells(view,strokeCells(view,gesture.last,p,state.brushSize,state.brushShape),{tile:state.tile,height:state.tool==='tile-height'?state.height:null,erase:state.tool==='tile-erase'});
  terrainCache.delete(view);gesture.last=p;
 }
 canvas.addEventListener('contextmenu',e=>{
  e.preventDefault();if(disabled||!map)return;
  const sel=hitTest(map,point(e),getState().layers);
  if(sel)attempt(()=>{if(getState().canRemove(map,sel))commit(removeElement(map,sel),null);});
 });
 canvas.addEventListener('pointerdown',e=>{
  if(disabled||!map||gesture)return;
  if(e.button===1){e.preventDefault();gesture={type:'pan',x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);return;}
  if(e.button!==0)return;
  const p=point(e),state=getState(),tool=state.tool;hover=p;
  canvas.setPointerCapture(e.pointerId);
  attempt(()=>{
   if(tool==='select'){
    selection=hitTest(map,p,state.layers);onSelect(selection);
    if(selection&&selection.kind!=='circle'){const el=elementOf(map,selection),origin=selection.kind==='block'?{x:el[0],y:el[1]}:{x:el.x,y:el.y};gesture={type:'move',start:p,origin,moved:false};}
    draw();
   }else if(STROKES.has(tool)){
    if(tool==='tile-height'&&!map.terrain)throw Error('Wysokości działają na mapach z kafelków.');
    view=structuredClone(map);gesture={type:'paint',last:p};paintStep(p);draw();
   }else if(tool==='tile-fill'){
    const cells=floodCells(map,p);if(!cells.length)throw Error('Wypełnianie działa na mapach z kafelków.');
    const next=structuredClone(map);paintCells(next,cells,{tile:state.tile});commit(finishPaint(map,next));
   }else if(tool==='tile-pick'){
    const {col,row}=tileAt(map,p),i=row*map.sizeX+col;onPick(map.terrain?map.terrain.tiles[i]:map.editorOverlay?.cells?.[i]??0);
   }else if(tool==='tile-rect')gesture={type:'drag-rect',start:p,snap:TILE};
   else if(tool==='edge-draw'||tool==='edge-erase')gesture={type:'drag-rect',start:p,snap:(tool==='edge-erase'?1:state.edge.size)*TILE};
   else if(tool==='block')gesture={type:'drag-rect',start:p,round:state.roundBlock};
   else if(tool==='pick-point')state.picked(p);
   else if(tool==='prop'){
    if(!state.asset)throw Error('Wybierz grafikę z biblioteki.');
    // Shift+klik zaznacza istniejącą dekorację bez opuszczania trybu stawiania.
    const existing=e.shiftKey?hitTest(map,p,state.layers):null;
    if(existing){selection=existing;onSelect(existing);draw();}
    else place(state.assetKind,p,{asset:state.asset,label:state.assetKind==='npc'?(state.asset.mapLabel??state.asset.name):''});
   }else if(tool==='npc')place('npc',p,state.invisible?{hidden:true}:{label:'Nowy NPC'});
   else if(tool==='campfire')place('scenery',p,{asset:{art:'assets/ui/map-editor/props/log.png',width:48,height:32},effect:'campfire',label:'Ognisko'});
   else if(tool==='portal')place('portals',p,{to:state.portalTo});
   else if(tool==='fishing')place('fishing',p,state.invisible?{hidden:true}:{label:'Łowisko'});
   else if(tool==='spawn')place('spawn',p,state.invisible?{hidden:true}:{label:'Start'});
   else if(ZONES.includes(tool))place(tool,p,state.invisible&&tool!=='city'?{hidden:true}:{label:tool==='mobs'?'Moby':kindNames[tool]});
  });
 });
 canvas.addEventListener('pointermove',e=>{
  if(!map)return;
  if(gesture?.type==='pan'){const wrap=canvas.parentElement;wrap.scrollLeft-=e.clientX-gesture.x;wrap.scrollTop-=e.clientY-gesture.y;gesture.x=e.clientX;gesture.y=e.clientY;return;}
  const p=point(e);hover=p;getState().cursor(p);
  if(disabled)return;
  attempt(()=>{
   if(gesture?.type==='move'){
    const dx=p.x-gesture.start.x,dy=p.y-gesture.start.y;
    if(!gesture.moved&&Math.hypot(dx,dy)*scale<4)return;
    gesture.moved=true;
    let x=gesture.origin.x+dx,y=gesture.origin.y+dy;
    if(selection.kind!=='scenery'&&selection.kind!=='block'){x=Math.max(0,Math.min(map.sizeX*TILE-1,x));y=Math.max(0,Math.min(map.sizeY*TILE-1,y));}
    view=moveElement(map,selection,x,y);terrainCache.set(view,terrainLayer(map));
   }else if(gesture?.type==='paint')paintStep(p);
   draw();
  });
 });
 canvas.addEventListener('pointerup',e=>{
  if(!gesture||disabled)return;
  const g=gesture;
  if(g.type==='pan'){gesture=null;return;}
  const p=point(e),state=getState(),tool=state.tool;
  attempt(()=>{
   if(g.type==='move'){if(g.moved&&view)commit(view);else{reset();draw();}}
   else if(g.type==='paint')commit(finishPaint(map,view));
   else if(tool==='block')commit(addBlock(map,g.start,p,g.round),null);
   else if(tool==='tile-rect'){const next=structuredClone(map);paintCells(next,rectCells(map,g.start,p),{tile:state.tile});commit(finishPaint(map,next));}
   else if(tool==='edge-draw'||tool==='edge-erase')commit(edgeEdit(map,g.start,p,{...state.edge,erase:tool==='edge-erase'}),null);
   else{reset();draw();}// Esc w trakcie przeciągania zmienił narzędzie.
  });
 });
 canvas.addEventListener('pointercancel',()=>{reset();draw();});
 canvas.addEventListener('pointerleave',()=>{if(!gesture){hover=null;draw();}});
 function animate(t){frame=0;if(!map||disabled||!getState().animation||document.hidden)return;if(t-last>=100){draw();last=t;}frame=requestAnimationFrame(animate);}
 function sync(){if(frame)cancelAnimationFrame(frame);frame=0;if(map&&getState().animation&&!disabled)frame=requestAnimationFrame(animate);}
 document.addEventListener('visibilitychange',sync);
 renderer().onReady(()=>{if(map){terrainCache.delete(map);draw();}});
 waiting.add(draw);
 return {
  draw,sync,
  setMap(next){map=next;reset();if(!elementOf(next,selection))selection=null;draw();sync();},
  select(sel){selection=sel;draw();},
  selection:()=>selection,
  setDisabled(value){disabled=value;if(value)reset();sync();}
 };
}
