import {shopTooltip,titleId} from '../character/dragon-shop.mjs';
import {loadUsableRules} from '../content/usable-rules.mjs';
import {loadFishingRules} from '../content/fishing-rules.mjs';
import {publishedRevisionId,revisionContent,revisionItems} from '../content/content-cache.mjs';
import {openUsableItem,canOpenItem,forgetItemId,givesItems,operationPattern} from './usable-items.mjs';
import {settleSpiritJob} from '../character/spirit-session.mjs';
import {defaultBagCapacity,listInventory,moveBagItem,destroyBagItem,restackBag,grantItem,isBound} from './repository.mjs';
import {equipItem,unequipItem} from './equipment.mjs';
import {useOnItem,grantMarkRemnants} from './marks.mjs';
import {changeOrb,orbView,orbBars} from './ki-orb.mjs';
import {kiInsert,kiRemove,kiMerge,kiImprove,kiBurn,kiKinds} from './ki-energy.mjs';
import {readDashboardMetrics} from '../character/dashboard-metrics.mjs';
import {itemDefinitionView,itemTooltipView,loadItemViewRules} from './item-view.mjs';
import {itemCategories} from '../client/item-categories.mjs';
import {packKiStore} from '../client/inventory-view.mjs';
import {parseBook,rewinderId} from '../character/technique-books.mjs';
import {loadChestRules} from '../content/chest-rules.mjs';
import {sellable} from '../character/market.mjs';
import {boxItemId,boxCandidates,packCharacter,openCharacterBox,describeBoxes} from '../character/character-box.mjs';

const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const id=new RegExp('^'+uuid+'$','i');
const pathPattern=new RegExp('^/api/v1/characters/('+uuid+')/inventory$','i');
const errors=new Map([
 ['zen_battle_active','zen_battle_active'],['bean_not_needed','bean_not_needed'],['ascension_missing','ascension_missing'],['item_not_usable','item_not_usable'],['technique_owned','technique_owned'],['technique_book_missing','technique_book_missing'],['technique_read_today','technique_read_today'],['rewinder_no_limit','rewinder_no_limit'],['chest_key_missing','chest_key_missing'],['chest_empty','chest_empty'],['title_owned','title_owned'],['not_enough_items','not_enough_items'],['stack_changed','stack_changed'],['no_boss_cooldown','no_boss_cooldown'],['item_operation_conflict','item_operation_conflict'],['item_reward_unavailable','item_reward_unavailable'],['Item not available','item_unavailable'],['Item not in bag','item_unavailable'],
 ['Equipment slot empty','slot_empty'],['Equipment slot occupied','slot_occupied'],
 ['Required race','required_race'],['Required level','required_level'],
 ['ki_store_full','ki_store_full'],['ki_socket_taken','ki_socket_taken'],['ki_merge_pair','ki_merge_pair'],['ki_material_missing','ki_material_missing'],['ki_time_full','ki_time_full'],['ki_max_level','ki_max_level'],
 ['mark_not_allowed','mark_not_allowed'],['marks_unavailable','marks_unavailable'],
 ['orb_waiting_quality','orb_waiting_quality'],['orb_bar_not_full','orb_bar_not_full'],['orb_requirements','orb_requirements'],
 ...['box_full','box_empty','box_character','box_name_mismatch','box_blocked','box_slot_limit','box_name_taken'].map(code=>[code,code]),
 ['Wrong equipment slot','wrong_slot'],['Wrong item category','wrong_item_category'],['Inventory full','inventory_full'],['Item is bound','item_bound'],['Bag slot occupied','bag_slot_occupied'],['wrong_bag_section','wrong_bag_section']
]);
const reply=(status,body)=>({status,body});
const isCount=value=>typeof value==='string'&&/^[1-9]\d{0,39}$/.test(value);

async function grantRemnants(c,characterId,quantity,bound){
 const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
 await grantItem(c,{characterId,revisionId:revision.id,definitionId:'ki-remnants',qualityId:'common',quantity,capacity:defaultBagCapacity,bound});
}
const isId=value=>typeof value==='string'&&id.test(value);
// Akcje energii KI: energia z ekwipunku (itemId) albo z koła (orbId + kind).
function readKiAction(input,keys){
 const {action,itemId,otherId,orbId,kind,siphon,material}=input;
 const socket=isId(orbId)&&Object.hasOwn(kiKinds,kind);
 if(action==='kiInsert'&&keys===3&&isId(itemId)&&isId(orbId))return {action,itemId,orbId};
 if(action==='kiRemove'&&keys===4&&socket&&typeof siphon==='boolean')return {action,orbId,kind,siphon};
 if(action==='kiMerge'&&keys===3&&isId(itemId)&&isId(otherId))return {action,itemId,otherId};
 if(action==='kiBurn'&&keys===2&&isId(itemId))return {action,itemId};
 if(action==='kiImprove'&&['ki-pure-fragment','ki-saturation'].includes(material)){
  if(keys===3&&isId(itemId))return {action,itemId,material};
  if(keys===4&&socket)return {action,orbId,kind,material};
 }
 throw Error();
}

