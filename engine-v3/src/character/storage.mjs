// Bulma: wspólny magazyn konta i przenośna kapsuła postaci. Ceny, opłaty i miejsce sprawdza serwer.
import {randomUUID} from 'node:crypto';
import {ShopService,npcHandler,published,qualityOf,isUuid} from './shop.mjs';
import {tradeable} from './market.mjs';
import {emptyStorageRules,validateStorageRules,capsuleSlots,capsuleItemId,warehouseCells,warehousePages} from '../content/storage-rules.mjs';
import {hasEffect,warehouseExtraId} from './premium-effects.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {consumeMaterials} from '../inventory/upgrade.mjs';
import {isBound,grantItem,restackBag,stackKey,defaultBagCapacity} from '../inventory/repository.mjs';
import {bagOccupancy,fitsBag,allocateBagCells,isTallItem,lowerCells,bagSection,isMaterialItem} from '../client/inventory-view.mjs';
import {itemDefinitionView,itemTooltipView,loadItemViewRules} from '../inventory/item-view.mjs';
import {describeBoxes} from './character-box.mjs';
import {publishedRevisionId,revisionItems} from '../content/content-cache.mjs';

const fields='id,definition_id,quality_id,upgrade_level,quantity,attributes';
// Nazwy kolumn tylko z tego zestawu trafiają do SQL.
const owners={warehouse:'account_id',capsule:'character_id'};

// Pole docelowe dla całego stosu: identyczny stos, wskazane pole albo pierwsze wolne.
export function placeStack(target,moving,cell,capacity,locked=[],start=0){
 const key=stackKey(moving),tall=isTallItem(moving.definition?.slot);
 const {used}=bagOccupancy(target.map(row=>({bag_slot:row.cell,definition:row.definition})),capacity);
 for(const n of locked)used.add(n);
 if(cell===null){
  const same=target.find(row=>row.cell>=start&&row.cell<capacity&&!locked.includes(row.cell)&&stackKey(row)===key);
  if(same)return same.cell;
  const [free]=allocateBagCells(used,tall,1,capacity,start);
  if(free===undefined)throw Error('storage_full');
  return free;
 }
 const here=target.filter(row=>row.cell===cell);
 if(locked.includes(cell)||(here.length?here.some(row=>stackKey(row)!==key):!fitsBag(used,cell,tall,capacity)))throw Error('cell_occupied');
 return cell;
}

async function rowsIn(c,place,characterId,owner,revisionId){
 const {rows}=place==='bag'
  ?await c.query('SELECT '+fields+',bag_slot AS cell FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL ORDER BY bag_slot,id',[characterId])
  :await c.query('SELECT '+fields+',cell FROM stored_items WHERE '+owners[place]+'=$1 ORDER BY cell,id',[owner]);
 const defs=await revisionItems(c,revisionId??await publishedRevisionId(c));
 return rows.map(row=>({...row,definition:defs.get(row.definition_id)??{}}));
}
// Ten sam opis przedmiotu, który dostaje ekwipunek, żeby okna pokazywały dymki.
async function shown(c,rows,revisionId){
 const viewRules=await loadItemViewRules(c,revisionId);
 return describeBoxes(c,rows.map(({definition:d,cell,...row})=>{
  const item={...row,bag_slot:cell,quantity:String(row.quantity),definition:itemDefinitionView(d,{name:d.name??row.definition_id},row)};
  if(isBound(row.attributes))item.definition.description=[item.definition.description,'Przypisano do postaci.'].filter(Boolean).join(' ');
  const view=d.slot?itemTooltipView(viewRules,item,d):null;if(view)item.view=view;
  return item;
 }),revisionId,viewRules);
}
// Zakładki V i VI z Premium: bez aktywnego rozszerzenia nie da się z nich wyjąć ani włożyć.
const warehouseBaseCells=warehouseCells;
export const warehouseAllCells=(warehousePages+2)*60;
async function state(c,characterId){
 const {rows:[row]}=await c.query('SELECT warehouse,capsule_level,capsule_pages FROM character_storage WHERE character_id=$1',[characterId]);
 return {warehouse:row?.warehouse??false,level:row?.capsule_level??null,pages:row?.capsule_pages??0};
}

