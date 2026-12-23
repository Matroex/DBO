import {validateCreatorTerrain,TERRAIN_PALETTE_SIZE} from './world-terrain-geometry.mjs';
const safeArt=p=>typeof p==='string'&&/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(png|webp|jpe?g|gif)$/i.test(p)?p:null;
const effects=new Set(['fire','campfire','smoke','fireflies','ripple','waterfall']);
export function projectWorldVisual(map){
 const sizeX=map.sizeX,sizeY=map.sizeY;
 let terrain=null;
 if(map.terrain){const t=validateCreatorTerrain(map);terrain={version:1,tiles:t.tiles,...(t.heights?{heights:t.heights}:{}),...(t.terrace?{terrace:{x:t.terrace.x,y:t.terrace.y,r:t.terrace.r}}:{}),...(t.visual?{visual:t.visual}:{})};}
 const cells=map.editorOverlay?.version===1&&map.editorOverlay.cells;
 const editorOverlay=!terrain&&cells&&Number.isInteger(sizeX)&&Number.isInteger(sizeY)?{version:1,cells:Object.fromEntries(Object.entries(cells).filter(([k,v])=>/^\d+$/.test(k)&&Number(k)<sizeX*sizeY&&Number.isInteger(v)&&v>=0&&v<TERRAIN_PALETTE_SIZE))}:null;
 const scenery=(map.scenery??[]).flatMap(p=>{
  const art=safeArt(p.art)??(map.id==='armyBase'&&['walls.png','hq.png'].includes(p.file)?'assets/world/army/'+p.file:null);
  if(![p.x,p.y,p.width,p.height].every(Number.isFinite)||p.width<=0||p.height<=0||p.width>3200||p.height>3200||!art)return [];
  return [{x:p.x,y:p.y,width:p.width,height:p.height,art,rotation:Number.isFinite(p.rotation)?p.rotation:0,layer:Number.isInteger(p.editorLayer)?p.editorLayer:0,effect:effects.has(p.effect)?p.effect:null,...(Array.isArray(p.source)&&p.source.length===4&&p.source.every(Number.isFinite)?{source:p.source}:{})}];
 }).sort((a,b)=>a.layer-b.layer);
 return {sizeX,sizeY,terrain,editorOverlay,scenery};
}
