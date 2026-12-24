import {travelling} from '../character/travel.mjs';
import {lockWorldGameplay} from './world-gameplay-lock.mjs';
import {settleSpiritJob} from '../character/spirit-session.mjs';
import {stepWorldDirection,validateWorldStep} from './world-movement.mjs';
// Internal transaction boundary. Geometry, speed and time window are server adapters only.
// Dłuższa przerwa między krokami oznacza, że postać stała.
export const walkPauseMs=600;
// Osobne zapytanie po blokadzie postaci: podzapytania w samym FOR UPDATE widziałyby stan sprzed czekania (ADR 0003).
const gateSql=`SELECT
 EXISTS(SELECT 1 FROM training_jobs WHERE character_id=$1 AND kind='spirit' AND status='active' AND ends_at<=clock_timestamp()) AS spirit_due,
 EXISTS(SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running') OR EXISTS(SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active') AS busy,
 EXISTS(SELECT 1 FROM character_travel WHERE character_id=$1) AS in_travel`;
export async function moveVerifiedWorldPosition(pool,{accountId,characterId,to,direction},{loadGeometry,loadMoveSpeedPct,maxElapsedMs,tapMs=maxElapsedMs,loadMovementRules=async()=>({basePixelsPerSecond:145})}){
 if(!Number.isFinite(maxElapsedMs)||maxElapsedMs<=0)throw Error('invalid_movement_policy');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
  if(!own.rowCount)throw Error('not_found');
  await lockWorldGameplay(c);
  let {rows:[gate]}=await c.query(gateSql,[characterId]);
  if(gate.spirit_due){
   await settleSpiritJob(c,characterId,{onlyExpired:true});
   ({rows:[gate]}=await c.query(gateSql,[characterId]));
  }
  if(gate.busy||gate.in_travel&&await travelling(c,characterId))throw Error('world_movement_busy');
  const {rows:[loc]}=await c.query('SELECT map_id,position_x,position_y,position_at,clock_timestamp() AS now FROM character_world_location WHERE character_id=$1 FOR UPDATE',[characterId]);
  if(!loc||loc.position_x==null||loc.position_y==null||loc.position_at==null)throw Error('world_position_missing');
  const map=await loadGeometry(c,loc.map_id);
  if(map?.complete!==true)throw Error('world_geometry_incomplete');
  const pct=await loadMoveSpeedPct(c,characterId);
  const {basePixelsPerSecond}=await loadMovementRules(c);
  if(!Number.isFinite(basePixelsPerSecond)||basePixelsPerSecond<=0)throw Error('invalid_movement_policy');
  if(!Number.isFinite(pct)||pct<=-100)throw Error('invalid_movement_speed');
  // Po przylocie position_at pochodzi z tej transakcji: zegar sprzed wczytania mapy dawałby 0 ms (too_soon).
  const now=new Date(gate.in_travel?(await c.query('SELECT clock_timestamp() AS now')).rows[0].now:loc.now),idle=now.getTime()-new Date(loc.position_at).getTime(),
  // Pierwszy krok po postoju jest krótki, żeby stuknięcie strzałki nie przeskakiwało celu.
  elapsed=direction&&idle>walkPauseMs?Math.min(maxElapsedMs,tapMs):Math.min(maxElapsedMs,idle);
  if(!Number.isFinite(elapsed)||elapsed<=0)throw Error('world_movement_too_soon');
  const from={x:loc.position_x,y:loc.position_y},distance=basePixelsPerSecond*(1+pct/100)*elapsed/1000;
 const point=direction?stepWorldDirection(map,from,direction,distance):validateWorldStep(map,from,to,distance);
 if(point.x===from.x&&point.y===from.y&&direction){
  await c.query('COMMIT');
  return {mapId:loc.map_id,...from,positionAt:loc.position_at};
 }
  await c.query('UPDATE character_world_location SET position_x=$2,position_y=$3,position_at=$4,encounter_zone=NULL,updated_at=$4 WHERE character_id=$1',[characterId,point.x,point.y,now]);
  await c.query('COMMIT');
  return {mapId:loc.map_id,...point,positionAt:now};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

 // Read only: reconnect must never reset coordinates or the movement clock.
export async function readVerifiedWorldPosition(pool,{accountId,characterId}){
 const {rows:[row]}=await pool.query('SELECT l.map_id,l.position_x,l.position_y,l.position_at FROM characters c LEFT JOIN character_world_location l ON l.character_id=c.id WHERE c.id=$1 AND c.account_id=$2',[characterId,accountId]);
 if(!row)throw Error('not_found');
 if(row.position_x==null||row.position_y==null||row.position_at==null)return null;
 return {mapId:row.map_id,x:row.position_x,y:row.position_y,positionAt:row.position_at};
}
