import {randomInt} from 'node:crypto';
import {hasFixedAverages} from '../battle/stored-plans.mjs';
import {rollWeaponAverages} from './plan-rules.mjs';
import {capsuleItemId} from '../content/storage-rules.mjs';
import {boxItemId} from '../character/character-box-id.mjs';
import {insertKi,settleKiItems} from './ki-energy.mjs';
import {publishedRevisionId,revisionItems} from '../content/content-cache.mjs';
import {allocateBagCells,bagOccupancy,fitsBag,isTallItem,lowerCells,bagSize,bagSection,inBagSection,isMaterialItem} from '../client/inventory-view.mjs';
import {allowedUpgrade} from '../content/upgrade-limit.mjs';
// Internal helpers. Caller must authorize character and own the transaction.
// The anchor stays stable while weapons, armour and training outfits reserve the square below it.
export const defaultBagCapacity=bagSize;
export const canSetInventoryUpgrade=definition=>definition?.stackable===false&&!['energia-ki','energia','materiał','uzytkowy','quest','chi','symbol','stroj','esencja','scouter','tytul','wedka'].includes(definition.slot);
async function lockCharacter(c,id){
 const q=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[id]);
 if(!q.rowCount)throw Error('Character missing');
}
export async function listInventory(c,characterId){
 return (await c.query('SELECT id,definition_id,quality_id,upgrade_level,quantity,bag_slot,equipment_slot,attributes FROM inventory_items WHERE character_id=$1 ORDER BY bag_slot NULLS LAST,equipment_slot,id',[characterId])).rows;
}
export async function loadBagRows(c,characterId,revisionId=null){
 const {rows}=await c.query(`SELECT i.id,i.definition_id,i.bag_slot,d.slot FROM inventory_items i LEFT JOIN LATERAL (
  SELECT x.data->>'slot' AS slot FROM content_definitions x
  -- Id rewizji idą najpierw, żeby klucz (revision_id,kind,definition_id) zawężał od pierwszej kolumny.
  WHERE x.revision_id=ANY(ARRAY(SELECT id FROM content_revisions WHERE status='published' UNION ALL SELECT $2::uuid))
   AND x.kind='item' AND x.definition_id=i.definition_id
  -- Opublikowana wygrywa z $2.
  ORDER BY x.revision_id IS NOT DISTINCT FROM $2 LIMIT 1
 ) d ON true WHERE i.character_id=$1 AND i.bag_slot IS NOT NULL ORDER BY i.bag_slot`,[characterId,revisionId]);
 return rows.map(({slot,...row})=>({...row,definition:{slot}}));
}
// Identyczny stos materiału w jego części plecaka: dokłada się do niego bez nowego pola.
export async function stackRow(c,characterId,{definitionId,qualityId,upgradeLevel=0,attributes={}},section){
 const {rows:[row]}=await c.query('SELECT id,bag_slot FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND quality_id=$3 AND upgrade_level=$4 AND attributes=$5::jsonb AND bag_slot>=$6 AND bag_slot<$7 ORDER BY bag_slot,id LIMIT 1 FOR UPDATE',[characterId,definitionId,qualityId,upgradeLevel,JSON.stringify(attributes),...section]);
 return row;
}
export async function nextBagCell(c,{characterId,revisionId=null,definitionId='',slot,capacity=defaultBagCapacity,preferred=null}){
 const {used}=bagOccupancy(await loadBagRows(c,characterId,revisionId),capacity);
 const material=isMaterialItem(definitionId,{slot}),[start,end]=bagSection(material,capacity),tall=isTallItem(slot);
 if(preferred!==null&&inBagSection(preferred,material,capacity)&&fitsBag(used,preferred,tall,end))return preferred;
 const [cell]=allocateBagCells(used,tall,1,end,start);
 if(cell===undefined)throw Error('Inventory full');
 return cell;
}
// Stos, który migracja zakładek odesłała na pocztę: te same wiersze (id, ilości, bonusy, powiązanie) wracają na jedno pole.
export async function restoreStack(c,{characterId,revisionId,attachment:{definitionId,qualityId,upgradeLevel=0,attributes={},rows}}){
 await lockCharacter(c,characterId);
 const slot=(await revisionItems(c,revisionId)).get(definitionId)?.slot;
 const stack=await stackRow(c,characterId,{definitionId,qualityId,upgradeLevel,attributes},bagSection(isMaterialItem(definitionId,{slot})));
 const cell=stack?.bag_slot??await nextBagCell(c,{characterId,revisionId,definitionId,slot});
 const {rows:result}=await c.query(`INSERT INTO inventory_items(id,character_id,definition_id,quality_id,upgrade_level,attributes,bag_slot,quantity)
   SELECT r.id,$1,$2,$3,$4,$5::jsonb,$6,r.quantity FROM jsonb_to_recordset($7::jsonb) AS r(id uuid,quantity numeric) RETURNING id,bag_slot,quantity`,[characterId,definitionId,qualityId,upgradeLevel,JSON.stringify(attributes),cell,JSON.stringify(rows)]);
 return result;
}
// Przypisane do postaci (nagrody z zadań, zakupy za SM): bez targu, handlarza i wspólnego magazynu.
// Kula z przypisaną energią w kole też, żeby nie dało się jej wynieść w kuli.
export const isBound=attributes=>!!(attributes?.dragonBound||Object.values(attributes?.wheel??{}).some(e=>e?.dragonBound)||attributes?.marks?.some(m=>m.dragonBound));
export async function grantItem(c,{characterId,revisionId,definitionId,qualityId,quantity=1,capacity,upgradeLevel=0,bound=false}){
 if(!Number.isSafeInteger(upgradeLevel)||upgradeLevel<0||upgradeLevel>10||!Number.isSafeInteger(quantity)||quantity<1||quantity>1000000||!Number.isSafeInteger(capacity)||capacity<1||capacity>100000)throw Error('Invalid inventory grant');
 await lockCharacter(c,characterId);
 upgradeLevel=await allowedUpgrade(c,definitionId,upgradeLevel);
 const def=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revisionId,definitionId]);
 if(!def.rowCount)throw Error('Unknown item');
 const d=def.rows[0].data;
 if(!Array.isArray(d.qualityIds)||!d.qualityIds.includes(qualityId)||typeof d.stackable!=='boolean'||(upgradeLevel>0&&!canSetInventoryUpgrade(d)))throw Error('Invalid item definition or quality');
 // Energie KI mają własny ekwipunek i nie zajmują plecaka.
 if(d.slot==='energia-ki'){
  const rows=[];for(let i=0;i<quantity;i++)rows.push(await insertKi(c,characterId,{definitionId,quality:qualityId,level:upgradeLevel,bound}));
  return rows;
 }
 const {used}=bagOccupancy(await loadBagRows(c,characterId,revisionId),capacity);
 const count=d.stackable?1:quantity;
 const section=bagSection(isMaterialItem(definitionId,d),capacity);
 const slots=allocateBagCells(used,isTallItem(d.slot),count,section[1],section[0]);
 if(slots.length!==count){
  const stack=d.stackable&&await stackRow(c,characterId,{definitionId,qualityId,upgradeLevel,attributes:bound?{dragonBound:true}:{}},section);
  if(!stack)throw Error('Inventory full');
  await c.query('UPDATE inventory_items SET quantity=quantity+$2 WHERE id=$1',[stack.id,quantity]);
  return [{...stack,quantity:String(quantity)}];
 }
 // Allocate the already-validated slots in one statement, preserving result order.
 const {rows:result}=await c.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,upgrade_level) SELECT $1,$2,$3,$4,slot,$6 FROM unnest($5::integer[]) AS s(slot) RETURNING id,bag_slot,quantity',[characterId,definitionId,qualityId,d.stackable?quantity:1,slots,upgradeLevel]);
 if(hasFixedAverages(definitionId)){
  const rolls=result.map(({id})=>({id,plans:rollWeaponAverages(()=>randomInt(1000000000)/1000000000)}));
  await c.query(`UPDATE inventory_items i SET attributes=i.attributes||jsonb_build_object('plans',r.plans)
    FROM jsonb_to_recordset($1::jsonb) AS r(id uuid,plans jsonb) WHERE i.id=r.id`,[JSON.stringify(rolls)]);
 }
 if(bound)await c.query(`UPDATE inventory_items SET attributes=attributes||'{"dragonBound":true}'::jsonb WHERE id=ANY($1::uuid[])`,[result.map(r=>r.id)]);
 result.sort((a,b)=>a.bag_slot-b.bag_slot);
 return result;
}
// Wiersze stosu z pola, na którym leży wskazany przedmiot (ilość w polu to ich suma); on sam pierwszy.
export async function stackRows(c,characterId,itemId){
 const {rows}=await c.query('SELECT id,definition_id,quality_id,upgrade_level,quantity,attributes FROM inventory_items WHERE character_id=$1 AND bag_slot=(SELECT bag_slot FROM inventory_items WHERE id=$2 AND character_id=$1) ORDER BY id<>$2,id FOR UPDATE',[characterId,itemId]);
 if(!rows.length)throw Error('Item not in bag');
 return rows.filter(row=>stackKey(row)===stackKey(rows[0]));
}
export const stackTotal=rows=>rows.reduce((sum,row)=>sum+BigInt(row.quantity),0n);
// „Zniszcz” z menu przedmiotu: domyślnie jedna sztuka stosu z plecaka (nie z wyposażenia).
// expected to stos widziany przez gracza: drugie, równoległe kliknięcie widzi już inny i nic nie niszczy.
export async function destroyBagItem(c,{characterId,itemId,quantity=1,expected}){
 await lockCharacter(c,characterId);
 const rows=await stackRows(c,characterId,itemId),[item]=rows;
 // Kapsuła CC jest przypisana do postaci, która ją zapłaciła.
 if(item.definition_id===capsuleItemId||item.definition_id==='kolekcjoner-gwiazd'||item.definition_id===boxItemId)throw Error('Item is bound');
 const total=stackTotal(rows);
 if(expected!==undefined&&BigInt(expected)!==total)throw Error('stack_changed');
 let left=BigInt(quantity);
 if(left<1n||left>total)throw Error('not_enough_items');
 for(const row of rows){
  if(!left)break;
  const has=BigInt(row.quantity),take=left<has?left:has;left-=take;
  if(take===has)await c.query('DELETE FROM inventory_items WHERE id=$1',[row.id]);
  else await c.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1',[row.id,(has-take).toString()]);
 }
 return {...item,destroyed:Number(quantity)};
}
// Stos jak w głównej wersji: identyczne sztuki (przedmiot, jakość, ulepszenie, bonusy) dzielą jedno pole.
export const stackKey=row=>JSON.stringify([row.definition_id,row.quality_id,row.upgrade_level,row.attributes??{}]);
// Czyste wyliczenie porządkowania: łączy rozdzielone stosy i rozsuwa różne przedmioty z jednego pola.
export function planRestack(rows,capacity=defaultBagCapacity){
 const groups=new Map();
 for(const row of rows){const key=stackKey(row);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
 const amount=row=>BigInt(row.quantity);
 // Mniejszy stos pierwszy: po ulepszeniu jednej sztuki zostaje ona na polu, a reszta się przesuwa.
 const ordered=[...groups.values()].map(members=>({members,total:members.reduce((sum,row)=>sum+amount(row),0n)}))
  .sort((a,b)=>a.total<b.total?-1:a.total>b.total?1:0);
 const taken=new Set(),homeless=[];
 for(const group of ordered){
  const material=isMaterialItem(group.members[0].definition_id,group.members[0].definition);
  const cells=new Map();
  for(const row of group.members)cells.set(row.bag_slot,(cells.get(row.bag_slot)??0n)+amount(row));
  // shortcut: wiersze nie mają daty dodania, więc przy remisie ilości wygrywa niższe pole.
  group.cell=[...cells].sort((a,b)=>a[1]>b[1]?-1:a[1]<b[1]?1:a[0]-b[0]).map(([cell])=>cell).find(cell=>!taken.has(cell)&&inBagSection(cell,material,capacity));
  if(group.cell===undefined)homeless.push(group);else taken.add(group.cell);
 }
 const {used}=bagOccupancy(ordered.filter(g=>g.cell!==undefined).map(g=>({bag_slot:g.cell,definition:g.members[0].definition})),capacity);
 for(const group of homeless){
  // Najbliższe wolne pole na tej samej karcie, jak dbiInventoryKeepPositions w main.
  const old=group.members[0].bag_slot,page=old-old%60,tall=isTallItem(group.members[0].definition?.slot);
  const material=isMaterialItem(group.members[0].definition_id,group.members[0].definition),[start,end]=bagSection(material,capacity);
  const distance=cell=>Math.abs(Math.floor(cell/6)-Math.floor(old%60/6))*6+Math.abs(cell%6-old%6);
  const near=inBagSection(old,material,capacity)?Array.from({length:60},(_,cell)=>cell).sort((a,b)=>distance(a)-distance(b)).find(cell=>fitsBag(used,page+cell,tall,end)):undefined;
  if(near===undefined){
   [group.cell]=allocateBagCells(used,tall,1,end,start);
  }else{group.cell=page+near;used.add(group.cell);for(const cell of lowerCells(group.cell,tall))used.add(cell);}
 }
 const moves=[],merges=[];
 for(const {members,total,cell} of ordered){
  // Materiały łączymy w jeden wiersz, żeby rynek i inne operacje widziały całą ilość stosu.
  const joined=members.length>1&&members[0].definition?.stackable===true;
  if(joined)merges.push({id:members[0].id,quantity:total.toString(),remove:members.slice(1).map(row=>row.id)});
  // Bez wolnego pola w swojej części rzecz zostaje, gdzie była: porządkowanie przy odczycie nie może paść.
  for(const row of joined?members.slice(0,1):members)if(cell!==undefined&&row.bag_slot!==cell)moves.push({id:row.id,bag_slot:cell});
 }
 return {moves,merges};
}
export async function restackBag(c,characterId,revisionId=null){
 await lockCharacter(c,characterId);
 await settleKiItems(c,characterId);
 const {rows}=await c.query('SELECT id,definition_id,quality_id,upgrade_level,quantity,bag_slot,attributes FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL ORDER BY bag_slot,id',[characterId]);
 const items=rows.length?await revisionItems(c,revisionId??await publishedRevisionId(c)):new Map();
 const {moves,merges}=planRestack(rows.map(row=>{const data=items.get(row.definition_id);return {...row,definition:{slot:data?.slot,stackable:data?.stackable}};}));
 for(const {id,quantity,remove} of merges){
  await c.query('DELETE FROM inventory_items WHERE character_id=$1 AND id=ANY($2::uuid[])',[characterId,remove]);
  await c.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1',[id,quantity]);
 }
 for(const {id,bag_slot} of moves)await c.query('UPDATE inventory_items SET bag_slot=$2 WHERE id=$1',[id,bag_slot]);
}
export async function moveBagItem(c,{characterId,itemId,destination,capacity,revisionId}){
 if(!Number.isSafeInteger(capacity)||capacity<1||capacity>100000||!Number.isSafeInteger(destination)||destination<0||destination>=capacity)throw Error('Invalid bag slot');
 await lockCharacter(c,characterId);
 const rows=await loadBagRows(c,characterId,revisionId),item=rows.find(row=>row.id===itemId);
 if(!item)throw Error('Item not in bag');
 if(item.bag_slot===destination)return;
 if(!inBagSection(destination,isMaterialItem(item.definition_id,item.definition),capacity))throw Error('wrong_bag_section');
 // Przenosimy cały stos z pola, nie tylko wskazaną sztukę.
 const {used}=bagOccupancy(rows.filter(row=>row.bag_slot!==item.bag_slot),capacity);
 if(!fitsBag(used,destination,isTallItem(item.definition.slot),capacity))throw Error('Bag slot occupied');
 await c.query('UPDATE inventory_items SET bag_slot=$3 WHERE character_id=$1 AND bag_slot=$2',[characterId,item.bag_slot,destination]);
}
