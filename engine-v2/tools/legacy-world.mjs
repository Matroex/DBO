import {validateWorldStep} from '../src/battle/world-movement.mjs';
import {validateWorldSettings} from '../src/battle/world-settings.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {starterWorldPosition} from '../src/battle/world-starter-position.mjs';
export const worldKeys={world:'dboidle_world_v1_',pve:'dboidle_pve_settings_v1_'};
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
function read(save,key){
 if(typeof save[key]!=='string')throw Error('legacy_world_invalid');
 try{const v=JSON.parse(save[key]);if(record(v))return v;}catch{}
 throw Error('legacy_world_invalid');
}
// The old client stored the visual direction, but V2 does not persist it.
// Never convert legacy GM-only flags into privileges or silently discard other state.
export function legacyWorld(save,progress,maps=[]){
 let position={...starterWorldPosition},settings=null;
 if(Object.hasOwn(save,worldKeys.world)){
  const x=read(save,worldKeys.world);
  if(Object.keys(x).some(k=>!['location','x','y','dir'].includes(k))||typeof x.location!=='string'||!Number.isFinite(x.x)||!Number.isFinite(x.y)||x.dir!==undefined&&!['up','down','left','right'].includes(x.dir))throw Error('legacy_world_invalid');
  const map=maps.find(m=>m.id===x.location);
  if(!map?.geometry)throw Error('legacy_world_map_unavailable');
  try{validateWorldStep(map.geometry,{x:x.x,y:x.y},{x:x.x,y:x.y},1);}catch{throw Error('legacy_world_position_invalid');}
  position={mapId:x.location,x:x.x,y:x.y};
 }
 if(Object.hasOwn(save,worldKeys.pve)){
  const x=read(save,worldKeys.pve);
  if(Object.keys(x).some(k=>!['red','blue','green','redAt','blueAt','greenMinutes','techniques'].includes(k)))throw Error('legacy_pve_invalid');
  const owned=progress.techniques.map(t=>t.id),selected=x.techniques===undefined?owned:x.techniques;
  if(!Array.isArray(selected)||selected.length>1||new Set(selected).size!==selected.length||selected.some(id=>typeof id!=='string'||!owned.includes(id)))throw Error('legacy_pve_techniques_unsupported');
  const beans={red:x.red??true,redAt:x.redAt??50,blue:x.blue??true,blueAt:x.blueAt??40,green:x.green??false,greenMinutes:x.greenMinutes??10};
  if(![10,20,30,40,50,60].includes(beans.greenMinutes))throw Error('legacy_pve_invalid');
  try{settings=validateWorldSettings({waveEnabled:selected.length===1,...(selected.length?{techniqueId:selected[0]}:{}),beans});}catch{throw Error('legacy_pve_invalid');}
 }
 return {position,settings};
}
// Trusted server catalog only; the exported browser bundle never supplies geometry.
export async function legacyImportMaps(pool,bundle){
 const ids=new Set();
 for(const a of bundle.accounts??[])for(const entry of a.characters??[]){
  if(!Object.hasOwn(entry.save??{},worldKeys.world))continue;
  try{const x=read(entry.save,worldKeys.world);if(typeof x.location==='string')ids.add(x.location);}catch{}
 }
 if(!ids.size)return [];
 const runtime=await createWorldRuntime(pool);
 const maps=[];
 for(const id of ids){const map=await runtime.adapters.inspectMap(pool,id);if(map)maps.push(map);}
 return maps;
}
