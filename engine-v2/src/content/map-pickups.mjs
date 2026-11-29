import {grantItem,defaultBagCapacity} from '../inventory/repository.mjs';

export function validatePickup(p,id){
 if(!p||p.id!==id||typeof id!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(id)||typeof p.mapId!=='string'||!p.mapId||typeof p.itemId!=='string'||!p.itemId||![p.x,p.y].every(n=>Number.isFinite(n)&&n>=0)||!Number.isSafeInteger(p.amount)||p.amount<1||p.amount>100||!['always','accepted','after','complete'].includes(p.when))throw Error('invalid_pickup_definition');
 if(p.when!=='always'&&(typeof p.questId!=='string'||!p.questId||(p.when!=='complete'&&(!Number.isSafeInteger(p.stage)||p.stage<0))))throw Error('invalid_pickup_definition');
 return p;
}
export function pickupEligible(p,progress){
 if(p.when==='always')return true;
 if(!progress)return false;
 if(p.when==='complete')return progress.completed===true;
 if(p.when==='after')return progress.step_index>p.stage;
 if(p.when==='accepted')return !progress.completed&&progress.step_index===p.stage;
 return false;
}
export function pickupItemQuality(item){
 const qualityId=item?.defaultQualityId??item?.qualityIds?.[0];
 if(!qualityId||!Array.isArray(item?.qualityIds)||!item.qualityIds.includes(qualityId))throw Error('invalid_pickup_definition');
 return qualityId;
}
// Caller owns character transaction and verifies account and activity state.
export async function collectMapPickup(c,{characterId,revisionId,pickupId}){
 const {rows:[def]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='pickup' AND definition_id=$2",[revisionId,pickupId]);
 if(!def)throw Error('pickup_missing');
 const p=validatePickup(def.data,pickupId);
 const {rows:[location]}=await c.query('SELECT map_id,position_x,position_y FROM character_world_location WHERE character_id=$1',[characterId]);
 if(!location||location.map_id!==p.mapId||location.position_x==null||location.position_y==null||!Number.isFinite(Number(location.position_x))||!Number.isFinite(Number(location.position_y))||Math.hypot(Number(location.position_x)-p.x,Number(location.position_y)-p.y)>42)throw Error('pickup_out_of_range');
 const progress=p.when==='always'?null:(await c.query('SELECT step_index,completed FROM character_quest_progress WHERE character_id=$1 AND quest_id=$2',[characterId,p.questId])).rows[0];
 if(!pickupEligible(p,progress))throw Error('pickup_unavailable');
 const {rows:[item]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revisionId,p.itemId]);
 const qualityId=pickupItemQuality(item?.data);
 const reserved=await c.query('INSERT INTO character_map_pickup_claims(character_id,pickup_id,revision_id) VALUES($1,$2,$3) ON CONFLICT(character_id,pickup_id) DO NOTHING RETURNING pickup_id',[characterId,pickupId,revisionId]);
 if(!reserved.rowCount)throw Error('pickup_already_claimed');
 await grantItem(c,{characterId,revisionId,definitionId:p.itemId,qualityId,quantity:p.amount,capacity:defaultBagCapacity});
 return {pickupId,itemId:p.itemId,amount:p.amount};
}

export async function listMapPickups(c,{characterId,revisionId}){
 const {rows}=await c.query(`SELECT d.definition_id,d.data,q.step_index,q.completed,i.data AS item
 FROM character_world_location l
 JOIN content_definitions d ON d.revision_id=$2 AND d.kind='pickup' AND d.data->>'mapId'=l.map_id
 JOIN content_definitions i ON i.revision_id=d.revision_id AND i.kind='item' AND i.definition_id=d.data->>'itemId'
 LEFT JOIN character_quest_progress q ON q.character_id=l.character_id AND q.quest_id=d.data->>'questId'
 LEFT JOIN character_map_pickup_claims a ON a.character_id=l.character_id AND a.pickup_id=d.definition_id
 WHERE l.character_id=$1 AND a.pickup_id IS NULL ORDER BY d.definition_id`,[characterId,revisionId]);
 return rows.flatMap(r=>{
  const p=validatePickup(r.data,r.definition_id);
  if(!pickupEligible(p,r.step_index==null?null:r))return [];
  return [{id:p.id,mapId:p.mapId,itemId:p.itemId,name:r.item.name??p.itemId,x:p.x,y:p.y,amount:p.amount}];
 });
}
