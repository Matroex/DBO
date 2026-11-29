// Conservative step intent; server checks elapsed time, speed, boundaries and collision.
export function movementTarget(position,map,keys,distance=8){
 if(!position||!map?.geometryApproved||position.mapId!==map.id||![position.x,position.y,map.width,map.height,distance].every(Number.isFinite)||map.width<=0||map.height<=0||distance<=0)return null;
 const dx=Number(keys.has('right'))-Number(keys.has('left')),dy=Number(keys.has('down'))-Number(keys.has('up'));
 const length=Math.hypot(dx,dy);if(!length)return null;
 const x=Math.max(0,Math.min(map.width-0.001,position.x+dx*distance/length));
 const y=Math.max(0,Math.min(map.height-0.001,position.y+dy*distance/length));
 return x===position.x&&y===position.y?null:{x,y};
}
