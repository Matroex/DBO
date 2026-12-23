// IDs 0–79 mirror js/world-tiles.js. 180–184 are impassable cloud banks. Keep the parity test when extending the editor.
import {creatorRectangleGeometry} from './world-creator-geometry.mjs';
export const TERRAIN_PALETTE_SIZE=200;
export const BLOCKED_TERRAIN_IDS=Object.freeze([5,6,7,8,14,15,16,17,18,19,23,28,29,32,33,34,35,42,54,55,56,57,64,65,66,67,70,71,74,180,181,182,183,184]);
const blocked=new Set(BLOCKED_TERRAIN_IDS);
export function validateCreatorTerrain(map){
 const t=map?.terrain;
 if(!t||t.version!==1||!Number.isInteger(map.sizeX)||!Number.isInteger(map.sizeY)||map.sizeX<10||map.sizeY<10||map.sizeX>100||map.sizeY>100||!Array.isArray(t.tiles)||t.tiles.length!==map.sizeX*map.sizeY||!t.tiles.every(v=>Number.isInteger(v)&&v>=0&&v<TERRAIN_PALETTE_SIZE))throw Error('invalid_creator_terrain');
 if(t.terrace&&(![t.terrace.x,t.terrace.y,t.terrace.r].every(Number.isFinite)||t.terrace.r<=0||t.terrace.r>3200))throw Error('invalid_creator_terrain');
 if(t.heights&&(!Array.isArray(t.heights)||t.heights.length!==t.tiles.length||!t.heights.every(v=>Number.isInteger(v)&&v>=0&&v<=4)))throw Error('invalid_creator_terrain');
 return t;
}
export function creatorTerrainPointBlocked(map,x,y){
 const t=validateCreatorTerrain(map);
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=map.sizeX*32||y>=map.sizeY*32)return true;
 const col=Math.floor(x/32),row=Math.floor(y/32),id=t.tiles[row*map.sizeX+col],d=t.terrace;
 if(d&&id===38&&Math.abs(Math.hypot((col+.5)*32-d.x,(row+.5)*32-d.y)-d.r)<=48)return Math.hypot(x-d.x,y-d.y)>d.r;
 return blocked.has(id);
}
export function creatorTerrainGeometry(map){
 const t=validateCreatorTerrain(map),geometry=creatorRectangleGeometry(map);
 // Horizontal runs keep the rectangle list compact. Closed rectangle edges are conservative.
 for(let y=0;y<map.sizeY;y++){
  let start=-1;
  for(let x=0;x<=map.sizeX;x++){
   const hit=x<map.sizeX&&blocked.has(t.tiles[y*map.sizeX+x]);
   if(hit&&start<0)start=x;
   if(!hit&&start>=0){geometry.blocked.push([start*32,y*32,x*32,(y+1)*32]);start=-1;}
  }
 }
 const d=t.terrace;
 const cells=[];
 if(d)for(let y=0;y<map.sizeY;y++)for(let x=0;x<map.sizeX;x++){
  if(t.tiles[y*map.sizeX+x]===38&&Math.abs(Math.hypot((x+.5)*32-d.x,(y+.5)*32-d.y)-d.r)<=48)cells.push([x*32,y*32,(x+1)*32,(y+1)*32]);
 }
 // Closed cell boundaries are conservative. Other collision layers still require audit.
 return {...geometry,complete:false,terrainImported:true,terracePending:false,...(d?{terrace:{x:d.x,y:d.y,r:d.r,cells}}:{})};
}
