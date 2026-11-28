import './world-editor-renderer.mjs';
import {terrainPalette,paintTerrain,paintLegacyOverlay} from './world-editor-terrain.mjs';
// Schematic visual editor. Coordinates are world pixels, independent of canvas size.
export function mapMarkers(map){
 const rows=[];
 const add=(kind,index,p)=>{if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))rows.push({kind,index,x:p.x,y:p.y,label:p.label||p.name||kind});};
 for(const kind of ['spawn','mobs','boss','dungeon','city'])add(kind,null,map[kind]);
 for(const kind of ['npc','scenery','portals'])if(Array.isArray(map[kind]))map[kind].forEach((p,i)=>add(kind,i,p));
 return rows;
}
export function moveMapMarker(map,marker,x,y){
 if(![x,y].every(Number.isFinite)||x<0||y<0||x>=map.sizeX*32||y>=map.sizeY*32)throw Error('Pozycja poza mapą');
 const next=structuredClone(map),p=marker.index===null?next[marker.kind]:next[marker.kind]?.[marker.index];
 if(!p)throw Error('Brak elementu');
 // Moving collision-bearing scenery requires a separate geometry edit.
 if(marker.kind==='scenery'&&p.edgeTile===true&&p.edgeBlock===true)throw Error('Przeszkodę terenową edytuj razem z geometrią');
 if(marker.kind==='portals'&&!p.portalId)p.portalId='xy:'+p.x+':'+p.y;
 p.x=Math.round(x*10)/10;p.y=Math.round(y*10)/10;
 if(next.geometry)next.geometry.complete=false;
 return next;
}
export function addMapMarker(map,kind,x,y,options={}){
 if(!['spawn','mobs','boss','dungeon','city','npc','scenery','portals'].includes(kind))throw Error('Nieznany rodzaj elementu');
 if(![x,y].every(Number.isFinite)||x<0||y<0||x>=map.sizeX*32||y>=map.sizeY*32)throw Error('Pozycja poza mapą');
 const next=structuredClone(map),p={x,y,label:String(options.label||kind).slice(0,90)};
 if(kind==='portals'){
  if(!options.to||options.to===map.id)throw Error('Wybierz mapę docelową');
  Object.assign(p,{to:options.to,portalId:options.portalId,arrivalMode:'spawn'});
  if(!p.portalId)throw Error('Brak ID portalu');
 }
 if(['mobs','boss'].includes(kind)&&Array.isArray(options.encounterIds)&&options.encounterIds.length)p.encounterIds=[...new Set(options.encounterIds)];
 if(kind==='scenery')Object.assign(p,{width:32,height:32,placementTool:'object'});
 if(options.asset&&['npc','scenery'].includes(kind)){const a=options.asset;Object.assign(p,{art:a.art,width:a.width,height:a.height,...(a.effect?{effect:a.effect}:{}),...(a.source?{source:structuredClone(a.source)}:{})});if(!options.label)p.label=a.name;}
 if(['npc','scenery','portals'].includes(kind))(next[kind]??=[]).push(p);
 else {if(next[kind])throw Error('Element już istnieje; przesuń istniejący znacznik');next[kind]=p;}
 if(next.geometry)next.geometry.complete=false;
 return next;
}
export function removeMapMarker(map,marker){
 const next=structuredClone(map),p=marker.index===null?next[marker.kind]:next[marker.kind]?.[marker.index];
 if(!p)throw Error('Brak elementu');
 if(marker.kind==='scenery'&&p.edgeTile===true&&p.edgeBlock===true)throw Error('Najpierw usuń powiązaną kolizję');
 if(marker.index===null)delete next[marker.kind];else next[marker.kind].splice(marker.index,1);
 if(next.geometry)next.geometry.complete=false;
 return next;
}
export function editMapRectangle(map,a,b,erase=false){
 const next=structuredClone(map),w=map.sizeX*32,h=map.sizeY*32;
 if(![a.x,a.y,b.x,b.y,w,h].every(Number.isFinite)||w<=0||h<=0)throw Error('Nieprawidłowa geometria');
 if(!next.geometry){if(erase)throw Error('Brak kolizji');next.geometry={width:w,height:h,blocked:[],complete:false};}
 const g=next.geometry;
 if(erase){
  // Delete only one selected rectangle; other shapes and original terrain are retained.
  const index=g.blocked.findLastIndex(r=>a.x>=r[0]&&a.x<=r[2]&&a.y>=r[1]&&a.y<=r[3]);
  if(index<0)throw Error('Nie znaleziono prostokątnej kolizji');
  g.blocked.splice(index,1);
 }else{
  const clamp=(v,max)=>Math.max(0,Math.min(max,v));
  const r=[clamp(Math.min(a.x,b.x),w),clamp(Math.min(a.y,b.y),h),clamp(Math.max(a.x,b.x),w),clamp(Math.max(a.y,b.y),h)].map(v=>Math.round(v*10)/10);
  if(r[2]-r[0]<1||r[3]-r[1]<1)throw Error('Przeciągnij, aby narysować prostokąt');
  g.blocked.push(r);
 }
 g.complete=false;return next;
}
export function editCircle(map,a,b,erase=false){
 const next=structuredClone(map);
 if(!next.geometry)next.geometry={width:map.sizeX*32,height:map.sizeY*32,blocked:[],complete:false};
 const g=next.geometry,circles=g.circles??=[];
 if(![a.x,a.y,b.x,b.y].every(Number.isFinite))throw Error('Nieprawidłowa pozycja');
 if(erase){const i=circles.findLastIndex(c=>Math.hypot(a.x-c.x,a.y-c.y)<=c.r);if(i<0)throw Error('Brak okrągłej kolizji');circles.splice(i,1);}
 else {const r=Math.hypot(b.x-a.x,b.y-a.y);if(r<1)throw Error('Przeciągnij od środka do krawędzi');circles.push({x:a.x,y:a.y,r,closed:true});}
 g.complete=false;return next;
}
export function updateMarkerProperties(map,marker,patch){
 const next=structuredClone(map),p=marker.index===null?next[marker.kind]:next[marker.kind]?.[marker.index];
 if(!p)throw Error('Brak elementu');
 if(typeof patch.label!=='string'||patch.label.length>90||!['','fire','campfire','smoke','fireflies','ripple','waterfall'].includes(patch.effect))throw Error('Nieprawidłowe właściwości');
 p.label=patch.label;
 if(marker.kind==='scenery'){if(patch.effect)p.effect=patch.effect;else delete p.effect;}
 if(next.geometry)next.geometry.complete=false;
 return next;
}
export function transformMapObject(map,marker,options){
 if(!['npc','scenery'].includes(marker?.kind))throw Error('Wybierz NPC lub obiekt');
 const next=structuredClone(map),p=next[marker.kind]?.[marker.index];
 if(!p)throw Error('Brak elementu');
 if(p.edgeTile&&p.edgeBlock)throw Error('Najpierw rozdziel obiekt od kolizji');
 const {width,height,rotation,layer}=options;
 if(![width,height,rotation,layer].every(Number.isFinite)||width<1||height<1||width>3200||height>3200||!Number.isInteger(layer)||layer< -100||layer>100)throw Error('Nieprawidłowe parametry obiektu');
 Object.assign(p,{width,height,rotation:((rotation%360)+360)%360,editorLayer:layer});
 if(next.geometry)next.geometry.complete=false;
 return next;
}
export function duplicateMapObject(map,marker,x,y){
 if(!['npc','scenery'].includes(marker?.kind))throw Error('Wybierz NPC lub obiekt');
 const next=structuredClone(map),p=next[marker.kind]?.[marker.index];
 if(!p||p.edgeTile&&p.edgeBlock)throw Error('Nie można skopiować elementu powiązanego z kolizją');
 if(![x,y].every(Number.isFinite)||x<0||y<0||x>=map.sizeX*32||y>=map.sizeY*32)throw Error('Pozycja poza mapą');
 const copy={...structuredClone(p),x,y};delete copy.id;delete copy.npcId;delete copy.questId;
 next[marker.kind].push(copy);
 if(next.geometry)next.geometry.complete=false;
 return next;
}
export function editorArtUrl(art){
 if(typeof art!=='string'||!art.startsWith('assets/'))return null;
 const relative=art.slice(7);
 return /\.(png|webp|jpe?g)$/i.test(relative)&&relative.split('/').every(p=>/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(p))?'/world-editor-art/'+relative:null;
}
const colors={spawn:'#f8db70',mobs:'#f17464',boss:'#df77e7',dungeon:'#e09b57',city:'#a2b5ec',npc:'#66d2ed',scenery:'#b4c0aa',portals:'#86e38b'};
export function createMapCanvas(canvas,info,{onChange,getTool=()=>({mode:'move'}),canRemove=()=>true}){
 const ctx=canvas.getContext('2d');let map=null,active=null,disabled=false,scale=1,gesture=null,zoom=1,animation=false,frame=0,lastFrame=0;
 const images=new Map();
 globalThis.DBIEditorTerrain.onReady(()=>draw());
 function imageFor(art){const url=editorArtUrl(art);if(!url)return null;if(!images.has(url)){const image=new Image();images.set(url,image);image.onload=()=>draw();image.src=url;}const image=images.get(url);return image.complete&&image.naturalWidth?image:null; }
 function draw(){
  if(!map){ctx.clearRect(0,0,canvas.width,canvas.height);return;}
  const w=map.sizeX*32,h=map.sizeY*32;
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||w>3200||h>3200)return;
  scale=Math.min(900/w,560/h,1)*zoom;
  canvas.width=Math.max(1,Math.ceil(w*scale));canvas.height=Math.max(1,Math.ceil(h*scale));
  ctx.setTransform(scale,0,0,scale,0,0);ctx.fillStyle='#293b35';ctx.fillRect(0,0,w,h);
  const background=imageFor(map.art);if(background&&!map.terrain)ctx.drawImage(background,0,0,w,h);
  if(map.terrain?.tiles?.length===map.sizeX*map.sizeY&&!globalThis.DBIEditorTerrain.draw(ctx,map))for(let y=0;y<map.sizeY;y++)for(let x=0;x<map.sizeX;x++){ctx.fillStyle=terrainPalette[map.terrain.tiles[y*map.sizeX+x]]?.color??'#555';ctx.fillRect(x*32,y*32,32,32);}
  if(!map.terrain&&map.editorOverlay?.version===1){
   const cells=map.editorOverlay.cells??{},overlayMap={...map,terrain:{version:1,tiles:Array(map.sizeX*map.sizeY).fill(0)}};
   for(const [key,tile] of Object.entries(cells)){const i=Number(key);if(Number.isInteger(i)&&i>=0&&i<overlayMap.terrain.tiles.length&&terrainPalette[tile])overlayMap.terrain.tiles[i]=tile;}
   for(const [key,tile] of Object.entries(cells)){const i=Number(key);if(!Number.isInteger(i)||i<0||i>=overlayMap.terrain.tiles.length||!terrainPalette[tile])continue;const x=i%map.sizeX,y=Math.floor(i/map.sizeX);ctx.save();ctx.beginPath();ctx.rect(x*32,y*32,32,32);ctx.clip();globalThis.DBIEditorTerrain.drawCell(ctx,overlayMap,x,y);ctx.restore();}
  }
  ctx.strokeStyle='#ffffff18';ctx.lineWidth=1/scale;
  ctx.beginPath();for(let x=0;x<w;x+=32){ctx.moveTo(x,0);ctx.lineTo(x,h);}for(let y=0;y<h;y+=32){ctx.moveTo(0,y);ctx.lineTo(w,y);}ctx.stroke();
  ctx.fillStyle='#ef52594d';for(const r of map.geometry?.blocked??[])ctx.fillRect(r[0],r[1],r[2]-r[0],r[3]-r[1]);
  for(const c of map.geometry?.circles??[]){ctx.beginPath();ctx.arc(c.x,c.y,c.r,0,Math.PI*2);ctx.fill();}
  for(const p of map.geometry?.polygons??[]){ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();}
  for(const p of [...(map.scenery??[])].sort((a,b)=>(a.editorLayer??0)-(b.editorLayer??0))){const image=imageFor(p.art);if(image&&[p.x,p.y,p.width,p.height].every(Number.isFinite)&&p.width>0&&p.height>0){ctx.save();ctx.translate(p.x+p.width/2,p.y+p.height/2);ctx.rotate((p.rotation||0)*Math.PI/180);if(Array.isArray(p.source)&&p.source.length===4)ctx.drawImage(image,...p.source,-p.width/2,-p.height/2,p.width,p.height);else ctx.drawImage(image,-p.width/2,-p.height/2,p.width,p.height);ctx.restore();}}
  for(const p of map.npc??[]){const image=imageFor(p.art);if(image&&Number.isFinite(p.x)&&Number.isFinite(p.y)){const h=p.height||50,w=p.width||h*image.naturalWidth/image.naturalHeight;ctx.save();ctx.translate(p.x,p.y-h/2);ctx.rotate((p.rotation||0)*Math.PI/180);if(Array.isArray(p.source)&&p.source.length===4)ctx.drawImage(image,...p.source,-w/2,-h/2,w,h);else ctx.drawImage(image,-w/2,-h/2,w,h);ctx.restore();}}
  if(animation){
   const t=performance.now();
   if(map.terrain?.tiles)globalThis.DBIEditorTerrain.drawWater(ctx,map,t);
   for(const p of map.scenery??[]){
    if(![p.x,p.y,p.width,p.height].every(Number.isFinite))continue;
    globalThis.DBIEditorTerrain.drawEffect(ctx,p.effect,p.x,p.y,p.width,p.height,t);
    if(p.effect==='campfire'||p.effect==='fire'){
     const x=p.x+p.width/2,y=p.y+p.height*.66;
     ctx.save();ctx.globalAlpha=.8;
     for(let i=0;i<3;i++){const flicker=.8+.2*Math.sin(t*.012+i*2);ctx.fillStyle=['#e55b23','#ffab32','#fff0a0'][i];ctx.beginPath();ctx.ellipse(x+(i-1)*p.width*.07,y-i*p.height*.04,p.width*(.15-i*.035),p.height*(.18-i*.035)*flicker,0,0,Math.PI*2);ctx.fill();}
     ctx.restore();
    }
   }
  }
  for(const m of mapMarkers(map)){ctx.fillStyle=colors[m.kind];ctx.beginPath();ctx.arc(m.x,m.y,6/scale,0,Math.PI*2);ctx.fill();ctx.font=(11/scale)+'px system-ui';ctx.fillText(m.label,m.x+9/scale,m.y-8/scale);}
 }
 function point(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*canvas.width/r.width/scale,y:(e.clientY-r.top)*canvas.height/r.height/scale};}
 const hit=p=>mapMarkers(map).filter(m=>Math.hypot(m.x-p.x,m.y-p.y)*scale<=12).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]??null;
 const bounded=p=>({x:Math.max(0,Math.min(map.sizeX*32-.1,p.x)),y:Math.max(0,Math.min(map.sizeY*32-.1,p.y))});
 canvas.addEventListener('pointerdown',e=>{
  if(disabled||!map||e.button!==0||gesture)return;
  const p=bounded(point(e)),tool=getTool();active=hit(p);
  if(tool.mode==='move'&&!active)return;
  gesture={p,tool,pointerId:e.pointerId};canvas.setPointerCapture(e.pointerId);
  info.textContent=tool.mode==='move'?'Przesuń: '+active.label:'Narzędzie: '+tool.mode;
 });
 canvas.addEventListener('pointerup',e=>{
  if(!gesture||gesture.pointerId!==e.pointerId||disabled)return;
  const {p,tool}=gesture,marker=active;gesture=null;active=null;
  const q=bounded(point(e));
  try{
   let next;
   if(tool.mode==='move')next=moveMapMarker(map,marker,q.x,q.y);
   else if(tool.mode==='add')next=addMapMarker(map,tool.kind,q.x,q.y,tool);
   else if(tool.mode==='remove'){if(!marker)throw Error('Wskaż znacznik');if(!canRemove(map,marker))return;next=removeMapMarker(map,marker);}
   else if(tool.mode==='properties'){if(!marker)throw Error('Wskaż element');next=updateMarkerProperties(map,marker,tool);}
   else if(tool.mode==='circle'||tool.mode==='circleErase')next=editCircle(map,p,q,tool.mode==='circleErase');
   else if(tool.mode==='transform')next=transformMapObject(map,marker,tool);
   else if(tool.mode==='duplicate')next=duplicateMapObject(map,marker,q.x,q.y);
   else if(tool.mode==='overlay'||tool.mode==='overlayErase')next=paintLegacyOverlay(map,p,q,tool.tile,{mode:tool.brushMode,radius:tool.brushRadius,erase:tool.mode==='overlayErase'});
   else if(tool.mode==='paint')next=paintTerrain(map,p,q,tool.tile,{mode:tool.brushMode,radius:tool.brushRadius});
   else if(tool.mode==='rectangle'||tool.mode==='erase')next=editMapRectangle(map,p,q,tool.mode==='erase');
   else return;
   onChange(next);info.textContent='Zmieniono szkic mapy.';
  }catch(e){info.textContent=e.message;}
 });
 canvas.addEventListener('pointercancel',()=>{active=null;gesture=null;});
 function animate(t){frame=0;if(!animation||!map||disabled||document.hidden)return;if(t-lastFrame>=100){draw();lastFrame=t;}frame=requestAnimationFrame(animate);}
 function syncAnimation(){if(frame)cancelAnimationFrame(frame);frame=0;if(animation&&map&&!disabled&&!document.hidden)frame=requestAnimationFrame(animate);}
 document.addEventListener('visibilitychange',syncAnimation);
 return {setZoom(value){if(!Number.isFinite(value))return;zoom=Math.max(.5,Math.min(3,value));gesture=null;active=null;draw();},setAnimation(value){animation=!!value;draw();syncAnimation();},setMap(next){map=next;active=null;gesture=null;draw();syncAnimation();},setDisabled(value){disabled=value;if(value){active=null;gesture=null;}syncAnimation();}};
}
