// Internal geometry foundation. All map geometry and step limits must come from trusted server content.
const finitePoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
function rectangle(r){
 if(!Array.isArray(r)||r.length!==4||!r.every(Number.isFinite)||r[0]>r[2]||r[1]>r[3])throw Error('invalid_world_geometry');
 return r;
}
function intersects(a,b,r){
 let lo=0,hi=1;
 for(const [axis,min,max] of [['x',r[0],r[2]],['y',r[1],r[3]]]){
  const d=b[axis]-a[axis];
  if(d===0){if(a[axis]<min||a[axis]>max)return false;continue;}
  const t1=(min-a[axis])/d,t2=(max-a[axis])/d;
  lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
  if(lo>hi)return false;
 }
 return true;
}
export function validateWorldStep(map,from,to,maxDistance){
 if(!map||!Number.isFinite(map.width)||!Number.isFinite(map.height)||map.width<=0||map.height<=0||!Array.isArray(map.blocked)||!Number.isFinite(maxDistance)||maxDistance<=0)throw Error('invalid_world_geometry');
 const blocked=map.blocked.map(rectangle);
 const inside=p=>finitePoint(p)&&p.x>=0&&p.y>=0&&p.x<map.width&&p.y<map.height;
 if(!inside(from)||!inside(to))throw Error('invalid_world_position');
 if(Math.hypot(to.x-from.x,to.y-from.y)>maxDistance)throw Error('world_step_too_far');
 if(blocked.some(r=>intersects(from,to,r)))throw Error('world_path_blocked');
 return {x:to.x,y:to.y};
}
