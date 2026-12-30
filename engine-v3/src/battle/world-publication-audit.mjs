import {isBuiltInMap} from '../character/built-in-maps.mjs';
import {readPendingPickupPromises,hasPickupInteraction} from '../content/pending-pickup-promises.mjs';
import {reviewStoryProgression} from './world-story-review.mjs';
import {reviewWorldConnectivity} from './world-connectivity-review.mjs';
import {starterWorldPosition} from './world-starter-position.mjs';
import {validateWorldStep} from './world-movement.mjs';
import {reviewWorldGeometry} from './world-geometry-review.mjs';

// Odwołania mapa ↔ treść: zależą tylko od snapshotu i definicji, nie od danych graczy ani geometrii.
function referenceIssues(snapshot,maps,definitions){
 const issues=[],issue=(code,mapId,target=null)=>issues.push({code,mapId,target});
 const quests=new Map(definitions.filter(d=>d.kind==='quest').map(d=>[d.id,d.data]));
 const enemies=new Map(definitions.filter(d=>d.kind==='enemy').map(d=>[d.id,d.data]));
 const point=(mapId,p,id)=>{
  const m=maps.get(mapId);
  if(!m){issue('content_map_missing',mapId,id);return;}
  if(p&&(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>=m.sizeX*32||p.y>=m.sizeY*32))issue('content_point_outside',mapId,id);
 };
 for(const d of definitions){
  const x=d.data??{};
  if(d.kind==='quest'){
   point(x.mapId,null,d.id);
   for(const [i,step] of (x.steps??[]).entries()){
    point(step.mapId,step.point,d.id+':'+i);
    if(step.teleport)point(step.teleport.mapId,step.teleport,d.id+':'+i);
   }
  }else if(d.kind==='pickup')point(x.mapId,x,d.id);
  else if(d.kind==='enemy'&&['mob','boss'].includes(x.mode))point(x.mapId,null,d.id);
 }
 for(const m of snapshot.maps){
  for(const p of m.portals){
   if(p.requiredQuestId){
    const q=quests.get(p.requiredQuestId);
    if(!q||p.requiredQuestStep!==undefined&&p.requiredQuestStep>(q.steps?.length??0))issue('portal_quest_missing',m.id,p.requiredQuestId);
   }
  }
  for(const n of m.npc??[])if(n.questId&&!quests.has(n.questId))issue('npc_quest_missing',m.id,n.questId);
  for(const kind of ['mobs','boss'])for(const id of m[kind]?.encounterIds??[]){
   const e=enemies.get(id);
   if(!e||e.mapId!==m.id||e.mode!==(kind==='mobs'?'mob':'boss'))issue('encounter_missing',m.id,id);
  }
 }
 return issues;
}
// Review the candidate map set against live locations and published definitions.
// Reports contain only map and definition identities, never player/account data.
export function reviewWorldDependencies(snapshot,locations,definitions,{starter=null,pendingQuests=[],pendingPickups=[],approvedMapIds=null,previouslyApprovedMapIds=[],geometry=reviewWorldGeometry(snapshot)}={}){
 const maps=new Map(snapshot.maps.map(m=>[m.id,m]));
 const issues=[],occupied=new Map(),approved=approvedMapIds===null?null:new Set(approvedMapIds);
 const issue=(code,mapId,target=null)=>issues.push({code,mapId,target});
 for(const loc of locations){
  const m=maps.get(loc.map_id);
  let code=null;
  if(!m)code='occupied_map_missing';
  else if(approved&&!approved.has(loc.map_id))code='occupied_map_unapproved';
  else if(loc.position_x!=null&&loc.position_y!=null){
   try{const p={x:Number(loc.position_x),y:Number(loc.position_y)};validateWorldStep(m.geometry,p,p,1);}
   catch{code='occupied_position_blocked';}
  }
  if(code){const key=JSON.stringify([code,loc.map_id]);occupied.set(key,(occupied.get(key)??0)+1);}
 }
 for(const [key,affected] of occupied){const [code,mapId]=JSON.parse(key);issues.push({code,mapId,target:null,affected});}
 // Starter placement is independent of whether the database currently has players.
 const walkable=(map,p)=>{try{validateWorldStep(map?.geometry,p,p,1);return true;}catch{return false;}};
 if(starter&&!walkable(maps.get(starter.mapId),starter))issue('starter_position_blocked',starter.mapId);
 if(approved){
  if(starter&&!approved.has(starter.mapId))issue('starter_map_unapproved',starter.mapId);
  for(const id of previouslyApprovedMapIds)if(!approved.has(id))issue('active_map_regression',id);
 }
 // Active quests retain their original revision even after content publication.
 // Only remaining stages matter; never report character identities.
 for(const q of pendingQuests){
  if(!Array.isArray(q.steps)){issue('active_quest_definition_missing',null,q.id);continue;}
  for(const [i,step] of q.steps.entries()){
   if(i<q.stepIndex)continue;
   if(!maps.has(step.mapId))issue('active_quest_map_missing',step.mapId,q.id+':'+i);
   else if(approved&&!approved.has(step.mapId))issue('active_quest_map_unapproved',step.mapId,q.id+':'+i);
   if(step.teleport){
    const m=maps.get(step.teleport.mapId);
    if(!walkable(m,m?.spawn))issue('active_quest_arrival_blocked',step.teleport.mapId,q.id+':'+i);
    else if(approved&&!approved.has(step.teleport.mapId))issue('active_quest_arrival_unapproved',step.teleport.mapId,q.id+':'+i);
   }
  }
 }
 for(const {pickup:p,affected} of pendingPickups){
  const m=maps.get(p.mapId);
  let code=null;
  if(!m)code='active_pickup_map_missing';
  else if(approved&&!approved.has(p.mapId))code='active_pickup_map_unapproved';
  else if(p.x<0||p.y<0||p.x>=m.sizeX*32||p.y>=m.sizeY*32)code='active_pickup_outside_map';
  else if(!hasPickupInteraction(m.geometry,p))code='active_pickup_interaction_blocked';
  if(code)issues.push({code,mapId:p.mapId,target:p.id,affected:Number(affected)});
 }
 issues.push(...referenceIssues(snapshot,maps,definitions));
 return {ok:geometry.ok&&issues.length===0,maps:geometry.maps,issues,publicationBlocked:issues.some(i=>i.code.startsWith('occupied_')||i.code.startsWith('active_quest_')||i.code.startsWith('active_pickup_')||i.code.startsWith('starter_')||i.code==='active_map_regression')};
}
// Mapy wbudowane w kod nie należą do edytora: postacie i potwory na nich nie blokują publikacji.
const readPublishedDefinitions=async c=>(await c.query("SELECT d.kind,d.definition_id AS id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id AND r.status='published' WHERE d.kind IN ('quest','enemy','pickup') ORDER BY d.kind,d.definition_id")).rows
 .filter(d=>!(d.kind==='enemy'&&isBuiltInMap(d.data?.mapId)));