// Przenosi cały stos z pola między plecakiem a schowkiem (albo przestawia go w schowku).
export async function moveStored(c,{characterId,box,owner,capacity,locked=[],from,to,itemId,cell}){
 await restackBag(c,characterId);
 const source=await rowsIn(c,from,characterId,owner);
 const item=source.find(row=>row.id===itemId);
 if(!item)throw Error('item_unavailable');
 if(from===box&&box==='warehouse'&&item.cell>=capacity)throw Error('warehouse_page_locked');
 const stack=source.filter(row=>row.cell===item.cell),ids=stack.map(row=>row.id);
 // Przypisane wolno włożyć do kapsuły (należy do postaci), ale nie do magazynu konta.
 if(to!=='bag'&&stack.some(row=>to==='warehouse'&&isBound(row.attributes)||!tradeable(row.definition_id,row.definition)))throw Error('item_bound');
 const target=from===to?source.filter(row=>row.cell!==item.cell):await rowsIn(c,to,characterId,owner);
 let goal;
 // Plecak dzieli się na części, magazyn i kapsuła nie.
 const [start,end]=to==='bag'?bagSection(isMaterialItem(item.definition_id,item.definition)):[0,capacity];
 if(to==='bag'&&cell!==null&&(cell<start||cell>=end))throw Error('wrong_bag_section');
 try{goal=placeStack(target,item,cell,end,to==='bag'?[]:locked,start);}
 catch(e){throw to==='bag'&&e.message==='storage_full'?Error('Inventory full'):e;}
 if(from===to){
  if(from!=='bag')await c.query('UPDATE stored_items SET cell=$2 WHERE id=ANY($1::uuid[])',[ids,goal]);
  return;
 }
 if(to==='bag'){
  await c.query('INSERT INTO inventory_items(character_id,bag_slot,'+fields+') SELECT $2,$3,'+fields+' FROM stored_items WHERE id=ANY($1::uuid[])',[ids,characterId,goal]);
  await c.query('DELETE FROM stored_items WHERE id=ANY($1::uuid[])',[ids]);
  // Po magazynie porządkuje zaraz StorageService.view; widok kapsuły plecaka nie rusza.
  if(box==='capsule')await restackBag(c,characterId);
 }else{
  await c.query('INSERT INTO stored_items('+owners[box]+',cell,'+fields+') SELECT $2,$3,'+fields+' FROM inventory_items WHERE id=ANY($1::uuid[])',[ids,owner,goal]);
  await c.query('DELETE FROM inventory_items WHERE id=ANY($1::uuid[])',[ids]);
 }
}

async function rulesOf(c){
 const {rows:[row]}=await c.query(published+"d.kind='combat_rules' AND d.definition_id='keepers'");
 return validateStorageRules(row?.data??emptyStorageRules());
}
// Pierwsza strona rośnie u Bulmy, kolejne (z Premium) mają zawsze 60 pól; zamknięte pola pierwszej strony są zablokowane.
export function capsuleLayout(rules,level,pages){
 const base=capsuleSlots(rules,level);
 return pages?{slots:(pages+1)*60,locked:Array.from({length:60-base},(_,i)=>base+i)}:{slots:base,locked:[]};
}
async function capsuleView(c,characterId,rules,level,pages){
 const revisionId=await publishedRevisionId(c);
 const rows=await rowsIn(c,'capsule',characterId,characterId,revisionId),layout=capsuleLayout(rules,level,pages);
 // Po zmniejszeniu slotów w kreatorze rzeczy spoza zakresu nadal da się wyjąć.
 const slots=Math.max(layout.slots,...rows.map(r=>r.cell+1+6*((lowerCells(0,isTallItem(r.definition.slot))??[]).length)));
 return {slots,locked:layout.locked,items:await shown(c,rows,revisionId)};
}
async function pay(c,characterId,price,expected,reason){
 if(price!==expected)throw Error('price_changed');
 if(price>0)await changeWallet(c,{characterId,currencyId:'gold',delta:-BigInt(price),operationId:randomUUID(),reason});
}
const save=(c,characterId,column,value)=>c.query('INSERT INTO character_storage(character_id,'+column+') VALUES($1,$2) ON CONFLICT(character_id) DO UPDATE SET '+column+'=excluded.'+column,[characterId,value]);

