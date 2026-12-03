// Import the explicit rectangle/edge subset only. Terrain and native paint are separate collision layers.
export function creatorRectangleGeometry(map){
 if(!map||!Number.isInteger(map.sizeX)||!Number.isInteger(map.sizeY)||map.sizeX<10||map.sizeY<10||map.sizeX>100||map.sizeY>100||!Array.isArray(map.blocked)||!Array.isArray(map.scenery))throw Error('invalid_creator_map');
 const width=map.sizeX*32,height=map.sizeY*32;
 const valid=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]<=r[2]&&r[1]<=r[3];
 const blocked=map.blocked.map(r=>{if(!valid(r))throw Error('invalid_creator_rectangle');return [...r];});
 for(const p of map.scenery){
  if(p?.edgeTile!==true||p.edgeBlock!==true)continue;
  if(![p.x,p.y,p.width,p.height].every(Number.isFinite)||p.width<=0||p.height<=0)throw Error('invalid_creator_edge');
  const r=[p.x,p.y,p.x+p.width,p.y+p.height];
  if(!valid(r))throw Error('invalid_creator_edge');
  blocked.push(r);
 }
 return {width,height,blocked,complete:false};
}
