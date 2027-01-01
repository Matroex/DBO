import {travelItemIds,travelCloudMapIds,legacyTravelRules,validateTravelRules,travelOrder,travelSeconds} from '../content/travel-rules.mjs';
import {loadWorldMoveSpeedPct} from '../battle/world-travel-policy.mjs';
import {lockWorldGameplay} from '../battle/world-gameplay-lock.mjs';
import {validateWorldStep} from '../battle/world-movement.mjs';
import {settleSpiritJob} from './spirit-session.mjs';
import {isBuiltInMap} from './built-in-maps.mjs';

// true = postać wciąż leci. Lot po czasie kończy się przy tym sprawdzeniu (funkcja z migracji 116).
export async function travelling(c,characterId){
 const result=await c.query('SELECT settle_travel($1) AS travelling',[characterId]);
 return result?.rows?.[0]?.travelling===true;
}
// Czas do przylotu według zegara bazy.
const remainingMs='GREATEST(0,CEIL(EXTRACT(EPOCH FROM arrives_at-clock_timestamp())*1000))::float8 AS ms';
async function loadRules(c){
 const {rows:[row]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='travel'");
 return validateTravelRules(row?.data??legacyTravelRules());
}
export class TravelService{
 constructor(pool,{loadMaps,loadMap,mapNames=async c=>new Map((await loadMaps(c)).map(m=>[m.id,m.name])),moveSpeedPct=loadWorldMoveSpeedPct}){Object.assign(this,{pool,mapNames,loadMap,moveSpeedPct});}
 async locked(accountId,characterId,fn){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
   if(!own.rowCount)throw Error('not_found');
   await lockWorldGameplay(c);
   const inFlight=await travelling(c,characterId);
   const result=await fn(c,inFlight);
   await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async view(c,characterId){
  const rules=await loadRules(c),names=await this.mapNames(c);
  const order=travelOrder(rules,[...names.keys()]);
  const {rows:[here]}=await c.query('SELECT map_id FROM character_world_location WHERE character_id=$1',[characterId]);
  const {rows:[flight]}=await c.query('SELECT map_id,'+remainingMs+' FROM character_travel WHERE character_id=$1',[characterId]);
  const visited=new Set((await c.query('SELECT map_id FROM character_visited_maps WHERE character_id=$1',[characterId])).rows.map(r=>r.map_id));
  const quests=new Set((await c.query("SELECT COALESCE(d.data->'steps'->p.step_index->>'mapId',d.data->>'mapId') AS map_id FROM character_quest_progress p JOIN content_definitions d ON d.revision_id=p.revision_id AND d.kind='quest' AND d.definition_id=p.quest_id WHERE p.character_id=$1 AND NOT p.completed",[characterId])).rows.map(r=>r.map_id));
  const unlocked=(await c.query('SELECT 1 FROM inventory_items WHERE character_id=$1 AND definition_id=ANY($2::text[]) LIMIT 1',[characterId,travelItemIds])).rowCount>0;
  const pct=unlocked?await this.moveSpeedPct(c,characterId):0;
  return {unlocked,current:here?.map_id??null,currentName:names.has(here?.map_id)?names.get(here.map_id)??here.map_id:null,
   travel:flight?{mapId:flight.map_id,name:names.get(flight.map_id)??flight.map_id,remainingMs:flight.ms}:null,
   // Nieodwiedzonych lokacji gracz nie dostaje; czas lotu liczy się nadal po pełnej kolejności.
   maps:order.filter(r=>!isBuiltInMap(r.mapId)&&(visited.has(r.mapId)||unlocked&&travelCloudMapIds.includes(r.mapId))).map(r=>({id:r.mapId,name:names.get(r.mapId)??r.mapId,category:r.category,seconds:travelSeconds(rules,order,here?.map_id,r.mapId,pct),quest:quests.has(r.mapId)}))};
 }
 read(accountId,characterId){return this.locked(accountId,characterId,c=>this.view(c,characterId));}
 start(accountId,characterId,mapId){
  return this.locked(accountId,characterId,async(c,inFlight)=>{
   if(inFlight)throw Error('travel_active');
   await settleSpiritJob(c,characterId,{onlyExpired:true});
   const busy=await c.query("SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running' UNION ALL SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active'",[characterId]);
   if(busy.rowCount)throw Error('travel_busy');
   // Z planety podboju wraca się tylko przez panel Ekonomia gildii.
   if((await c.query('SELECT 1 FROM planet_presence WHERE character_id=$1',[characterId])).rowCount)throw Error('travel_busy');
   // Z kwatery gildii wraca się przyciskiem w zakładce Kwatera.
   if((await c.query("SELECT 1 FROM character_world_location WHERE character_id=$1 AND map_id='kwatera'",[characterId])).rowCount)throw Error('travel_busy');
   const state=await this.view(c,characterId);
   if(!state.unlocked)throw Error('travel_locked');
   if(!state.current)throw Error('world_position_missing');
   const target=state.maps.find(m=>m.id===mapId);
   if(!target||target.id===state.current)throw Error('travel_destination_unavailable');
   const map=await this.loadMap(c,mapId),spawn=map?.spawn;
   if(!map||map.geometry?.complete!==true||!Number.isFinite(spawn?.x)||!Number.isFinite(spawn?.y))throw Error('travel_destination_unavailable');
   let point;try{point=validateWorldStep(map.geometry,spawn,spawn,1);}catch{throw Error('travel_destination_unavailable');}
   const {rows:[flight]}=await c.query("INSERT INTO character_travel(character_id,map_id,x,y,arrives_at) VALUES($1,$2,$3,$4,clock_timestamp()+($5::integer*interval '1 second')) RETURNING "+remainingMs,[characterId,mapId,point.x,point.y,target.seconds]);
   // [M35] Start zmienia w widoku tylko lot, więc nie liczymy go drugi raz pod blokadą postaci.
   return {...state,travel:{mapId,name:target.name,remainingMs:flight.ms}};
  });
 }
 // Anulowanie zostawia postać w miejscu startu; lot, który już dotarł, jest rozliczony wyżej.
 cancel(accountId,characterId){
  return this.locked(accountId,characterId,async c=>{
   await c.query('DELETE FROM character_travel WHERE character_id=$1',[characterId]);
   return this.view(c,characterId);
  });
 }
}
const path_=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/travel(\/cancel)?$/i;
export function travelHandler(auth,service){
 const reply=(status,body)=>({status,body});
 return async(req,path)=>{
  const m=path_.exec(path);if(!m)return null;
  const cancel=!!m[2];
  if(cancel?req.method!=='POST':!['GET','POST'].includes(req.method))return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:cancel?'POST':'GET, POST'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  let mapId;
  if(req.method==='POST'&&!cancel)try{
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>512)throw Error();chunks.push(chunk);}
   const input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(Object.keys(input).length!==1||typeof input.mapId!=='string'||!input.mapId.length||input.mapId.length>128)throw Error();
   mapId=input.mapId;
  }catch{return reply(400,{error:'invalid_request'});}
  try{
   return reply(200,await(cancel?service.cancel(account.id,m[1]):mapId?service.start(account.id,m[1],mapId):service.read(account.id,m[1])));
  }catch(e){
   if(e.message==='not_found')return reply(404,{error:'not_found'});
   if(['travel_active','travel_busy','travel_locked','travel_destination_unavailable','world_position_missing','world_publication_busy'].includes(e.message))return reply(409,{error:e.message});
   throw e;
  }
 };
}
