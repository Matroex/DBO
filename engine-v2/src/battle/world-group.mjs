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
export async function loadWorldGroup(c,revisionId,id){
 const group=parseWorldGroup(id);
 if(!group)return [{enemy:await loadWorldEnemy(c,revisionId,id),slot:0}];
 const {rows}=await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='enemy' AND data->>'mode'='mob' AND lower(data->>'mapId')=$2",[revisionId,group.map]);
 const variants=rows.filter(r=>r.definition_id.startsWith(group.map+':mob:')).sort((a,b)=>a.data.variant-b.data.variant);
 if(!variants.length||variants.some((r,i)=>r.data.variant!==i+1))throw Error('Invalid map mob catalog');
 const cache=new Map();
 return Promise.all(group.slots.map(async slot=>{
  const key=variants[slot%variants.length].definition_id;
  if(!cache.has(key))cache.set(key,loadWorldEnemy(c,revisionId,key));
  return {slot,enemy:await cache.get(key)};
 }));
}
