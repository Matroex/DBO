import {defaultItemQuality} from './item-definition.mjs';
import {validatePickup} from './map-pickups.mjs';
import {northPickupForLegacyQuest} from './north-pickup.mjs';
import {validateWorldStep} from '../battle/world-movement.mjs';

// Unclaimed pickups that can still become available. Completed quest pickups
// and "after" pickups remain claimable; expired accepted-stage pickups do not.
export async function readPendingPickupPromises(c){
 const {rows}=await c.query(`SELECT d.data AS pickup,i.data AS item,count(*)::text AS affected
 FROM character_quest_progress q
 JOIN content_definitions d ON d.revision_id=q.revision_id AND d.kind='pickup' AND d.data->>'questId'=q.quest_id
 LEFT JOIN content_definitions i ON i.revision_id=d.revision_id AND i.kind='item' AND i.definition_id=d.data->>'itemId'
 LEFT JOIN character_map_pickup_claims a ON a.character_id=q.character_id AND a.pickup_id=d.definition_id
 WHERE a.pickup_id IS NULL AND (d.data->>'when' IN ('after','complete') OR
 (d.data->>'when'='accepted' AND NOT q.completed AND q.step_index<=(d.data->>'stage')::int))
 GROUP BY d.data,i.data ORDER BY d.data::text,i.data::text`);
 const {rows:legacy}=await c.query(`SELECT d.data AS quest,i.data AS item,count(*)::text AS affected
 FROM character_quest_progress q
 JOIN content_definitions d ON d.revision_id=q.revision_id AND d.kind='quest' AND d.definition_id=q.quest_id
 LEFT JOIN content_definitions i ON i.revision_id=q.revision_id AND i.kind='item' AND i.definition_id='quest-three-star-ball'
 LEFT JOIN character_map_pickup_claims a ON a.character_id=q.character_id AND a.pickup_id='north-pickup-ball'
 WHERE q.quest_id='north-journey' AND NOT q.completed AND q.step_index<=3 AND a.pickup_id IS NULL
 AND NOT EXISTS(SELECT 1 FROM content_definitions k WHERE k.revision_id=q.revision_id AND k.kind='pickup' AND k.definition_id='north-pickup-ball')
 GROUP BY d.data,i.data ORDER BY d.data::text,i.data::text`);
 return [...rows,...legacy.flatMap(r=>{const pickup=northPickupForLegacyQuest(r.quest);return pickup?[{pickup,item:r.item,affected:r.affected}]:[];})];
}
export function reviewPendingPickupContent(promises,definitions,maps){
 const items=new Map(definitions.filter(d=>d.kind==='item').map(d=>[d.id,d.data]));
 const pickups=new Map(definitions.filter(d=>d.kind==='pickup').map(d=>[d.id,d.data]));
 const mapIds=new Set(maps.map(m=>m.id)),issues=[];
 for(const {pickup:p,item,affected} of promises){
  if(!p)continue;
  const quality=defaultItemQuality(item),next=items.get(p.itemId),replacement=pickups.get(p.id);
  const add=reason=>issues.push({source:'pickup_reward',pickup_id:p.id,definition_id:p.itemId,quality_id:quality,reason,affected:String(affected)});
  try{validatePickup(p,p.id);}catch{add('invalid_pending_pickup');continue;}
  if(!quality||!next||!Array.isArray(next.qualityIds)||!next.qualityIds.includes(quality)||typeof item.stackable!=='boolean'||next.stackable!==item.stackable||next.slot!==item.slot)add('missing_pending_reward');
  if(!mapIds.has(p.mapId))add('missing_pending_pickup_map');
  if(replacement&&replacement.when!=='always'&&replacement.questId!==p.questId)add('pending_pickup_identity_conflict');
 }
 return {ok:issues.length===0,issues};
}
// Collection accepts positions within 42 pixels, not necessarily the marker
// itself. Local samples are a conservative check, not a connectivity proof.
export function hasPickupInteraction(geometry,p){
 if(!geometry)return false;
 const walkable=point=>{try{validateWorldStep(geometry,point,point,1);return true;}catch{return false;}};
 if(walkable(p))return true;
 for(let r=4;r<=40;r+=4)for(let i=0;i<32;i++){
  const angle=i*Math.PI/16;
  if(walkable({x:p.x+r*Math.cos(angle),y:p.y+r*Math.sin(angle)}))return true;
 }
 return false;
}
