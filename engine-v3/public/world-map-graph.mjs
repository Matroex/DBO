// Pure graph analysis: directed portal links, weak components and reachability.
export function analyzeMapGraph(maps,startId){
 const ids=new Set(maps.map(m=>m.id)),out=new Map(maps.map(m=>[m.id,new Set()])),incoming=new Map(maps.map(m=>[m.id,new Set()]));
 const links=[],missing=[];
 for(const m of maps)for(const p of m.portals??[]){
  const link={from:m.id,to:p.to,portalId:p.portalId||('xy:'+p.x+':'+p.y),gated:p.requiredLevel!==undefined||p.requiredQuestId!==undefined};
  if(!ids.has(p.to)){missing.push(link);continue;}
  links.push(link);out.get(m.id).add(p.to);incoming.get(p.to).add(m.id);
 }
 const walk=(start,neighbors)=>{const seen=new Set(),queue=[start];for(let i=0;i<queue.length;i++){const id=queue[i];if(seen.has(id))continue;seen.add(id);for(const next of neighbors(id))if(!seen.has(next))queue.push(next);}return seen;};
 const remaining=new Set(ids),components=[];
 while(remaining.size){const first=remaining.values().next().value;const group=[...walk(first,id=>[...out.get(id),...incoming.get(id)])];group.forEach(id=>remaining.delete(id));components.push(group);}
 const reachable=ids.has(startId)?walk(startId,id=>out.get(id)):new Set();
 const returnable=ids.has(startId)?walk(startId,id=>incoming.get(id)):new Set();
 return {links:links.map(l=>({...l,bidirectional:out.get(l.to).has(l.from)})),missing,components,isolated:[...ids].filter(id=>!out.get(id).size&&!incoming.get(id).size),unreachable:[...ids].filter(id=>!reachable.has(id)),noReturn:[...reachable].filter(id=>!returnable.has(id))};
}

export function linkReturnPortal(maps,{sourceId,portalId,targetPortalId,x,y,newId}){
 const next=structuredClone(maps),source=next.find(m=>m.id===sourceId);
 const key=p=>p.portalId||('xy:'+p.x+':'+p.y);
 const portal=source?.portals?.find(p=>key(p)===portalId);
 const dest=next.find(m=>m.id===portal?.to);
 if(!portal||!dest||dest===source)throw Error('Nieprawidłowe połączenie.');
 let back;
 if(targetPortalId){
  back=dest.portals.find(p=>key(p)===targetPortalId);
  if(!back||back.to!==sourceId)throw Error('Portal powrotny musi prowadzić do mapy źródłowej.');
 }else{
  if(![x,y].every(Number.isFinite)||x<0||y<0||x>=dest.sizeX*32||y>=dest.sizeY*32)throw Error('Punkt portalu poza mapą.');
  if(typeof newId!=='string'||!newId||dest.portals.some(p=>key(p)===newId||Math.hypot(p.x-x,p.y-y)<1))throw Error('Portal już istnieje w tym miejscu.');
  back={portalId:newId,x,y,to:sourceId};dest.portals.push(back);
 }
 // Reject conflicting inbound references and existing links instead of silently
 // orphaning a third portal. A repeated request for the same pair is safe.
 for(const [owner,p,targetOwner,target] of [[source,portal,dest,back],[dest,back,source,portal]]){
  if(p.arrivalMode==='portal'&&p.targetPortalId!==key(target))throw Error('Portal posiada inne powiązanie. Najpierw je usuń.');
  for(const m of next)for(const q of m.portals??[]){
   if(q===target&&m===targetOwner)continue;
   if(q.to===owner.id&&q.arrivalMode==='portal'&&q.targetPortalId===key(p))throw Error('Inny portal już wskazuje to połączenie.');
  }
 }
 for(const [p,target] of [[portal,back],[back,portal]]){
  p.arrivalMode='portal';p.targetPortalId=key(target);delete p.destinationArrival;
 }
 for(const m of [source,dest])if(m.geometry)m.geometry.complete=false;
 return next;
}
