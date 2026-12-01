// Internal geometry foundation. All map geometry and step limits must come from trusted server content.
const finitePoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
function rectangle(r){
 if(!Array.isArray(r)||r.length!==4||!r.every(Number.isFinite)||r[0]>r[2]||r[1]>r[3])throw Error('invalid_world_geometry');
 return r;
}
function clipSegment(a,b,r){
 let lo=0,hi=1;
 for(const [axis,min,max] of [['x',r[0],r[2]],['y',r[1],r[3]]]){
  const d=b[axis]-a[axis];
  if(d===0){if(a[axis]<min||a[axis]>max)return null;continue;}
  const t1=(min-a[axis])/d,t2=(max-a[axis])/d;
  lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
  if(lo>hi)return null;
 }
 return [lo,hi];
}
function intersects(a,b,r){return clipSegment(a,b,r)!==null;}
function terraceBlocked(a,b,t){
 if(!t||![t.x,t.y,t.r].every(Number.isFinite)||t.r<=0||!Array.isArray(t.cells))throw Error('invalid_world_geometry');
 for(const cell of t.cells){
  const interval=clipSegment(a,b,rectangle(cell));if(!interval)continue;
  // Squared distance to the center is convex along a segment; its maximum is at a clipped endpoint.
  for(const u of interval){const x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u;if(Math.hypot(x-t.x,y-t.y)>t.r)return true;}
 }
 return false;
}
function circleBlocked(a,b,c){
 if(!c||![c.x,c.y,c.r].every(Number.isFinite)||c.r<=0)throw Error('invalid_world_geometry');
 const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;
 const t=length?Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/length)):0;
 const distance=Math.hypot(a.x+t*dx-c.x,a.y+t*dy-c.y);
 return c.closed===true?distance<=c.r:distance<c.r;
}
// Clip against the half-planes of a trusted convex polygon (counterclockwise or clockwise).
function polygonBlocked(a,b,p){
 if(!Array.isArray(p)||p.length<3||p.some(v=>!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite)))throw Error('invalid_world_geometry');
 const area=p.reduce((sum,v,i)=>{const w=p[(i+1)%p.length];return sum+v[0]*w[1]-v[1]*w[0];},0);
 if(!area)throw Error('invalid_world_geometry');
 const sign=Math.sign(area);let lo=0,hi=1;
 for(let i=0;i<p.length;i++){
  const v=p[i],w=p[(i+1)%p.length],ex=w[0]-v[0],ey=w[1]-v[1];
  const start=sign*(ex*(a.y-v[1])-ey*(a.x-v[0]));
  const delta=sign*(ex*(b.y-a.y)-ey*(b.x-a.x));
  if(delta===0){if(start<0)return false;continue;}
  const t=-start/delta;
  if(delta>0)lo=Math.max(lo,t);else hi=Math.min(hi,t);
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
 if((map.polygons??[]).some(p=>polygonBlocked(from,to,p))||(map.circles??[]).some(c=>circleBlocked(from,to,c))||blocked.some(r=>intersects(from,to,r))||(map.terrace&&terraceBlocked(from,to,map.terrace)))throw Error('world_path_blocked');
 return {x:to.x,y:to.y};
}

export function validWorldDirection({dx,dy}={}){
 return [-1,0,1].includes(dx)&&[-1,0,1].includes(dy)&&(dx!==0||dy!==0);
}

// Match the original axis order while validating the entire path on each axis.
export function stepWorldDirection(map,from,direction,maxDistance){
 if(!validWorldDirection(direction))throw Error('invalid_request');
 const {dx,dy}=direction,step=maxDistance/Math.hypot(dx,dy);
 let position=from;
 for(const [axis,delta] of [['x',dx],['y',dy]]){
  if(delta===0)continue;
  const target={...position,[axis]:position[axis]+delta*step};
  try{position=validateWorldStep(map,position,target,maxDistance+1e-9);}
  catch(error){
   if(error.message!=='world_path_blocked'&&error.message!=='invalid_world_position')throw error;
  }
 }
 return position;
}
