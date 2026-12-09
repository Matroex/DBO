// Reuse the editor renderer and cache the expensive tile pass per map response.
let cachedMap,cachedReady,cachedLayer;
function tileLayer(map,renderer){
 const ready=renderer.readiness();
 if(cachedMap===map&&cachedReady===ready)return cachedLayer;
 cachedMap=map;cachedReady=ready;cachedLayer=null;
 if(!map.terrain&&!map.editorOverlay)return null;
 const canvas=document.createElement('canvas');canvas.width=map.width;canvas.height=map.height;
 const ctx=canvas.getContext('2d');
 if(map.terrain){if(!renderer.draw(ctx,map))return null;}
 else{
  const cells=map.editorOverlay.cells,overlay={...map,terrain:{version:1,tiles:Array(map.sizeX*map.sizeY).fill(0)}};
  for(const [key,tile] of Object.entries(cells))overlay.terrain.tiles[Number(key)]=tile;
  for(const key of Object.keys(cells)){const i=Number(key),x=i%map.sizeX,y=Math.floor(i/map.sizeX);ctx.save();ctx.beginPath();ctx.rect(x*32,y*32,32,32);ctx.clip();renderer.drawCell(ctx,overlay,x,y);ctx.restore();}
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

export function mapBadge(ctx,label,x,y){
 ctx.save();
 ctx.font='600 11px Georgia, serif';
 const half=Math.ceil(ctx.measureText(label).width/2)+7;
 ctx.beginPath();ctx.roundRect(x-half,y-12,half*2,17,4);
 ctx.fillStyle='#0a1729ed';ctx.fill();ctx.strokeStyle='#c9a56d';ctx.lineWidth=1;ctx.stroke();
 ctx.fillStyle='#fff0ce';ctx.textAlign='center';ctx.textBaseline='alphabetic';
 ctx.fillText(label,x,y);
 ctx.restore();
}

// Gdzie stoi środek wykrzyknika, jak w main (world.js: editorQuestTargets i resolveEditorQuestPoint):
// nad wierzchem wskazanego celu, a dla punktu wolnego lub celu, którego już nie ma, dokładnie w zapisanym miejscu.
// Wbudowane miejsca rozmów (`legacy`) niosą własne przesunięcie `mark`, inaczej 68 px (Laguna 91 px) nad punktem.
// Stary zapis bez typu celu (róg budynku z main) jest szukany wśród wszystkich celów, jak w main.
export function questMarkPosition(map,point){
 const {x,y,targetKind:kind}=point,at=m=>Math.hypot(m.x-x,m.y-y)<2,up=(px,py,by)=>({x:px,y:Math.max(12,py-by)});
 if(point.mark)return {x:x+point.mark.dx,y:y+point.mark.dy};
 if(kind==='free')return {x,y};
 if(!kind&&point.legacy)return up(x,y,map.id==='laguna'?91:68);
 const markers=map.markers??[],npcBox=m=>{const w=m.width??34,h=m.height??49;return {left:m.x-w/2,right:m.x+w/2,top:m.y+(m.offsetY??0)-h,bottom:m.y};};
 const resolve={
  npc(){
   const npc=markers.find(m=>m.kind==='npc'&&at(m));
   if(!npc)return null;
   if(npc.art)return up(x,npcBox(npc).top,27);
   // Znacznik bez grafiki pożycza wierzch grafiki NPC, na której leży.
   const host=markers.filter(m=>m.kind==='npc'&&m.art&&m!==npc).map(npcBox).find(b=>x>=b.left-4&&x<=b.right+4&&y>=b.top-4&&y<=b.bottom+4);
   return host?up((host.left+host.right)/2,host.top,27):up(x,y,27);
  },
  portal:()=>(map.portals??[]).some(at)?up(x,y,85):null,
  mobs:()=>{const m=markers.find(m=>m.kind==='mob'&&at(m));return m?up(x,y,m.art?99:52):null;},
  boss:()=>markers.some(m=>m.kind==='boss'&&at(m))?up(x,y,96):null,
  dungeon:()=>markers.some(m=>m.kind==='dungeon'&&at(m))?up(x,y,103):null,
  scenery(){
   const hit=(map.scenery??[]).filter(s=>x>=s.x-2&&x<=s.x+s.width+2&&y>=s.y-2&&y<=s.y+s.height+2).sort((a,b)=>a.width*a.height-b.width*b.height)[0];
   // Obiekt bez grafiki (znacznik z paska narzędzi) nie jest w danych mapy dla gracza: znacznik 27 px nad punktem.
   return hit?up(hit.x+hit.width/2,hit.y,28):kind?up(x,y,27):null;
  }
 };
 for(const k of kind?[kind]:['npc','portal','mobs','boss','dungeon','scenery']){const found=resolve[k]?.();if(found)return found;}
 return {x,y:Math.max(12,y)};
}

export function drawWorldMarker(ctx,point,map,worldImage,time){
 const {x,y,kind}=point;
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
  const art=worldImage('assets/portal-uniwersalny.png');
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
