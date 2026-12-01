import {northPickupForLegacyQuest} from './north-pickup.mjs';
import {defaultItemQuality} from './item-definition.mjs';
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
 const qualityId=defaultItemQuality(item);
 if(!qualityId)throw Error('invalid_pickup_definition');
 return qualityId;
}
// A quest-bound pickup belongs to the revision at which the quest was
// accepted. Global pickups use the current catalog. Historical IDs take
// precedence even while unavailable, so publishing cannot repurpose a
// promised pickup for the same character.
export function choosePickupDefinitions(current,pinned){
 const chosen=new Map(),historical=new Map(),ambiguous=new Set();
 for(const row of pinned){
  if(historical.has(row.data.id)){ambiguous.add(row.data.id);continue;}
  historical.set(row.data.id,row);
 }
 for(const row of current){
  if(historical.has(row.data.id))continue;
  if(row.data.when!=='always'&&row.progress&&row.progress.revision_id!==row.revisionId)continue;
  chosen.set(row.data.id,row);
 }
 for(const [id,row] of historical)if(!ambiguous.has(id))chosen.set(id,row);
 return chosen;
}
const fromRow=r=>({data:validatePickup(r.data,r.definition_id),revisionId:r.revision_id,item:r.item,progress:r.step_index==null?null:{revision_id:r.quest_revision_id,step_index:r.step_index,completed:r.completed}});
async function pickupDefinitions(c,characterId,revisionId){
 const {rows:current}=await c.query(`SELECT d.definition_id,d.data,d.revision_id,q.revision_id AS quest_revision_id,q.step_index,q.completed,i.data AS item
 FROM content_definitions d
 LEFT JOIN character_quest_progress q ON q.character_id=$1 AND q.quest_id=d.data->>'questId'
 LEFT JOIN content_definitions i ON i.revision_id=d.revision_id AND i.kind='item' AND i.definition_id=d.data->>'itemId'
 WHERE d.revision_id=$2 AND d.kind='pickup'`,[characterId,revisionId]);
 const {rows:pinned}=await c.query(`SELECT d.definition_id,d.data,d.revision_id,q.revision_id AS quest_revision_id,q.step_index,q.completed,i.data AS item
 FROM character_quest_progress q
 JOIN content_definitions d ON d.revision_id=q.revision_id AND d.kind='pickup' AND d.data->>'questId'=q.quest_id AND d.data->>'when'<>'always'
 LEFT JOIN content_definitions i ON i.revision_id=d.revision_id AND i.kind='item' AND i.definition_id=d.data->>'itemId'
 WHERE q.character_id=$1`,[characterId]);
 const historical=pinned.map(fromRow);
 // Compatibility for northern quests accepted before pickups became definitions.
 if(!historical.some(r=>r.data.id==='north-pickup-ball')){
  const {rows:[q]}=await c.query(`SELECT p.revision_id,p.step_index,p.completed,d.data AS quest,i.data AS item
 FROM character_quest_progress p
 JOIN content_definitions d ON d.revision_id=p.revision_id AND d.kind='quest' AND d.definition_id=p.quest_id
 LEFT JOIN content_definitions i ON i.revision_id=p.revision_id AND i.kind='item' AND i.definition_id='quest-three-star-ball'
 WHERE p.character_id=$1 AND p.quest_id='north-journey'`,[characterId]);
  const data=q&&northPickupForLegacyQuest(q.quest);
  if(data)historical.push({data,revisionId:q.revision_id,progress:q,item:q.item});
 }
 return choosePickupDefinitions(current.map(fromRow),historical);
}
// Caller owns character transaction and verifies account and activity state.
export async function collectMapPickup(c,{characterId,revisionId,pickupId}){
 const row=(await pickupDefinitions(c,characterId,revisionId)).get(pickupId);
 if(!row)throw Error('pickup_missing');
 const p=row.data;
 revisionId=row.revisionId;
 const {rows:[location]}=await c.query('SELECT map_id,position_x,position_y FROM character_world_location WHERE character_id=$1',[characterId]);
 if(!location||location.map_id!==p.mapId||location.position_x==null||location.position_y==null||!Number.isFinite(Number(location.position_x))||!Number.isFinite(Number(location.position_y))||Math.hypot(Number(location.position_x)-p.x,Number(location.position_y)-p.y)>42)throw Error('pickup_out_of_range');
 if(!pickupEligible(p,row.progress))throw Error('pickup_unavailable');
 const qualityId=pickupItemQuality(row.item);
 const reserved=await c.query('INSERT INTO character_map_pickup_claims(character_id,pickup_id,revision_id) VALUES($1,$2,$3) ON CONFLICT(character_id,pickup_id) DO NOTHING RETURNING pickup_id',[characterId,pickupId,revisionId]);
 if(!reserved.rowCount)throw Error('pickup_already_claimed');
 await grantItem(c,{characterId,revisionId,definitionId:p.itemId,qualityId,quantity:p.amount,capacity:defaultBagCapacity});
 return {pickupId,itemId:p.itemId,amount:p.amount};
}
export async function listMapPickups(c,{characterId,revisionId}){
 const definitions=await pickupDefinitions(c,characterId,revisionId);
 const {rows:[loc]}=await c.query('SELECT map_id FROM character_world_location WHERE character_id=$1',[characterId]);
 const {rows:claims}=await c.query('SELECT pickup_id FROM character_map_pickup_claims WHERE character_id=$1',[characterId]);
 const claimed=new Set(claims.map(r=>r.pickup_id));
 return [...definitions.values()].filter(r=>r.item&&r.data.mapId===loc?.map_id&&!claimed.has(r.data.id)&&pickupEligible(r.data,r.progress)).map(({data:p,item})=>({id:p.id,mapId:p.mapId,itemId:p.itemId,name:item.name??p.itemId,x:p.x,y:p.y,amount:p.amount,...(typeof item.image==='string'?{image:item.image}:{})})).sort((a,b)=>a.id.localeCompare(b.id));
}
