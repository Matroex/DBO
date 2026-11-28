import {isNearWorldEncounter} from './world-encounter-geometry.mjs';
// Trusted server movement/quest transition code only. Never accept this state from clients.
export async function setVerifiedWorldLocation(c,characterId,{mapId,zone=null}){
 if(typeof mapId!=='string'||!mapId.length||mapId.length>128||!(zone===null||['mob','boss','dungeon'].includes(zone)))throw Error('Invalid world location');
 const lock=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
 if(!lock.rowCount)throw Error('Character missing');
 const active=await c.query("SELECT id FROM active_world_battles WHERE character_id=$1 AND status='running'",[characterId]);
 if(active.rowCount)throw Error('Battle still running');
 await c.query('INSERT INTO character_world_location(character_id,map_id,encounter_zone) VALUES($1,$2,$3) ON CONFLICT(character_id) DO UPDATE SET map_id=excluded.map_id,encounter_zone=excluded.encounter_zone,position_x=CASE WHEN character_world_location.map_id=excluded.map_id THEN character_world_location.position_x ELSE NULL END,position_y=CASE WHEN character_world_location.map_id=excluded.map_id THEN character_world_location.position_y ELSE NULL END,position_at=CASE WHEN character_world_location.map_id=excluded.map_id THEN character_world_location.position_at ELSE NULL END,updated_at=now()',[characterId,mapId,zone]);
}
export async function requireEncounterAccess(c,characterId,enemy,{loadMap}={}){
 const {rows:[location]}=await c.query('SELECT map_id,encounter_zone,position_x,position_y FROM character_world_location WHERE character_id=$1',[characterId]);
 if(!location||location.map_id!==enemy.mapId)throw Error('encounter_access_denied');
 if(loadMap){
  const map=await loadMap(c,enemy.mapId);
  if(!isNearWorldEncounter(map,{mapId:location.map_id,x:location.position_x,y:location.position_y},enemy.mode))throw Error('encounter_access_denied');
 }else if(location.encounter_zone!==enemy.mode)throw Error('encounter_access_denied');
 // Legacy zone fallback is reserved for isolated fixtures; production requires map policy.
}
