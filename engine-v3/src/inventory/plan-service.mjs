import {randomInt} from 'node:crypto';
import {quotePlanOperation,resolvePlanOperation,loadPlanConfig,lostSources} from './plan-rules.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const secureRandom=()=>randomInt(1000000000)/1000000000;
export async function applyInventoryPlan(pool,{accountId,characterId,operationId,sourceItemId,targetItemId},random=secureRandom){
 if(![operationId,sourceItemId,targetItemId].every(id=>typeof id==='string'&&uuid.test(id))||sourceItemId.toLowerCase()===targetItemId.toLowerCase())throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const owner=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
  if(!owner.rowCount)throw Error('character_missing');
  const {rows:[previous]}=await c.query('SELECT source_item_id,target_item_id,result FROM inventory_plan_operations WHERE character_id=$1 AND operation_id=$2',[characterId,operationId]);
  if(previous){
   if(previous.source_item_id!==sourceItemId.toLowerCase()||previous.target_item_id!==targetItemId.toLowerCase())throw Error('operation_conflict');
   await c.query('COMMIT');return previous.result;
  }
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('content_revision_missing');
  const config=await loadPlanConfig(c,revision.id);
  const {rows}=await c.query(`SELECT i.id,i.definition_id,i.quantity,i.bag_slot,i.attributes,d.data FROM inventory_items i
   JOIN content_definitions d ON d.revision_id=$3 AND d.kind='item' AND d.definition_id=i.definition_id
   WHERE i.character_id=$1 AND i.id=ANY($2::uuid[]) AND i.bag_slot IS NOT NULL ORDER BY i.id FOR UPDATE OF i`,[characterId,[sourceItemId,targetItemId],revision.id]);
  const source=rows.find(r=>r.id===sourceItemId.toLowerCase()),target=rows.find(r=>r.id===targetItemId.toLowerCase());
  if(!source||!target||BigInt(source.quantity)<1n||BigInt(target.quantity)!==1n||target.data.stackable!==false)throw Error('plan_item_unavailable');
  const item={id:target.definition_id,slot:target.data.slot,category:target.data.category,attributes:target.attributes??{}};
  const quote=quotePlanOperation(item,source.definition_id,config);
  if(!quote)throw Error('plan_unavailable');
  const outcome=resolvePlanOperation(item,source.definition_id,random,config);
  if(outcome.success)await c.query('UPDATE inventory_items SET attributes=$3::jsonb WHERE character_id=$1 AND id=$2',[characterId,target.id,JSON.stringify(outcome.attributes)]);
  if(BigInt(source.quantity)===1n)await c.query('DELETE FROM inventory_items WHERE character_id=$1 AND id=$2',[characterId,source.id]);
  else await c.query('UPDATE inventory_items SET quantity=quantity-1 WHERE character_id=$1 AND id=$2',[characterId,source.id]);
  const result={success:outcome.success,chance:quote.chance,sourceItemId:source.id,targetItemId:target.id,bagSlot:target.bag_slot,attributes:outcome.attributes};
  await c.query('INSERT INTO inventory_plan_operations(character_id,operation_id,source_item_id,target_item_id,revision_id,result) VALUES($1,$2,$3,$4,$5,$6::jsonb)',[characterId,operationId,source.id,target.id,revision.id,JSON.stringify(result)]);
  await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

export async function listInventoryPlans(pool,{accountId,characterId}){
 const c=await pool.connect();
 try{
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const owner=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[characterId,accountId]);
  if(!owner.rowCount)throw Error('character_missing');
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('content_revision_missing');
  const config=await loadPlanConfig(c,revision.id);
  const {rows}=await c.query(`SELECT i.id,i.definition_id,i.quantity,i.bag_slot,i.attributes,i.quality_id,i.upgrade_level,d.data FROM inventory_items i
   JOIN content_definitions d ON d.revision_id=$2 AND d.kind='item' AND d.definition_id=i.definition_id
   WHERE i.character_id=$1 AND i.bag_slot IS NOT NULL ORDER BY i.bag_slot`,[characterId,revision.id]);
  const types=['reinforcement-plans','change-scroll','addition-chip','updating-chip',...lostSources];
  const sources=rows.filter(r=>types.includes(r.definition_id)&&BigInt(r.quantity)>0n).map(r=>({id:r.id,definitionId:r.definition_id,name:r.data.name??r.definition_id,quantity:String(r.quantity),bagSlot:r.bag_slot}));
  const available=[...new Set(sources.map(s=>s.definitionId))];
  const targets=rows.filter(r=>r.data.stackable===false&&BigInt(r.quantity)===1n&&!types.includes(r.definition_id)).flatMap(r=>{
   const item={id:r.definition_id,slot:r.data.slot,category:r.data.category,attributes:r.attributes??{}};
   const operations=available.flatMap(sourceId=>{const q=quotePlanOperation(item,sourceId,config);return q?[{sourceId,chance:q.chance,count:q.count,pool:q.pool}]:[];});
   return operations.length?[{id:r.id,name:r.data.name??r.definition_id,bagSlot:r.bag_slot,qualityId:r.quality_id,level:r.upgrade_level,attributes:item.attributes,operations}]:[];
  });
  await c.query('COMMIT');return {sources,targets};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
