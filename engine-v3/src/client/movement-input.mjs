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
  return [{kind:'quest',questId:q.id,x:p.x,y:p.y,label:p.label||q.name,...(p.targetKind?{targetKind:p.targetKind}:{}),...(p.mark?{mark:p.mark}:{}),...(p.range!==undefined?{legacy:true}:{}),started:q.started===true,ready:q.requirementReady===true}];
 });
}
// Zasięg rozmowy jak w main (world.js): 60 px od punktu z edytora, 70 px przy NPC Laguny, 55 px przy pozostałych.
export function questsInRange(world){
 const p=world?.position,mapId=world?.map?.id;
 if(!p||p.mapId!==mapId)return [];
 return questMapMarkers(world)
  .map(q=>({...q,mapId,range:(p=>p?p.range??60:mapId==='laguna'?70:55)(world.catalog.find(c=>c.id===q.questId).point),distance:Math.hypot(q.x-p.x,q.y-p.y)}))
  .filter(q=>q.distance<q.range).sort((a,b)=>a.distance-b.distance);
}
// Otwarte okno rozmowy zostaje, póki gracz stoi przy wykrzykniku: gdy po zmianie etapu znacznik się przeniesie, trzeba do niego dojść.
// Miejsce rozpoczęcia rozmowy liczy się tylko, gdy zadanie nie ma już żadnego znacznika.
export function talkAnchor(world,anchor){
 const p=world?.position;
 if(!anchor||!p||!world.map)return anchor;
 const near=questsInRange(world).find(q=>q.questId===anchor.questId);
 if(near)return near;
 if(questMapMarkers(world).some(q=>q.questId===anchor.questId))return null;
 return anchor.mapId===world.map.id&&p.mapId===anchor.mapId&&Math.hypot(anchor.x-p.x,anchor.y-p.y)<anchor.range?anchor:null;
}
export function mapMarkers(world){
 const map=world?.map;
 if(!map||![map.width,map.height].every(n=>Number.isFinite(n)&&n>0))return [];
 const points=[...(map.portals??[]).map(p=>({...p,kind:'portal'})),...(world.pickups??[]).filter(p=>p.mapId===map.id).map(p=>({...p,kind:'pickup'})),...questMapMarkers(world),...(world.position?.mapId===map.id?[{...world.position,kind:'player',label:'Postać'}]:[])];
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

// Handlarz, kowal i łowca: ten sam zasięg rozmowy co przy wykrzykniku.
export function tradersInRange(world){
 const p=world?.position,map=world?.map;
 if(!p||p.mapId!==map?.id)return [];
 return (map.markers??[]).filter(m=>m.kind==='npc'&&(m.traderId||m.smithId||m.hunterId||m.keeperId||m.fisher||m.markTraderId||m.elderKai))
  .map(m=>({...m,mapId:map.id,distance:Math.hypot(m.x-p.x,m.y-p.y)}))
  .filter(m=>m.distance<60).sort((a,b)=>a.distance-b.distance);
}
export function worldInteraction({quests=[],portals=[],pickups=[],traders=[],station=null},skipPickups=false){
 const marked=!skipPickups&&quests.find(q=>['portal','boss','dungeon'].includes(q.targetKind));
 if(marked)return {kind:'quest',target:marked};
 if(portals.length)return {kind:'portal',target:portals[0]};
 if(station?.kind==='dungeon'||station?.kind==='boss')return {kind:station.kind,target:station};
 if(!skipPickups&&pickups.length)return {kind:'pickup',target:pickups[0]};
 // Handlarz przed questem: jego rozmowa ma też przycisk „Misja”.
 if(traders.length)return {kind:'trader',target:traders[0]};
 return quests.length?{kind:'quest',target:quests[0]}:null;
}
export function isQuestShortcut(event,{allowShift=false}={}){
 return typeof event?.key==='string'&&event.key.toLowerCase()==='e'&&!event.repeat&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&(allowShift||!event.shiftKey)&&!event.target?.closest?.('input,select,textarea,[contenteditable],dialog');
}

// Inni gracze: serwer podaje ich pozycje co 1-4 sekundy, więc między odczytami prowadzimy ich płynnie
// od miejsca, w którym są teraz narysowani, do nowego. Duży przeskok (portal) jest natychmiastowy.
export function peerPosition(track,now){
 const t=Math.min(1,Math.max(0,(now-track.start)/track.duration));
 return {x:track.from.x+(track.to.x-track.from.x)*t,y:track.from.y+(track.to.y-track.from.y)*t,facing:track.facing,moving:t<1&&(track.from.x!==track.to.x||track.from.y!==track.to.y)};
}
export function trackPeers(tracks,peers,now){
 return new Map(peers.map(p=>{
  const old=tracks.get(p.id),to={x:p.x,y:p.y};
  const shown=old?peerPosition(old,now):null;
  // Próg skoku rośnie z przerwą od poprzedniego odczytu: po 4 s spoczynku zwykły marsz to kilkaset pikseli.
  const from=shown&&Math.hypot(to.x-shown.x,to.y-shown.y)<=Math.max(300,(now-old.start)*.3)?{x:shown.x,y:shown.y}:to;
  const duration=old?Math.min(2200,Math.max(250,now-old.start)):1;
  return [p.id,{from,to,start:now,duration,facing:spriteDirection(from,to,old?.facing??0)}];
 }));
}

// Obecność na mapie: gdy od kilku odczytów nikt się nie ruszył (ani my), pytamy rzadziej. Odstępy w ms.
// Ten odczyt to też nasz heartbeat: idle musi zostać wyraźnie poniżej progów obecności w src/battle/world-presence.mjs.
export const presencePoll=Object.freeze({near:1000,alone:2500,idle:4000,quietReads:5});
export function presencePace(){
 let own='',seen='',quiet=0,sentAt=-Infinity;
 return {
  due(position,now,peersNear){
   const here=position?[position.mapId,position.x,position.y].join():'';
   if(here!==own){own=here;quiet=0;}
   return now-sentAt>=(quiet>=presencePoll.quietReads?presencePoll.idle:peersNear?presencePoll.near:presencePoll.alone);
  },
  sent(now){sentAt=now;},
  // data=null: odczyt się nie udał. World Boss na mapie chodzi albo traci HP, więc wtedy nie zwalniamy.
  read(data){
   const others=data?JSON.stringify([data.peers.map(p=>[p.id,p.x,p.y]),(data.registry??[]).map(e=>[e.id,e.online,e.war===true])]):'';
   const boss=Boolean(data?.bosses?.length||data?.groupBosses?.length);
   quiet=data&&!boss&&others===seen?quiet+1:0;seen=others;
  }
 };
}

// Krok z klawiszy. Czas liczymy od ostatniego kroku potwierdzonego przez serwer (position_at rusza tylko po ruchu).
// Przy ścianie serwer i tak by nie ruszył, więc wysyłamy tylko kontrolne żądanie co wallProbeMs,
// żeby dostać pozycję zmienioną po stronie serwera. null = tym razem nic nie wysyłaj.
export const wallProbeMs=2000;
export function walkPace(){
 let movedAt=0,sentAt=-Infinity;
 return {
  next(now,from,policy,interval,stepTo){
   const since=now-movedAt,stepMs=Math.min(policy?.maxElapsedMs??interval,since>600?policy?.tapMs??since:since);
   const predicted=stepTo?.(stepMs)??null;
   const stationary=predicted&&predicted.x===from.x&&predicted.y===from.y;
   if(stationary&&now-sentAt<wallProbeMs)return null;
   sentAt=now;
   return {stepMs,predicted,at:now};
  },
  // Wynik z serwera: nieudany krok nie przesuwa zegara, a ruch wbrew przewidywanej ścianie
  // zdejmuje czekanie na kontrolne żądanie, żeby klient dogonił nową geometrię.
  settled(step,from,position){
   if(!position||(position.x===from.x&&position.y===from.y))return;
   movedAt=step.at;
   if(step.predicted&&step.predicted.x===from.x&&step.predicted.y===from.y)sentAt=step.at-wallProbeMs;
  }
 };
}
