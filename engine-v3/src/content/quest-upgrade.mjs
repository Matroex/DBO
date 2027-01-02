import {publishedCeiling} from './upgrade-limit.mjs';
// Quest upgrades are scripted rewards, not paid/random smith attempts.
export function questUpgradeDestination(step,definition,level,ceiling=10){
 const max=Math.min(10,ceiling);
 const p=step.upgradePolicy;
 if(step.requirement!=='upgrade'||step.count!==1||definition?.stackable!==false||typeof definition.slot!=='string'||!Number.isSafeInteger(level)||level<0||level>=max)return null;
 const selection=p?.selection??'specific',mode=p?.mode??'exact';
 if(selection==='any'){if(!Array.isArray(p.slots)||!p.slots.includes(definition.slot)||mode==='exact')return null;}
 else if(selection!=='specific'||definition.id!==step.target)return null;
 let target;
 if(mode==='exact'){if(level!==step.upgradeFrom)return null;target=step.upgradeTo;}
 else if(['absolute','relative'].includes(mode)&&Number.isSafeInteger(p.value)&&p.value>=1&&p.value<=10)target=mode==='relative'?Math.min(10,level+p.value):p.value;
 return Number.isSafeInteger(target)&&target>level&&target<=10?Math.min(target,max):null;
}
export async function applyQuestUpgrade(c,{characterId,revisionId,step,itemId}){
 if(typeof itemId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(itemId))throw Error('quest_upgrade_selection_required');
 const {rows:[row]}=await c.query(`SELECT i.id,i.definition_id,i.upgrade_level,d.data FROM inventory_items i
 JOIN content_definitions d ON d.revision_id=$3 AND d.kind='item' AND d.definition_id=i.definition_id
 WHERE i.character_id=$1 AND i.id=$2 AND i.bag_slot IS NOT NULL AND i.quantity=1 FOR UPDATE OF i`,[characterId,itemId,revisionId]);
 const target=row?questUpgradeDestination(step,{...row.data,id:row.definition_id},row.upgrade_level,(await publishedCeiling(c))(row.definition_id,row.data)):null;
 if(target===null)throw Error('quest_upgrade_item_unavailable');
 await c.query('UPDATE inventory_items SET upgrade_level=$3 WHERE character_id=$1 AND id=$2',[characterId,itemId,target]);
 return {itemId,from:row.upgrade_level,to:target};
}

export async function listQuestUpgradeItems(c,{characterId,revisionId,step}){
 const {rows}=await c.query(`SELECT i.id,i.definition_id,i.upgrade_level,i.quality_id,i.bag_slot,d.data FROM inventory_items i
 JOIN content_definitions d ON d.revision_id=$2 AND d.kind='item' AND d.definition_id=i.definition_id
 WHERE i.character_id=$1 AND i.bag_slot IS NOT NULL AND i.quantity=1 ORDER BY i.bag_slot`,[characterId,revisionId]);
 const ceiling=await publishedCeiling(c);
 return rows.flatMap(row=>{
  const to=questUpgradeDestination(step,{...row.data,id:row.definition_id},row.upgrade_level,ceiling(row.definition_id,row.data));
  return to===null?[]:[{id:row.id,name:row.data.name??row.definition_id,from:row.upgrade_level,to,qualityId:row.quality_id,bagSlot:row.bag_slot}];
 });
}
