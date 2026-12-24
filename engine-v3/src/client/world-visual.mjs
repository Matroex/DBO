// Reuse the editor renderer and cache the expensive tile pass per map content.
let cachedMap,cachedKey,cachedReady,cachedLayer;
function tileLayer(map,renderer){
 const ready=renderer.readiness();
 if(cachedMap===map&&cachedReady===ready)return cachedLayer;
 // Każde pobranie świata daje nowy obiekt tej samej mapy, więc porównujemy treść. Warstwa jest rysowana
 // tylko z `view`: pole, którego renderer potrzebuje, trzeba dodać tutaj i wtedy samo trafia do klucza.
 const {width,height,sizeX,sizeY,spawn,terrain,editorOverlay}=map;
 const view={width,height,sizeX,sizeY,spawn,terrain,editorOverlay},key=JSON.stringify(view);
 cachedMap=map;
 if(cachedKey===key&&cachedReady===ready)return cachedLayer;
 cachedKey=key;cachedReady=ready;cachedLayer=null;
 if(!terrain&&!editorOverlay)return null;
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');
 if(terrain){if(!renderer.draw(ctx,view))return null;}
 else{
  const cells=editorOverlay.cells,overlay={...view,terrain:{version:1,tiles:Array(sizeX*sizeY).fill(0)}};
  for(const [key,tile] of Object.entries(cells))overlay.terrain.tiles[Number(key)]=tile;
  for(const key of Object.keys(cells)){const i=Number(key),x=i%sizeX,y=Math.floor(i/sizeX);ctx.save();ctx.beginPath();ctx.rect(x*32,y*32,32,32);ctx.clip();renderer.drawCell(ctx,overlay,x,y);ctx.restore();}
 }
 cachedLayer=canvas;return canvas;
}
export function drawWorldGround(ctx,map,worldImage,renderer,time){
 const background=worldImage(map.art);
 if(!map.terrain&&background)ctx.drawImage(background,0,0,map.width,map.height);
 else{ctx.fillStyle='#29454a';ctx.fillRect(0,0,map.width,map.height);}
 const layer=tileLayer(map,renderer);if(layer)ctx.drawImage(layer,0,0);
 if(map.terrain&&layer)renderer.drawWater(ctx,map,time);
}
export function drawWorldScenery(ctx,map,worldImage,renderer,time,above=false){
 for(const p of map.scenery??[]){
  if((p.layer>=20)!==above)continue;
  const image=worldImage(p.art);
  if(image){ctx.save();ctx.translate(p.x+p.width/2,p.y+p.height/2);ctx.rotate(p.rotation*Math.PI/180);if(p.source)ctx.drawImage(image,...p.source,-p.width/2,-p.height/2,p.width,p.height);else ctx.drawImage(image,-p.width/2,-p.height/2,p.width,p.height);ctx.restore();}
  renderer.drawEffect(ctx,p.effect,p.x,p.y,p.width,p.height,time);
  if(p.effect==='fire'||p.effect==='campfire'){
   const x=p.x+p.width/2,y=p.y+p.height*.66;ctx.save();ctx.globalAlpha=.8;
   for(let i=0;i<3;i++){const flicker=.8+.2*Math.sin(time*.012+i*2);ctx.fillStyle=['#e55b23','#ffab32','#fff0a0'][i];ctx.beginPath();ctx.ellipse(x+(i-1)*p.width*.07,y-i*p.height*.04,p.width*(.15-i*.035),p.height*(.18-i*.035)*flicker,0,0,Math.PI*2);ctx.fill();}ctx.restore();
  }
 }
}

export function mapSeal(ctx,x,y,radius,color){
 ctx.save();
 ctx.beginPath();ctx.ellipse(x,y,radius,radius*.32,0,0,Math.PI*2);
 ctx.fillStyle='#0c192c88';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=1.4;ctx.stroke();
 ctx.restore();
}

