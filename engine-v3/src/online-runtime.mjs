import {starterWorldPosition} from './battle/world-starter-position.mjs';
import {isIP} from 'node:net';
import {readActiveWorldPublication} from './battle/world-published-catalog.mjs';
import {validateWorldStep} from './battle/world-movement.mjs';
import {validateEditableWorld} from './battle/world-map-editor.mjs';
export function readRuntimeOptions(env){
 const host=env.DBO_BIND_HOST??'127.0.0.1',local=['127.0.0.1','::1'].includes(host);
 const privateTest=local||(host==='0.0.0.0'&&env.DBO_LOCAL_DOCKER==='1');
 const mode=env.DBO_WORLD_RUNTIME??'core';
 if(!['core','staging','online'].includes(mode))throw Error('Invalid world runtime mode');
 const online=mode==='online',worldLab=env.DBO_WORLD_LAB==='1'&&privateTest;
 const trustProxy=online&&env.DBO_TRUST_PROXY==='1';
 if(online&&(env.DBO_WORLD_LAB==='1'||env.DBO_LOCAL_DOCKER==='1'||!local&&!trustProxy))throw Error('Online requires isolated reverse proxy or loopback; lab disabled');
 if(!online&&!privateTest)throw Error('Core and staging require private binding');
 const adminEditors=online&&env.DBO_ADMIN_EDITORS==='1';
 return {host,privateTest,worldLab,online,adminEditors,trustProxy};
}
export function requestClientIp(req,trustProxy=false){
 if(trustProxy){const value=req.headers['x-real-ip'];if(typeof value==='string'&&isIP(value))return value;}
 return req.socket.remoteAddress??'unknown';
}
export async function onlineWorldReady(pool){
 if(!pool)return false;
 try{
  const row=await readActiveWorldPublication(pool);
  if(!row?.approved_map_ids?.includes(starterWorldPosition.mapId))return false;
  const map=validateEditableWorld(row.snapshot).maps.find(m=>m.id===starterWorldPosition.mapId);
  if(!map?.geometry)return false;
  validateWorldStep(map.geometry,starterWorldPosition,starterWorldPosition,1);
  return true;
 }catch{return false;}
}
