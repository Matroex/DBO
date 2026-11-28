import {validateWorldStep} from './world-movement.mjs';
// Internal transaction boundary. Geometry, speed and time window are server adapters only.
export async function moveVerifiedWorldPosition(pool,{accountId,characterId,to},{loadGeometry,loadMoveSpeedPct,maxElapsedMs}){
 if(!Number.isFinite(maxElapsedMs)||maxElapsedMs<=0)throw Error('invalid_movement_policy');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
  if(!own.rowCount)throw Error('not_found');
  const active=await c.query("SELECT EXISTS(SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running') OR EXISTS(SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active') AS busy",[characterId]);
  if(active.rows[0].busy)throw Error('world_movement_busy');
  const {rows:[loc]}=await c.query('SELECT map_id,position_x,position_y,position_at FROM character_world_location WHERE character_id=$1 FOR UPDATE',[characterId]);
  if(!loc||loc.position_x==null||loc.position_y==null||loc.position_at==null)throw Error('world_position_missing');
  const map=await loadGeometry(c,loc.map_id);
  if(map?.complete!==true)throw Error('world_geometry_incomplete');
  const pct=await loadMoveSpeedPct(c,characterId);
  if(!Number.isFinite(pct)||pct<=-100)throw Error('invalid_movement_speed');
  const {rows:[clock]}=await c.query('SELECT clock_timestamp() AS now');
  const now=new Date(clock.now),elapsed=Math.min(maxElapsedMs,now.getTime()-new Date(loc.position_at).getTime());
  if(!Number.isFinite(elapsed)||elapsed<=0)throw Error('world_movement_too_soon');
  const point=validateWorldStep(map,{x:loc.position_x,y:loc.position_y},to,145*(1+pct/100)*elapsed/1000);
  await c.query('UPDATE character_world_location SET position_x=$2,position_y=$3,position_at=$4,encounter_zone=NULL,updated_at=$4 WHERE character_id=$1',[characterId,point.x,point.y,now]);
  await c.query('COMMIT');
  return {mapId:loc.map_id,...point,positionAt:now};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
