// Legacy starter map geometry, isolated until native paint and image parity are audited.
export function lagoonGeometry(){
 return {width:1536,height:1024,complete:false,
  blocked:[[0,0,1.3*32,1024],[46.7*32,0,1536,1024],[0,0,1536,3.3*32],[0,30.2*32,1536,1024],[7*32,0,41*32,8.8*32]],
  circles:[{x:26.2*32,y:17.2*32,r:23}]};
}
// RGBA pixels must be an offline trusted 15x15 raster of the original island image.
export function islandGeometry(rgba){
 if(!rgba||rgba.length!==900||!Array.from(rgba).every(v=>Number.isInteger(v)&&v>=0&&v<=255))throw Error('invalid_island_raster');
 const blocked=[];
 const water=(x,y)=>{
  const i=(y*15+x)*4,r=rgba[i],g=rgba[i+1],b=rgba[i+2];
  return x<1||y<1||x>=14||y>=14||(b>r*1.18&&b>g*1.10&&b>90);
 };
 // The four shifted 32px rectangles overlap (18px separation), so their
 // union is one rectangle expanded by 9px. Merge consecutive blocked cells.
 for(let y=0;y<15;y++)for(let x=0;x<15;){
  if(!water(x,y)){x++;continue;}
  const start=x++;while(x<15&&water(x,y))x++;
  blocked.push([start*32-9,y*32-9,x*32+9,(y+1)*32+9]);
 }
 return {width:480,height:480,blocked,complete:false};
}
