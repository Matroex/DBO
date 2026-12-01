// Conservative step intent; server checks elapsed time, speed, boundaries and collision.
export function movementTarget(position,map,keys,distance=8){
 if(!position||!map?.geometryApproved||position.mapId!==map.id||![position.x,position.y,map.width,map.height,distance].every(Number.isFinite)||map.width<=0||map.height<=0||distance<=0)return null;
 const dx=Number(keys.has('right'))-Number(keys.has('left')),dy=Number(keys.has('down'))-Number(keys.has('up'));
 const length=Math.hypot(dx,dy);if(!length)return null;
 const x=Math.max(0,Math.min(map.width-0.001,position.x+dx*distance/length));
 const y=Math.max(0,Math.min(map.height-0.001,position.y+dy*distance/length));
 return x===position.x&&y===position.y?null:{x,y};
}

export function nearbyPortals(position,map,radius=58){
 if(!position||!map?.geometryApproved||position.mapId!==map.id||![position.x,position.y,radius].every(Number.isFinite)||radius<=0)return [];
 return (map.portals??[]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.hypot(position.x-p.x,position.y-p.y)<radius);
}
// Quest markers are presentation only. Only currently available stages from
// the server catalog are exposed, with explicit editor positions taking priority.
export function questMapMarkers(world){
 const map=world?.map;
 if(!map||![map.width,map.height].every(n=>Number.isFinite(n)&&n>0))return [];
 const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<map.width&&p.y<map.height;
 return (world.catalog??[]).flatMap(q=>{
  if(q.mapId!==undefined&&q.mapId!==map.id)return [];
  const fallback=(map.markers??[]).find(m=>m.kind==='npc'&&m.questId===q.id);
  const p=q.point??fallback;
  if(!valid(p))return [];
  return [{kind:'quest',questId:q.id,x:p.x,y:p.y,label:p.label||q.name,...(p.targetKind?{targetKind:p.targetKind}:{}),started:q.started===true,ready:q.requirementReady===true}];
 });
}
export function mapMarkers(world){
 const map=world?.map;
 if(!map||![map.width,map.height].every(n=>Number.isFinite(n)&&n>0))return [];
 const points=[...(map.portals??[]).map(p=>({...p,kind:'portal',label:p.to})),...(world.pickups??[]).filter(p=>p.mapId===map.id).map(p=>({...p,kind:'pickup',label:p.name})),...questMapMarkers(world),...(world.position?.mapId===map.id?[{...world.position,kind:'player',label:'Postać'}]:[])];
 return points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<map.width&&p.y<map.height);
}

// Derive a conservative intent from the same server-provided speed and capped time window.
export function movementDistance(policy,elapsedMs){
 if(!Number.isFinite(elapsedMs)||elapsedMs<=0)return 0;
 if(!policy)return 8;
 const {pixelsPerSecond,maxElapsedMs}=policy;
 if(!Number.isFinite(pixelsPerSecond)||pixelsPerSecond<=0||!Number.isFinite(maxElapsedMs)||maxElapsedMs<=0)return 0;
 return pixelsPerSecond*Math.min(elapsedMs,maxElapsedMs)/1000*.9;
}

// Camera is presentation only: the authoritative coordinates never change.
export function worldCamera(map,position,width,height,pixelRatio=1){
 if(!map||![map.width,map.height,width,height,pixelRatio].every(n=>Number.isFinite(n)&&n>0))return null;
 const fit=Math.min(width/map.width,height/map.height);
 const scale=map.id==='stadium'?fit:map.terrain?Math.max(fit,pixelRatio):pixelRatio;
 const axis=(length,viewport,center)=>length*scale<=viewport?(viewport-length*scale)/2:Math.max(viewport-length*scale,Math.min(0,viewport/2-center*scale));
 const p=position?.mapId===map.id?position:null;
 return {scale,ox:axis(map.width,width,Number.isFinite(p?.x)?p.x:map.width/2),oy:axis(map.height,height,Number.isFinite(p?.y)?p.y:map.height/2),mapId:map.id};
}
export function spriteDirection(previous,next,fallback=0){
 if(!previous||!next||previous.mapId!==next.mapId)return fallback;
 const dx=next.x-previous.x,dy=next.y-previous.y;
 if(!dx&&!dy)return fallback;
 return Math.abs(dx)>Math.abs(dy)?(dx>0?3:2):(dy>0?0:1);
}

export function worldInteraction({quests=[],portals=[],pickups=[],station=null},skipPickups=false){
 const marked=!skipPickups&&quests.find(q=>['portal','boss','dungeon'].includes(q.targetKind));
 if(marked)return {kind:'quest',target:marked};
 if(portals.length)return {kind:'portal',target:portals[0]};
 if(station?.kind==='dungeon'||station?.kind==='boss')return {kind:station.kind,target:station};
 if(!skipPickups&&pickups.length)return {kind:'pickup',target:pickups[0]};
 return quests.length?{kind:'quest',target:quests[0]}:null;
}
export function isQuestShortcut(event,{allowShift=false}={}){
 return typeof event?.key==='string'&&event.key.toLowerCase()==='e'&&!event.repeat&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&(allowShift||!event.shiftKey)&&!event.target?.closest?.('input,select,textarea,[contenteditable],dialog');
}