async function readAction(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
 const chunks=[];
 let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error();chunks.push(chunk);}
 const input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error();
 const {action,itemId,set,slot,destination,bar}=input;
 const keys=Object.keys(input).length;
 const validItem=typeof itemId==='string'&&id.test(itemId);
 if(typeof action==='string'&&action.startsWith('ki'))return readKiAction(input,keys);
 if(action==='move'&&keys===3&&validItem&&Number.isSafeInteger(destination)&&destination>=0&&destination<defaultBagCapacity)
  return {action,itemId,destination};
 if((action==='destroy'||action==='orbUpgrade')&&keys===2&&validItem)return {action,itemId};
 if(action==='destroy'&&keys===4&&validItem&&isCount(input.quantity)&&isCount(input.expected))return {action,itemId,quantity:input.quantity,expected:input.expected};
 if(action==='boxCandidates'&&keys===1)return {action};
 const operation=typeof input.operationId==='string'&&operationPattern.test(input.operationId);
 // Znak, Oczyszczacz albo Zaciągnięcie (itemId) na przedmiot (targetId); index to numer wyciąganego znaku.
 if(action==='mark'&&validItem&&operation&&isId(input.targetId)&&(keys===4||keys===5&&[0,1,2].includes(input.index)))
  return {action,itemId,targetId:input.targetId,operationId:input.operationId,...keys===5&&{index:input.index}};
 if(action==='boxOpen'&&keys===3&&validItem&&operation)return {action,itemId,operationId:input.operationId};
 if(action==='boxPack'&&keys===5&&validItem&&operation&&isId(input.targetId)&&typeof input.name==='string'&&input.name.length<=64)
  return {action,itemId,targetId:input.targetId.toLowerCase(),name:input.name,operationId:input.operationId};
 if(action==='orbTransfer'&&keys===3&&validItem&&Object.hasOwn(orbBars,bar))return {action,itemId,bar};
 if(action==='open'&&keys===3&&validItem&&typeof input.operationId==='string'&&operationPattern.test(input.operationId))return {action,itemId,operationId:input.operationId};
 if(action==='open'&&keys===4&&validItem&&operation&&[5,10].includes(input.quantity))return {action,itemId,operationId:input.operationId,quantity:input.quantity};
 const validSlot=['main','pvp'].includes(set)&&typeof slot==='string'&&/^[a-z0-9_-]{1,64}$/i.test(slot);
 if(action==='equip'&&keys===4&&validItem&&validSlot)return {action,itemId,set,slot};
 if(action==='unequip'&&keys===3&&validSlot)return {action,set,slot};
 throw Error();
}

