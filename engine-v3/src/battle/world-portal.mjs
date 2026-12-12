import {travelling} from '../character/travel.mjs';
import {lockWorldGameplay} from './world-gameplay-lock.mjs';
import {settleSpiritJob} from '../character/spirit-session.mjs';
import {validateWorldStep} from './world-movement.mjs';
// Internal only: resolvePortal must supply published, authorized portal data and a server-selected arrival.
export async function useVerifiedWorldPortal(pool,{accountId,characterId,portalId},{resolvePortal}){
 if(typeof portalId!=='string'||!portalId.length||portalId.length>128)throw Error('invalid_portal');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
  if(!own.rowCount)throw Error('not_found');
  await lockWorldGameplay(c);
  await settleSpiritJob(c,characterId,{onlyExpired:true});
  const active=await c.query("SELECT EXISTS(SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running') OR EXISTS(SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active') AS busy",[characterId]);
  if(active.rows[0].busy||await travelling(c,characterId))throw Error('world_movement_busy');
  const {rows:[loc]}=await c.query('SELECT map_id,position_x,position_y FROM character_world_location WHERE character_id=$1 FOR UPDATE',[characterId]);
  if(!loc||!Number.isFinite(loc.position_x)||!Number.isFinite(loc.position_y))throw Error('world_position_missing');
  const p=await resolvePortal(c,{characterId,mapId:loc.map_id,portalId});
  if(!p||p.authorized!==true||p.sourceMapId!==loc.map_id||p.id!==portalId||typeof p.destinationMapId!=='string'||!p.destinationMapId.length||p.destinationMapId.length>128)throw Error('portal_access_denied');
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.hypot(loc.position_x-p.x,loc.position_y-p.y)>=58)throw Error('portal_out_of_range');
  if(p.geometry?.complete!==true)throw Error('world_geometry_incomplete');
  const arrival=validateWorldStep(p.geometry,p.arrival,p.arrival,1);
  const {rows:[clock]}=await c.query('SELECT clock_timestamp() AS now');
  await c.query('UPDATE character_world_location SET map_id=$2,position_x=$3,position_y=$4,position_at=$5,encounter_zone=NULL,updated_at=$5 WHERE character_id=$1',[characterId,p.destinationMapId,arrival.x,arrival.y,clock.now]);
  await c.query('COMMIT');
  return {mapId:p.destinationMapId,...arrival,positionAt:clock.now};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
