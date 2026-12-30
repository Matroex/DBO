import {starterWorldPosition} from './battle/world-starter-position.mjs';
import {isIP} from 'node:net';
import {createPublishedWorldCatalog} from './battle/world-published-catalog.mjs';
import {boundedQuery} from './db/bounded-query.mjs';
import {shareInFlight} from './db/share-in-flight.mjs';
import {validateWorldStep} from './battle/world-movement.mjs';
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
// Katalog przy każdym sprawdzeniu pyta bazę o id aktywnej publikacji i zatwierdzone mapy, a cały świat
// (setki KB) pobiera i waliduje dopiero, gdy się zmieniły. Błędów nie pamięta.
const worlds=new WeakMap();
const noPublication=async()=>{throw Error('No active world publication');};
export const onlineWorldReady=shareInFlight(async pool=>{
 if(!pool)return false;
 try{
  let world=worlds.get(pool);
  if(!world)worlds.set(pool,world=createPublishedWorldCatalog(boundedQuery(pool),noPublication));
  const geometry=await world.loadGeometry(null,starterWorldPosition.mapId);
  if(!geometry?.complete)return false;
  validateWorldStep(geometry,starterWorldPosition,starterWorldPosition,1);
  return true;
 }catch{return false;}
});