export class StorageService extends ShopService{
 npcField='keeperId';
 tooFar='keeper_too_far';
 async npc(c,keeperId){
  const rules=await rulesOf(c),keeper=rules.keepers.find(k=>k.id===keeperId);
  if(!keeper)throw Error('keeper_unavailable');
  return {rules,keeper};
 }
 async view(c,characterId,{rules,keeper}){
  const revisionId=await publishedRevisionId(c);
  await restackBag(c,characterId,revisionId);
  const own=await state(c,characterId),level=own.level;
  const {rows:[account]}=await c.query('SELECT account_id FROM characters WHERE id=$1',[characterId]);
  const items=own.warehouse?await shown(c,await rowsIn(c,'warehouse',characterId,account.account_id,revisionId),revisionId):[];
  const extra=await hasEffect(c,characterId,warehouseExtraId);
  const {rows:[wallet]}=await c.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[characterId]);
  const ingredient=(await revisionItems(c,revisionId)).get(rules.ingredientId);
  const {rows:[held]}=await c.query('SELECT coalesce(sum(quantity),0)::text AS total FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL AND definition_id=$2',[characterId,rules.ingredientId]);
  return {keeper,gold:String(wallet?.balance??0),
   warehouse:{paid:own.warehouse,price:rules.warehousePrice,text:rules.warehouseText,pages:warehousePages+2,openPages:warehousePages+(extra?2:0),items},
   capsule:{level,buyPrice:rules.capsulePrice,text:rules.capsuleText,slots:capsuleLayout(rules,level??0,own.pages).slots-capsuleLayout(rules,level??0,own.pages).locked.length,slotsPerUpgrade:rules.upgradeSlots,
    upgradePrice:level===null?null:rules.upgradePrices[level]??null,
    ingredient:{name:ingredient?.name??rules.ingredientId,image:ingredient?.image??null,owned:held.total}}};
 }
 async change(accountId,characterId,keeperId,apply){
  return this.locked(accountId,characterId,keeperId,async(c,context)=>{
   // Magazyn dzielą postacie konta, więc jedno konto zmienia go po kolei.
   await c.query('SELECT pg_advisory_xact_lock(21472043,hashtext($1))',[accountId]);
   await apply(c,context,await state(c,characterId));
   return this.view(c,characterId,context);
  });
 }
 // Powtórzone kliknięcie po udanej opłacie nic już nie pobiera.
 unlock(accountId,characterId,keeperId,{price}){
  return this.change(accountId,characterId,keeperId,async(c,{rules},own)=>{
   if(own.warehouse)return;
   await pay(c,characterId,rules.warehousePrice,price,'storage_warehouse');
   await save(c,characterId,'warehouse',true);
  });
 }
 capsule(accountId,characterId,keeperId,{price}){
  return this.change(accountId,characterId,keeperId,async(c,{rules},own)=>{
   if(own.level!==null)return;
   try{await consumeMaterials(c,characterId,null,[{id:rules.ingredientId,count:1n}]);}
   catch(e){throw e.message==='Insufficient upgrade materials'?Error('no_capsule_ingredient'):e;}
   await pay(c,characterId,rules.capsulePrice,price,'storage_capsule');
   const revisionId=await publishedRevisionId(c);
   const def=(await revisionItems(c,revisionId)).get(capsuleItemId);
   if(!def)throw Error('item_unavailable');
   await grantItem(c,{characterId,revisionId,definitionId:capsuleItemId,qualityId:qualityOf(def),quantity:1,capacity:defaultBagCapacity});
   await save(c,characterId,'capsule_level',0);
  });
 }
 upgrade(accountId,characterId,keeperId,{level,price}){
  return this.change(accountId,characterId,keeperId,async(c,{rules},own)=>{
   if(own.level===null)throw Error('no_capsule');
   if(own.level!==level)throw Error('storage_changed');
   if(level>=rules.upgradePrices.length||capsuleSlots(rules,level)>=capsuleSlots(rules,level+1))throw Error('capsule_maxed');
   await pay(c,characterId,rules.upgradePrices[level],price,'storage_upgrade');
   await save(c,characterId,'capsule_level',level+1);
  });
 }
 move(accountId,characterId,keeperId,input){
  return this.change(accountId,characterId,keeperId,async(c,context,own)=>{
   if(!own.warehouse)throw Error('warehouse_locked');
   const capacity=await hasEffect(c,characterId,warehouseExtraId)?warehouseAllCells:warehouseBaseCells;
   await moveStored(c,{...input,characterId,box:'warehouse',owner:accountId,capacity});
  });
 }
}

// Kapsułę otwiera się w ekwipunku, więc nie wymaga stania przy Bulmie.
export class CapsuleService{
 constructor(pool){this.pool=pool;}
 async run(accountId,characterId,apply){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
   if(!own.rowCount)throw Error('not_found');
   const {level,pages}=await state(c,characterId);
   if(level===null)throw Error('no_capsule');
   const rules=await rulesOf(c);
   await apply?.(c,capsuleLayout(rules,level,pages));
   const result=await capsuleView(c,characterId,rules,level,pages);
   await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 read(accountId,characterId){return this.run(accountId,characterId);}
 move(accountId,characterId,_,input){
  return this.run(accountId,characterId,(c,{slots,locked})=>moveStored(c,{...input,characterId,box:'capsule',owner:characterId,capacity:slots,locked}));
 }
}

const price=v=>Number.isSafeInteger(v)&&v>=0;
const moveInput=(input,box)=>[input.from,input.to].every(p=>p==='bag'||p===box)&&(input.from===box||input.to===box)
 &&isUuid(input.itemId)&&(input.cell===null||Number.isSafeInteger(input.cell)&&input.cell>=0&&input.cell<warehouseAllCells);
export function parseStorage(box){
 return (action,input)=>{
  if(!input||typeof input!=='object'||Array.isArray(input))return null;
  const size=Object.keys(input).length;
  if(action==='move')return size===4&&moveInput(input,box)?input:null;
  if(action==='upgrade')return size===2&&price(input.price)&&Number.isSafeInteger(input.level)&&input.level>=0?input:null;
  return size===1&&price(input.price)?input:null;
 };
}
export const storageHandler=(auth,service)=>npcHandler(auth,service,{segment:'storage',actions:['unlock','capsule','upgrade','move'],parse:parseStorage('warehouse')});
// Ścieżka /capsule/own, żeby użyć tej samej obsługi co rozmowy z NPC.
export const capsuleHandler=(auth,service)=>npcHandler(auth,service,{segment:'capsule',actions:['move'],parse:parseStorage('capsule')});
