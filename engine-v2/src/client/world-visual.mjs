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
export function drawWorldScenery(ctx,map,worldImage,renderer,time){
 for(const p of map.scenery??[]){
  const image=worldImage(p.art);
  if(image){ctx.save();ctx.translate(p.x+p.width/2,p.y+p.height/2);ctx.rotate(p.rotation*Math.PI/180);if(p.source)ctx.drawImage(image,...p.source,-p.width/2,-p.height/2,p.width,p.height);else ctx.drawImage(image,-p.width/2,-p.height/2,p.width,p.height);ctx.restore();}
  renderer.drawEffect(ctx,p.effect,p.x,p.y,p.width,p.height,time);
  if(p.effect==='fire'||p.effect==='campfire'){
   const x=p.x+p.width/2,y=p.y+p.height*.66;ctx.save();ctx.globalAlpha=.8;
   for(let i=0;i<3;i++){const flicker=.8+.2*Math.sin(time*.012+i*2);ctx.fillStyle=['#e55b23','#ffab32','#fff0a0'][i];ctx.beginPath();ctx.ellipse(x+(i-1)*p.width*.07,y-i*p.height*.04,p.width*(.15-i*.035),p.height*(.18-i*.035)*flicker,0,0,Math.PI*2);ctx.fill();}ctx.restore();
  }
 }
}