export function inventoryHandler(auth,pool){
 return async(req,path)=>{
  const characterId=pathPattern.exec(path)?.[1];
  if(!characterId)return null;
  if(req.method!=='GET'&&req.method!=='POST')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET, POST'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  let input;
  if(req.method==='POST'){
   try{input=await readAction(req);}catch{return reply(400,{error:'invalid_request'});}
  }
  const db=await pool.connect();
  try{
   // Jedna rewizja dla porządkowania stosów i całej odpowiedzi; reszta treści gry pochodzi z pamięci pod jej kluczem.
   let revisionId=null;
   // Odczyt najpierw porządkuje stosy: przedmioty z walki, questów, poczty czy kowala trafiają na wspólne pole.
   if(!input){
    await db.query('BEGIN');
    if((await db.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,account.id])).rowCount)await restackBag(db,characterId,revisionId=await publishedRevisionId(db));
    await db.query('COMMIT');
   }
   await db.query(input?'BEGIN':'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   // Skrzynia zmienia listę postaci konta; blokada konta przed postacią, jak przy tworzeniu i usuwaniu.
   if(input?.action.startsWith('box'))await db.query('SELECT 1 FROM accounts WHERE id=$1 FOR UPDATE',[account.id]);
   const own=await db.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2'+(input?' FOR UPDATE':''),
    [characterId,account.id]);
   if(!own.rowCount){
    await db.query('ROLLBACK');
    return reply(404,{error:'not_found'});
   }
   let receipt;
   if(input){
    // Account ownership and character lock already verified. Settle elapsed learning with the old equipment before changing it.
    if(['equip','unequip','kiInsert','kiRemove','kiImprove','mark'].includes(input.action))await settleSpiritJob(db,characterId);
    const args={...input,characterId,capacity:defaultBagCapacity};
    if(input.action==='move')await moveBagItem(db,args);
    else if(input.action==='destroy'){const gone=await destroyBagItem(db,args);receipt=await grantMarkRemnants(db,characterId,gone.definition_id,!!gone.attributes?.dragonBound,gone.destroyed)??undefined;}
    else if(input.action==='mark')receipt=await useOnItem(db,args);
    // Sam odczyt listy: klient bierze tylko ją, więc bez porządkowania i opisu ekwipunku.
    else if(input.action==='boxCandidates'){
     const list=await boxCandidates(db,{...args,accountId:account.id});
     await db.query('COMMIT');
     return reply(200,{receipt:list});
    }
    else if(input.action==='boxPack')receipt=await packCharacter(db,{...args,accountId:account.id});
    else if(input.action==='boxOpen')receipt=await openCharacterBox(db,{...args,accountId:account.id});
    else if(input.action==='orbTransfer'||input.action==='orbUpgrade')await changeOrb(db,{...args,fame:Number((await readDashboardMetrics(db,characterId)).fame)});
    else if(input.action==='open')receipt=await openUsableItem(db,args);
    else if(input.action==='kiInsert')receipt=await kiInsert(db,args);
    else if(input.action==='kiRemove')receipt=await kiRemove(db,args);
    else if(input.action==='kiMerge')receipt=await kiMerge(db,args);
    else if(input.action==='kiImprove')receipt=await kiImprove(db,args);
    else if(input.action==='kiBurn')receipt=await kiBurn(db,args,grantRemnants);
    else if(input.action==='unequip')await unequipItem(db,args);
    else{
     const {rows:[revision]}=await db.query("SELECT id FROM content_revisions WHERE status='published'");
     if(!revision)throw Error('Missing published content');
     await equipItem(db,{...args,revisionId:revision.id});
    }
   }
   if(input)await restackBag(db,characterId,revisionId=await publishedRevisionId(db));
   const items=await listInventory(db,characterId);
   const ids=[...new Set(items.map(i=>i.definition_id))];
   const byId=ids.length?await revisionItems(db,revisionId):new Map();
   const usableRules=ids.length?await revisionContent(db,revisionId,'usable-rules',()=>loadUsableRules(db,revisionId)):null;
   const rules=ids.length?await loadItemViewRules(db,revisionId):{};
   const chestRules=ids.length?await loadChestRules(db,revisionId):null;
   const chests=new Set([...chestRules?.chests??[],...chestRules?.bossChests??[]].map(x=>x.chestId));
   const meals=new Set(ids.length?(await revisionContent(db,revisionId,'fishing-rules',()=>loadFishingRules(db,revisionId))).fish.map(f=>f.friedId):[]);
   const fame=items.some(i=>byId.get(i.definition_id)?.slot==='energia')?Number((await readDashboardMetrics(db,characterId)).fame):0;
   const wornPvp=items.filter(i=>i.equipment_slot?.startsWith('pvp:')).map(i=>i.definition_id);
   for(const item of items){
    const d=byId.get(item.definition_id);
    if(d){
     const usable=d.slot==='tytul'||item.definition_id===boxItemId||meals.has(item.definition_id)||chests.has(item.definition_id)||canOpenItem(item.definition_id,usableRules);
     item.definition=itemDefinitionView(d,{usable,multi:chests.has(item.definition_id)||usable&&givesItems(item.definition_id,usableRules),category:d.category,...meals.has(item.definition_id)&&{food:true},...parseBook(item.definition_id)&&{read:true},...[rewinderId,forgetItemId].includes(item.definition_id)&&{use:true}},item);
     const description=shopTooltip(item.definition_id)??item.definition.description;
     item.definition.description=[description,(isBound(item.attributes)||item.definition_id===titleId)?'Przypisano do postaci.':''].filter(Boolean).join(' ');
     item.sellable=item.bag_slot!==null&&!isBound(item.attributes)&&sellable(item.definition_id,d,item.quality_id);
     item.definition.categories=itemCategories(item.definition_id,item.definition);
     if(d.slot==='energia')item.orb=orbView(item,fame);
     const view=itemTooltipView(rules,item,d,wornPvp);
     if(view)item.view=view;
    }
   }
   await describeBoxes(db,items,revisionId,rules);
   await db.query('COMMIT');
   return reply(200,{capacity:defaultBagCapacity,...packKiStore(items),...(receipt?{receipt}:{})});
  }catch(error){
   await db.query('ROLLBACK');
   if(errors.has(error.message))return reply(409,{error:errors.get(error.message)});
   throw error;
  }finally{db.release();}
 };
}
