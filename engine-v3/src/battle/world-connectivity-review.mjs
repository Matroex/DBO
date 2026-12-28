import {validateWorldStep} from './world-movement.mjs';
import {linkedPortalArrival} from './world-portal-catalog.mjs';
import {isNearWorldEncounter} from './world-encounter-geometry.mjs';

// Every discovered edge is collision checked using the runtime geometry. A missing
// sampled path is inconclusive (narrow passages can fall between grid samples).
// Work is bounded by a weighted collision-test budget, even for very dense maps.
// Mapa 200×100 to ok. 40 tys. sprawdzeń × (1 + liczba kolizji), więc budżet mapy starcza na ok. 600 prostokątów (ok. 2 s).
// shortcut: gęstsze mapy wychodzą jako inconclusive; wtedy indeks przestrzenny kolizji zamiast większego budżetu.
const STEP=32,MAX_SAMPLES=201*101,MAX_MAP_WORK=25000000,MAX_WORLD_WORK=60000000,MAX_TARGETS=1000,MAX_ISSUES=300;
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const portalId=p=>p.portalId??('xy:'+p.x+':'+p.y);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function workCost(g){
 return 1+(g.blocked?.length??0)+(g.circles?.length??0)+(g.polygons??[]).reduce((n,p)=>n+(p?.length??1),0)+(g.terrace?.cells?.length??0);
}
function sampleMap(m,worldBudget){
 const g=m.geometry;if(!g||!Number.isFinite(g.width)||!Number.isFinite(g.height)||g.width<=0||g.height<=0||!Array.isArray(g.blocked))return null;
 const cols=Math.ceil(g.width/STEP),rows=Math.ceil(g.height/STEP),size=cols*rows;
 if(size>MAX_SAMPLES)return null;
 const cost=workCost(g),budget={remaining:MAX_MAP_WORK};
 const check=(a,b)=>{
  budget.remaining-=cost;worldBudget.remaining-=cost;
  if(budget.remaining<0||worldBudget.remaining<0)throw Error('connectivity_budget');
  try{validateWorldStep(g,a,b,Math.max(1,distance(a,b)+1e-7));return true;}catch{return false;}
 };
 const pts=Array.from({length:size},(_,i)=>({x:Math.min((i%cols)*STEP+STEP/2,g.width-.001),y:Math.min(Math.floor(i/cols)*STEP+STEP/2,g.height-.001)}));
 const labels=new Int32Array(size);labels.fill(-2);
 for(let i=0;i<size;i++)if(!check(pts[i],pts[i]))labels[i]=-1;
 let components=0;
 for(let i=0;i<size;i++){
  if(labels[i]!==-2)continue;
  const queue=[i],label=components++;labels[i]=label;
  for(let q=0;q<queue.length;q++){
   const at=queue[q],x=at%cols,y=Math.floor(at/cols);
   for(const j of [x>0?at-1:-1,x<cols-1?at+1:-1,y>0?at-cols:-1,y<rows-1?at+cols:-1]){
    if(j<0||labels[j]!==-2||!check(pts[at],pts[j]))continue;
    labels[j]=label;queue.push(j);
   }
  }
 }
 const nearby=(p,r)=>{
  const out=[];
  for(let y=Math.max(0,Math.floor((p.y-r)/STEP)-1);y<=Math.min(rows-1,Math.floor((p.y+r)/STEP)+1);y++)
   for(let x=Math.max(0,Math.floor((p.x-r)/STEP)-1);x<=Math.min(cols-1,Math.floor((p.x+r)/STEP)+1);x++){
    const i=y*cols+x;if(labels[i]>=0&&distance(p,pts[i])<=r)out.push(i);
   }
  return out;
 };
 // Connect an exact arrival to nearby components via verified segments, never snap through walls.
 function exact(p){
  if(!finite(p)||!check(p,p))return new Set();
  const result=new Set();
  for(const i of nearby(p,STEP*2))if(!result.has(labels[i])&&check(p,pts[i]))result.add(labels[i]);
  return result;
 }
 function interaction(p,r,accept=q=>distance(q,p)<=r){
  if(!finite(p))return new Set();
  const result=new Set();
  for(const i of nearby(p,r))if(accept(pts[i]))result.add(labels[i]);
  // Include actual marker and ring points, to detect small interaction zones.
  const candidates=[p];
  for(const ratio of [.33,.66,.95])for(let j=0;j<8;j++){const a=j*Math.PI/4;candidates.push({x:p.x+Math.cos(a)*r*ratio,y:p.y+Math.sin(a)*r*ratio});}
  for(const q of candidates)if(accept(q))for(const label of exact(q))result.add(label);
  return result;
 }
 return {components,walkableSamples:labels.reduce((n,v)=>n+(v>=0?1:0),0),exact,interaction};
}
function arrival(source,p,dest){
 if(!dest?.geometry)return null;
 if(p.arrivalMode==='portal'){
  const target=dest.portals.find(t=>portalId(t)===p.targetPortalId);
  return linkedPortalArrival(target,{...dest.geometry,complete:true});
 }
 return p.arrivalMode==='spawn'?dest.spawn:p.destinationArrival??dest.portals.find(t=>t.to===source.id)?.arrival??dest.spawn;
}
const any=(a,b)=>[...a].some(x=>b.has(x));
export function reviewWorldConnectivity(snapshot,definitions=[],{starter=null,pendingQuests=[],pendingPickups=[]}={}){
 const maps=new Map(snapshot.maps.map(m=>[m.id,m])),indices=new Map(),mapResults=[],warnings=[],worldBudget={remaining:MAX_WORLD_WORK};
 let warningCount=0,targetsChecked=0,truncated=false;
 const warn=(code,mapId,target=null)=>{warningCount++;if(warnings.length<MAX_ISSUES)warnings.push({code,mapId,target});else truncated=true;};
 const entries=new Map(snapshot.maps.map(m=>[m.id,[]])),targets=new Map(snapshot.maps.map(m=>[m.id,[]]));
 const addTarget=(mapId,t)=>{if(targets.has(mapId))targets.get(mapId).push(t);};
 for(const m of snapshot.maps){
  if(finite(m.spawn))entries.get(m.id).push({id:'spawn',point:m.spawn});
  if(starter?.mapId===m.id)entries.get(m.id).push({id:'starter',point:starter});
  for(const p of m.portals){
   try{const a=arrival(m,p,maps.get(p.to));if(finite(a))entries.get(p.to)?.push({id:m.id+':'+portalId(p),point:a});}catch{warn('arrival_review_inconclusive',m.id,portalId(p));}
   addTarget(m.id,{id:portalId(p),point:p,radius:58,kind:'portal',accept:q=>distance(q,p)<58});
  }
  for(const [key,mode] of [['mobs','mob'],['boss','boss'],['dungeon','dungeon']]){
   const p=m[key];if(finite(p)){
    const bounds=p.interactionBounds,extent=bounds?Math.hypot(Math.max(Math.abs(bounds.left),Math.abs(bounds.right)),Math.max(Math.abs(bounds.top),Math.abs(bounds.bottom))):160;
    addTarget(m.id,{id:key,point:p,radius:Number.isFinite(extent)?Math.min(3200,extent):160,kind:'encounter',accept:q=>isNearWorldEncounter(m,{...q,mapId:m.id},mode)});
   }
  }
 }
 for(const d of definitions){
  if(d.kind==='pickup'&&finite(d.data))addTarget(d.data.mapId,{id:d.id,point:d.data,radius:42,kind:'pickup'});
  if(d.kind==='quest')for(const [i,step] of (d.data?.steps??[]).entries())if(finite(step.point))addTarget(step.mapId,{id:d.id+':'+i,point:step.point,radius:42,kind:'quest_marker'});
 }
 for(const {pickup:p} of pendingPickups)if(finite(p))addTarget(p.mapId,{id:p.id,point:p,radius:42,kind:'active_pickup'});
 for(const q of pendingQuests)for(const [i,step] of (q.steps??[]).entries())if(i>=q.stepIndex&&finite(step.point))addTarget(step.mapId,{id:q.id+':'+i,point:step.point,radius:42,kind:'active_quest_marker'});
 for(const m of snapshot.maps){
  try{
   const index=sampleMap(m,worldBudget);
   if(!index){warn('connectivity_geometry_unavailable',m.id);mapResults.push({mapId:m.id,status:'inconclusive'});continue;}
   const roots=entries.get(m.id).map(e=>({...e,components:index.exact(e.point)}));
   for(const root of roots)if(!root.components.size)warn('entry_path_not_found',m.id,root.id);
   if(!roots.length)warn('no_entry_point',m.id);
   const checked=[];
   for(const t of targets.get(m.id)){
    if(targetsChecked>=MAX_TARGETS){truncated=true;break;}targetsChecked++;
    const found=index.interaction(t.point,t.radius,t.accept);
    checked.push({...t,components:found});
    if(!found.size)warn(t.kind+'_interaction_not_found',m.id,t.id);
    else if(roots.length&&roots.some(root=>root.components.size&&!any(root.components,found)))warn(t.kind+'_path_not_found_from_entry',m.id,t.id);
   }
   indices.set(m.id,{index,roots,checked});
   mapResults.push({mapId:m.id,status:'sampled',components:index.components,walkableSamples:index.walkableSamples,entries:roots.length,targets:checked.length});
  }catch(e){if(e.message!=='connectivity_budget')throw e;warn('connectivity_budget_exhausted',m.id);mapResults.push({mapId:m.id,status:'inconclusive'});}
 }
 // Directed graph of verified portal transitions (ignores level and quest gates).
 // Connectivity is at component level, so portals on opposite sides of walls do not magically connect.
 const key=(id,c)=>JSON.stringify([id,c]),edges=new Map(),reached=new Set(),queue=[];
 const enqueue=k=>{if(!reached.has(k)){reached.add(k);queue.push(k);}};
 const edge=(a,b)=>{if(!edges.has(a))edges.set(a,new Set());edges.get(a).add(b);};
 for(const [id,{roots,checked}] of indices){
  // An exact entry connected to multiple sampled components is itself a verified bridge.
  for(const root of roots)for(const a of root.components)for(const b of root.components)edge(key(id,a),key(id,b));
  if(id===starter?.mapId)for(const root of roots.filter(r=>r.id==='starter'))for(const c of root.components)enqueue(key(id,c));
  for(const p of maps.get(id).portals){
   const source=checked.find(t=>t.kind==='portal'&&t.id===portalId(p)),dest=indices.get(p.to)?.roots.find(r=>r.id===id+':'+portalId(p));
   if(source&&dest)for(const a of source.components)for(const b of dest.components)edge(key(id,a),key(p.to,b));
  }
 }
 for(let i=0;i<queue.length;i++)for(const dest of edges.get(queue[i])??[])enqueue(dest);
 if(starter&&queue.length)for(const [id,{roots,checked}] of indices){
  if(!roots.some(r=>[...r.components].some(c=>reached.has(key(id,c)))))warn('no_sampled_portal_route_from_starter',id);
  for(const t of checked.filter(t=>['pickup','active_pickup','quest_marker','active_quest_marker'].includes(t.kind)))if(![...t.components].some(c=>reached.has(key(id,c))))warn('no_sampled_portal_route_to_'+t.kind,id,t.id);
 }
 // Quest transitions are not evaluated for eligibility, only map/marker reachability.
 return {method:'sampled_collision_paths',step:STEP,mapResults,warnings,warningCount,truncated,targetsChecked,portalReachableMaps:new Set([...reached].map(k=>JSON.parse(k)[0])).size,limitations:'Sampling can miss narrow passages. Portal routes ignore level/quest gates and quest teleports. Quest markers are advisory: current quest commands enforce map, not marker proximity.'};
}
