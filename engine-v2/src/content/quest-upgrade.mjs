// Quest upgrades are scripted rewards, not paid/random smith attempts.
export function questUpgradeDestination(step,definition,level){
 const p=step.upgradePolicy;
 if(step.requirement!=='upgrade'||step.count!==1||definition?.stackable!==false||typeof definition.slot!=='string'||!Number.isSafeInteger(level)||level<0||level>=10)return null;
 if(p?.selection!=='any'||p.mode!=='absolute'||!Array.isArray(p.slots)||!p.slots.includes(definition.slot)||!Number.isSafeInteger(p.value)||p.value>10||p.value<=level)return null;
 return p.value;
}
export async function applyQuestUpgrade(c,{characterId,revisionId,step,itemId}){
 if(typeof itemId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(itemId))throw Error('quest_upgrade_selection_required');
 const {rows:[row]}=await c.query(`SELECT i.id,i.upgrade_level,d.data FROM inventory_items i
 JOIN content_definitions d ON d.revision_id=$3 AND d.kind='item' AND d.definition_id=i.definition_id
 WHERE i.character_id=$1 AND i.id=$2 AND i.bag_slot IS NOT NULL AND i.quantity=1 FOR UPDATE OF i`,[characterId,itemId,revisionId]);
 const target=row?questUpgradeDestination(step,row.data,row.upgrade_level):null;
 if(target===null)throw Error('quest_upgrade_item_unavailable');
 await c.query('UPDATE inventory_items SET upgrade_level=$3 WHERE character_id=$1 AND id=$2',[characterId,itemId,target]);
 return {itemId,from:row.upgrade_level,to:target};
}