export const auditWorldReferences=async(c,snapshot)=>referenceIssues(snapshot,new Map(snapshot.maps.map(m=>[m.id,m])),await readPublishedDefinitions(c));
export async function auditWorldDependencies(c,snapshot,{checkConnectivity=false,...activation}=/** @type {any} */({})){
 const {rows:locations}=await c.query('SELECT map_id,position_x,position_y FROM character_world_location');
 const own=await readPublishedDefinitions(c);
 const {rows:pending}=await c.query(`SELECT p.quest_id AS id,p.revision_id,min(p.step_index) AS step_index,d.data
 FROM character_quest_progress p LEFT JOIN content_definitions d ON d.revision_id=p.revision_id AND d.kind='quest' AND d.definition_id=p.quest_id
 WHERE NOT p.completed GROUP BY p.quest_id,p.revision_id,d.data ORDER BY p.quest_id,p.revision_id`);
 const options={...activation,pendingPickups:await readPendingPickupPromises(c),starter:starterWorldPosition,pendingQuests:pending.map(q=>({id:q.id,stepIndex:Number(q.step_index),steps:q.data?.steps}))};
 const report=reviewWorldDependencies(snapshot,locations.filter(l=>!isBuiltInMap(l.map_id)),own,options);
 return checkConnectivity?{...report,connectivity:reviewWorldConnectivity(snapshot,own,options),story:reviewStoryProgression(snapshot.maps,own,{starterMapId:starterWorldPosition.mapId})}:report;
}
