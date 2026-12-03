// Spacer testowy po szkicu mapy: ten sam renderer, ruch i kolizje co w grze (bez serwera i NPC-ów AI).
import {drawWorldGround,drawWorldScenery,drawWorldMarker} from '/world-visual.mjs';
import '/world-renderer.mjs';
import {stepWorldDirection,validateWorldStep} from '/world-movement.mjs';
const speed=145,renderer=globalThis.DBIEditorTerrain;
const keys={ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0],ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1]};
export function startWalk(canvas,info,source){
 if(!source.geometry){info.textContent='Ta mapa nie ma geometrii kolizji.';return ()=>{};}
 const width=source.sizeX*32,height=source.sizeY*32;
 const map={...structuredClone(source),width,height,scenery:(source.scenery??[]).map(p=>({...p,rotation:p.rotation??0,layer:p.editorLayer??0}))};
 const walkable=p=>{try{validateWorldStep(map.geometry,p,p,1);return true;}catch{return false;}};
 let position=map.spawn&&walkable(map.spawn)?{x:map.spawn.x,y:map.spawn.y}:null;
 for(let y=16;!position&&y<height;y+=32)for(let x=16;!position&&x<width;x+=32)if(walkable({x,y}))position={x,y};
 if(!position){info.textContent='Brak dostępnego pola na mapie.';return ()=>{};}
 const spawnBlocked=!(map.spawn&&walkable(map.spawn));
 const images=new Map(),image=path=>{
  if(typeof path!=='string'||!path.startsWith('assets/'))return null;
  if(!images.has(path)){const i=new Image();i.src='/world-editor-art/'+path.slice(7);images.set(path,i);}
  const i=images.get(path);return i.complete&&i.naturalWidth?i:null;
 };
 const points=[...(map.npc??[]).map(p=>({...p,kind:'npc'})),...(map.portals??[]).map(p=>({...p,kind:'portal',label:p.label??p.to})),...['mobs','boss','dungeon'].filter(k=>map[k]).map(k=>({...map[k],kind:k==='mobs'?'mob':k}))];
 const held=new Set();let frame=0,last=0;
 canvas.hidden=false;canvas.width=Math.min(900,width);canvas.height=Math.min(560,height);
 const ctx=canvas.getContext('2d');
 const down=e=>{const key=keys[e.key]?e.key:keys[e.key.toLowerCase()]?e.key.toLowerCase():null;if(key){held.add(key);e.preventDefault();}};
 const up=e=>{held.delete(e.key);held.delete(e.key.toLowerCase());};
 canvas.tabIndex=0;canvas.addEventListener('keydown',down);canvas.addEventListener('keyup',up);canvas.addEventListener('blur',()=>held.clear());canvas.focus();
 function draw(time){
  const dt=Math.min(50,last?time-last:0);last=time;
  let dx=0,dy=0;for(const key of held){dx+=keys[key][0];dy+=keys[key][1];}
  dx=Math.sign(dx);dy=Math.sign(dy);
  if((dx||dy)&&dt)position=stepWorldDirection(map.geometry,position,{dx,dy},speed*dt/1000);
  const camera={x:Math.max(0,Math.min(width-canvas.width,position.x-canvas.width/2)),y:Math.max(0,Math.min(height-canvas.height,position.y-canvas.height/2))};
  ctx.save();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.translate(-camera.x,-camera.y);
  drawWorldGround(ctx,map,image,renderer,time);drawWorldScenery(ctx,map,image,renderer,time);
  for(const point of points)drawWorldMarker(ctx,point,map,image,time);
  ctx.fillStyle='#ffb347';ctx.beginPath();ctx.arc(position.x,position.y,8,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#2b1a0c';ctx.lineWidth=2;ctx.stroke();
  drawWorldScenery(ctx,map,image,renderer,time,true);ctx.restore();
  const near=points.find(p=>Math.hypot(p.x-position.x,p.y-position.y)<40);
  info.textContent='Pozycja '+Math.round(position.x)+', '+Math.round(position.y)+(near?' · przy: '+(near.label??near.kind):'')+(spawnBlocked?' · UWAGA: brak spawnu lub spawn w przeszkodzie':'')+' · WASD / strzałki';
  frame=requestAnimationFrame(draw);
 }
 frame=requestAnimationFrame(draw);
 return ()=>{cancelAnimationFrame(frame);canvas.removeEventListener('keydown',down);canvas.removeEventListener('keyup',up);canvas.hidden=true;info.textContent='';};
}