// Tytuł nad nickiem, w kolorze ustawionym w kreatorze; ciemny obrys trzyma czytelność na jasnej trawie.
export function titleBadge(ctx,title,color,x,y){
 ctx.save();ctx.font='700 12px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';
 const fill=/^#[0-9a-f]{6}$/i.test(color??'')?color:'#ffe1a4';
 // Ciemny kolor (np. czarny „Twórca”) dostaje jasny obrys, bo ciemny obrys by go zjadł.
 const dark=parseInt(fill.slice(1,3),16)*.3+parseInt(fill.slice(3,5),16)*.59+parseInt(fill.slice(5,7),16)*.11<70;
 ctx.lineJoin='round';ctx.lineWidth=3;ctx.strokeStyle=dark?'#fff0cef2':'#07111fe6';ctx.strokeText(title,x,y);
 ctx.fillStyle=fill;ctx.fillText(title,x,y);ctx.restore();
}
// gm: fioletowy, pulsujący napis „GM” przed nickiem osoby z administracji.
export function mapBadge(ctx,label,x,y,{gm=false,time=0}={}){
 ctx.save();
 ctx.font='600 11px Georgia, serif';
 const gmWidth=gm?Math.ceil(ctx.measureText('GM ').width)+2:0;
 const half=Math.ceil((ctx.measureText(label).width+gmWidth)/2)+7;
 ctx.beginPath();ctx.roundRect(x-half,y-12,half*2,17,4);
 ctx.fillStyle='#0a1729ed';ctx.fill();ctx.strokeStyle='#c9a56d';ctx.lineWidth=1;ctx.stroke();
 ctx.textBaseline='alphabetic';
 if(gm){
  const start=x-half+7;
  ctx.textAlign='left';ctx.font='800 11px Georgia, serif';
  ctx.shadowColor='#c77dff';ctx.shadowBlur=5+4*Math.sin(time/280);ctx.fillStyle='#d9a0ff';
  ctx.fillText('GM',start,y);ctx.fillText('GM',start,y);ctx.shadowBlur=0;
  ctx.font='600 11px Georgia, serif';ctx.fillStyle='#fff0ce';ctx.fillText(label,start+gmWidth,y);
 }else{ctx.fillStyle='#fff0ce';ctx.textAlign='center';ctx.fillText(label,x,y);}
 ctx.restore();
}

// Gdzie stoi środek wykrzyknika: dokładnie w zapisanym punkcie, czyli tam, gdzie żółta kropka w kreatorze.
// Wyjątek to wbudowane miejsca rozmów (`legacy`, bez zapisanego punktu): stoją nad NPC jak w main,
// z własnym przesunięciem `mark` albo 68 px (Laguna 91 px) nad miejscem. Kreator pokazuje tam kropkę w tym samym miejscu.
export function questMarkPosition(map,point){
 const {x,y}=point;
 if(point.mark)return {x:x+point.mark.dx,y:y+point.mark.dy};
 if(point.legacy)return {x,y:y-(map.id==='laguna'?91:68)};
 return {x,y};
}

