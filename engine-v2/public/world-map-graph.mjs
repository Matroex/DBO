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
