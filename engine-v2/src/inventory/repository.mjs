import {allocateBagCells,bagOccupancy,fitsBag,isTallItem} from '../client/inventory-view.mjs';
// Internal helpers. Caller must authorize character and own the transaction.
// The anchor stays stable while weapons, armour and training outfits reserve the square below it.
export const defaultBagCapacity=6000;
export const canSetInventoryUpgrade=definition=>definition?.stackable===false&&!['materiał','uzytkowy','quest','chi','symbol','stroj','esencja','scouter'].includes(definition.slot);
async function lockCharacter(c,id){
 const q=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[id]);
 if(!q.rowCount)throw Error('Character missing');
}
export async function listInventory(c,characterId){
 return (await c.query('SELECT id,definition_id,quality_id,upgrade_level,quantity,bag_slot,equipment_slot,attributes FROM inventory_items WHERE character_id=$1 ORDER BY bag_slot NULLS LAST,equipment_slot,id',[characterId])).rows;
}
export async function loadBagRows(c,characterId,revisionId=null){
 const {rows}=await c.query(`SELECT i.id,i.bag_slot,d.slot FROM inventory_items i LEFT JOIN LATERAL (
  SELECT x.data->>'slot' AS slot FROM content_definitions x JOIN content_revisions r ON r.id=x.revision_id
  WHERE x.kind='item' AND x.definition_id=i.definition_id AND (r.status='published' OR x.revision_id=$2)
  ORDER BY (r.status='published') DESC LIMIT 1
 ) d ON true WHERE i.character_id=$1 AND i.bag_slot IS NOT NULL ORDER BY i.bag_slot`,[characterId,revisionId]);
 return rows.map(({slot,...row})=>({...row,definition:{slot}}));
}
export async function nextBagCell(c,{characterId,revisionId,slot,capacity=defaultBagCapacity,preferred=null}){
 const {used}=bagOccupancy(await loadBagRows(c,characterId,revisionId),capacity);
 const tall=isTallItem(slot);
 if(fitsBag(used,preferred,tall,capacity))return preferred;
 const [cell]=allocateBagCells(used,tall,1,capacity);
 if(cell===undefined)throw Error('Inventory full');
 return cell;
}
export async function grantItem(c,{characterId,revisionId,definitionId,qualityId,quantity=1,capacity,upgradeLevel=0}){
 if(!Number.isSafeInteger(upgradeLevel)||upgradeLevel<0||upgradeLevel>10||!Number.isSafeInteger(quantity)||quantity<1||quantity>1000000||!Number.isSafeInteger(capacity)||capacity<1||capacity>100000)throw Error('Invalid inventory grant');
 await lockCharacter(c,characterId);
 const def=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revisionId,definitionId]);
 if(!def.rowCount)throw Error('Unknown item');
 const d=def.rows[0].data;
 if(!Array.isArray(d.qualityIds)||!d.qualityIds.includes(qualityId)||typeof d.stackable!=='boolean'||(upgradeLevel>0&&!canSetInventoryUpgrade(d)))throw Error('Invalid item definition or quality');
 const {used}=bagOccupancy(await loadBagRows(c,characterId,revisionId),capacity);
 const count=d.stackable?1:quantity;
 const slots=allocateBagCells(used,isTallItem(d.slot),count,capacity);
 if(slots.length!==count)throw Error('Inventory full');
 // Allocate the already-validated slots in one statement, preserving result order.
 const {rows:result}=await c.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,upgrade_level) SELECT $1,$2,$3,$4,slot,$6 FROM unnest($5::integer[]) AS s(slot) RETURNING id,bag_slot,quantity',[characterId,definitionId,qualityId,d.stackable?quantity:1,slots,upgradeLevel]);
 result.sort((a,b)=>a.bag_slot-b.bag_slot);
 return result;
}
// „Zniszcz” z menu przedmiotu w głównej wersji: usuwa cały stos z plecaka (nie z wyposażenia).
export async function destroyBagItem(c,{characterId,itemId}){
 await lockCharacter(c,characterId);
 const q=await c.query('DELETE FROM inventory_items WHERE id=$1 AND character_id=$2 AND bag_slot IS NOT NULL',[itemId,characterId]);
 if(!q.rowCount)throw Error('Item not in bag');
}
export async function moveBagItem(c,{characterId,itemId,destination,capacity,revisionId}){
 if(!Number.isSafeInteger(capacity)||capacity<1||capacity>100000||!Number.isSafeInteger(destination)||destination<0||destination>=capacity)throw Error('Invalid bag slot');
 await lockCharacter(c,characterId);
 const rows=await loadBagRows(c,characterId,revisionId),item=rows.find(row=>row.id===itemId);
 if(!item)throw Error('Item not in bag');
 if(item.bag_slot===destination)return;
 const {used}=bagOccupancy(rows,capacity,itemId);
 if(!fitsBag(used,destination,isTallItem(item.definition.slot),capacity))throw Error('Bag slot occupied');
 await c.query('UPDATE inventory_items SET bag_slot=$2 WHERE id=$1',[itemId,destination]);
}