export function drawWorldMarker(ctx,point,map,worldImage,time){
 const {x,y,kind}=point;
 // Niewidoczny punkt z kreatora (NPC, expowisko, boss…) istnieje tylko jako miejsce dla questów i walk.
 if(point.hidden===true&&kind!=='quest')return;
 if(kind==='quest'){
  const mark=questMarkPosition(map,point),mx=Math.max(12,Math.min(map.width-12,mark.x)),my=Math.max(12,Math.min(map.height-12,mark.y));
  ctx.save();ctx.translate(mx,my+Math.sin(time/260)*2);ctx.rotate(Math.PI/4);
  ctx.fillStyle='#63391e';ctx.strokeStyle='#ffc45d';ctx.lineWidth=1.5;
  ctx.fillRect(-6,-6,12,12);ctx.strokeRect(-6,-6,12,12);
  ctx.rotate(-Math.PI/4);ctx.font='bold 13px Georgia';ctx.textAlign='center';
  ctx.fillStyle='#fff2c7';ctx.fillText('!',0,4);ctx.restore();
  return;
 }
 if(kind==='portal'){
  mapSeal(ctx,x,y,25,'#89cfe7');
  const art=worldImage('assets/maps/portal-uniwersalny.png');
  const t=time/1000,pulse=.88+.09*Math.sin(t*2.1);
  ctx.save();ctx.globalAlpha=pulse;
  if(art)ctx.drawImage(art,x-29,y-66,58,72);
  else{ctx.strokeStyle='#eac979';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y-7,20,7,0,0,Math.PI*2);ctx.stroke();}
  for(let i=0;i<9;i++){
   const phase=(i*.61803398875+t*.23)%1,angle=t*1.45+i*2.39996;
   const sx=x+Math.cos(angle)*((1-phase)*11+3),sy=y-8-phase*51;
   ctx.globalAlpha=(.25+.65*Math.sin(Math.PI*phase))*pulse;
   ctx.fillStyle=i%3===0?'#a5d8ff':'#ffe7a0';ctx.beginPath();ctx.arc(sx,sy,.8+(1-phase)*.85,0,Math.PI*2);ctx.fill();
  }
  ctx.globalAlpha=.18+.12*Math.sin(t*2.5);
  ctx.strokeStyle='#d6e9ff';ctx.lineWidth=1.1;ctx.beginPath();
  for(let i=0;i<=22;i++){
   const f=i/22,angle=t*1.2+f*Math.PI*3.5;
   const sx=x+Math.cos(angle)*(12-f*7),sy=y-9-f*47;
   if(i===0)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
  }
  ctx.stroke();ctx.restore();
  if(point.label)mapBadge(ctx,point.label,x,Math.max(14,y-69));
  return;
 }
 if(kind==='pickup'){
  ctx.save();ctx.translate(x,y);ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.ellipse(0,4,13,6,0,0,Math.PI*2);ctx.fill();
  const lift=Math.sin(time/350)*2;
  const image=worldImage(point.image);
  if(image)ctx.drawImage(image,-11,-26+lift,22,22);
  else{ctx.font='18px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff1bd';ctx.fillText('📦',0,-15+lift);}
  ctx.restore();return;
 }
 const art=worldImage(point.art),width=point.width??(kind==='npc'?34:36),height=point.height??(kind==='npc'?49:36),offsetY=point.offsetY??0;
 if(kind==='npc')mapSeal(ctx,x,y,map.id==='laguna'?20:17,'#f0c579');
 if(art){
  ctx.save();ctx.translate(x,y-height/2+offsetY);ctx.rotate((point.rotation??0)*Math.PI/180);
  if(point.source)ctx.drawImage(art,...point.source,-width/2,-height/2,width,height);
  else ctx.drawImage(art,-width/2,-height/2,width,height);
  ctx.restore();
 }else if(kind==='fishing'){
  ctx.save();mapSeal(ctx,x,y,18,'#89cfe7');ctx.font='22px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('🎣',x,y-14+offsetY);ctx.restore();
 }else if(kind==='npc'){
  ctx.save();ctx.translate(Math.round(x),Math.round(y));
  ctx.fillStyle='#6b5a9d';ctx.fillRect(-8,-5,16,15);
  ctx.fillStyle='#b5a4db';ctx.fillRect(-9,-4,18,8);
  ctx.fillStyle='#222c3c';ctx.fillRect(-7,9,5,7);ctx.fillRect(3,9,5,7);
  ctx.fillStyle='#f0c4a0';ctx.fillRect(-7,-19,14,14);
  ctx.fillStyle='#c6e5e5';ctx.fillRect(-9,-22,18,6);ctx.fillRect(-7,-25,6,5);ctx.fillRect(2,-27,7,7);
  ctx.fillStyle='#222';ctx.fillRect(-4,-14,2,2);ctx.fillRect(3,-14,2,2);
  ctx.restore();
 }
 if(point.label)mapBadge(ctx,point.label,x,Math.max(14,y-(art?height-offsetY+4:kind==='mob'?28:36)));
}
