import {loadWorldEnemy} from './world-enemy.mjs';
// Legacy lists 15 slots repeating the map's configured enemy variants, max three selected.
export function parseWorldGroup(id){
 if(typeof id!=='string')throw Error('Invalid encounter');
 const m=/^([a-z0-9_-]+):group:([0-9]+(?:,[0-9]+){0,2})$/.exec(id);
 if(!m){if(id.includes(':group:'))throw Error('Invalid encounter group');return null;}
 const slots=m[2].split(',').map(Number);
 if(slots.some(n=>!Number.isSafeInteger(n)||n<0||n>=15)||new Set(slots).size!==slots.length)throw Error('Invalid encounter group');
 return {map:m[1],slots};
}
export async function loadWorldGroup(c,revisionId,id,{loadMap,playerLevel=null}={}){
 const group=parseWorldGroup(id);
 if(!group){
  const enemy=await loadWorldEnemy(c,revisionId,id,playerLevel);
  if(loadMap){
   const map=await loadMap(c,enemy.mapId),marker=enemy.mode==='boss'?map?.boss:map?.mobs;
   if(!marker||(marker.encounterIds!==undefined&&!marker.encounterIds.includes(enemy.id)))throw Error('encounter_access_denied');
  }
  return [{enemy,slot:0}];
 }
 const {rows}=await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='enemy' AND data->>'mode'='mob' AND lower(data->>'mapId')=$2",[revisionId,group.map]);
 const variants=rows.filter(r=>r.definition_id.startsWith(group.map+':mob:')).sort((a,b)=>a.data.variant-b.data.variant);
 if(!variants.length||variants.some((r,i)=>r.data.variant!==i+1))throw Error('Invalid map mob catalog');
 let keys=variants.map(r=>r.definition_id);
 if(loadMap){
  const map=await loadMap(c,variants[0].data.mapId);
  if(!map?.mobs)throw Error('encounter_access_denied');
  const bound=map.mobs.encounterIds;
  if(bound!==undefined){
   if(!Array.isArray(bound)||!bound.length||bound.length>3||new Set(bound).size!==bound.length||bound.some(id=>!keys.includes(id)))throw Error('Invalid map mob catalog');
   keys=[...bound];
  }
 }
 const cache=new Map();
 return Promise.all(group.slots.map(async slot=>{
  const key=keys[slot%keys.length];
  if(!cache.has(key))cache.set(key,loadWorldEnemy(c,revisionId,key,playerLevel));
  return {slot,enemy:await cache.get(key)};
 }));
}
