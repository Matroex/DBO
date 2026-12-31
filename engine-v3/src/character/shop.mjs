// Handel z NPC: serwer sprawdza, że postać stoi przy handlarzu, i sam liczy ceny.
import {emptyShopRules,validateShopRules,salePrice} from '../content/shop-rules.mjs';
import {kiSellPrice,kiTradeable} from '../inventory/ki-energy.mjs';
import {lockWorldGameplay} from '../battle/world-gameplay-lock.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {isBound,grantItem,restackBag,defaultBagCapacity} from '../inventory/repository.mjs';
import {itemTooltipView,loadItemViewRules} from '../inventory/item-view.mjs';
import {travelling} from './travel.mjs';
import {publishedRevisionId,revisionItems} from '../content/content-cache.mjs';
import {loadResolvedEquipment} from '../battle/player-snapshot.mjs';
import {validateItemScalingRules} from '../../dist/domain/item-scaling.js';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';

export const tradeRange=120; // gra pokazuje rozmowę od 60 px; zapas na ostatni krok
export const published="SELECT d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND ";
export const qualityOf=d=>d.qualityIds?.includes('common')?'common':d.qualityIds?.[0];

// Bonus „Ceny u handlarzy” z założonych przedmiotów; dotyczy tylko kupowania.
export const discounted=(price,pct)=>Math.max(1,Math.ceil(price*(100-Math.min(100,Math.max(0,pct)))/100));
async function merchantDiscount(c,characterId,revisionId,rules){
 if(!revisionId)return 0;
 rules??=await loadItemViewRules(c,revisionId);
 if(!rules.item_scaling)return 0;
 const items=await loadResolvedEquipment(c,characterId,revisionId,validateItemScalingRules(rules.item_scaling),rules.sign_bonuses);
 return sumEquipment(items.map(i=>i.resolved),['merchantDiscountPct']);
}
export class ShopService{
 constructor(pool,{loadMap}){Object.assign(this,{pool,loadMap});}
 // Kowal dziedziczy po handlarzu: podmienia te trzy rzeczy.
 npcField='traderId';
 tooFar='trader_too_far';
 /** @returns {Promise<any>} */
 async npc(c,traderId){
  const {rows:[row]}=await c.query(published+"d.kind='combat_rules' AND d.definition_id='shops'");
  const rules=validateShopRules(row?.data??emptyShopRules());
  const trader=rules.traders.find(t=>t.id===traderId);
  if(!trader)throw Error('trader_unavailable');
  return {rules,trader};
 }
 async locked(accountId,characterId,npcId,fn){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
   if(!own.rowCount)throw Error('not_found');
   await lockWorldGameplay(c);
   if(await travelling(c,characterId))throw Error('travel_active');
   const busy=await c.query("SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running'",[characterId]);
   if(busy.rowCount)throw Error('shop_busy');
   const context=await this.npc(c,npcId);
   const {rows:[here]}=await c.query('SELECT map_id,position_x,position_y FROM character_world_location WHERE character_id=$1',[characterId]);
   const map=here?await this.loadMap(c,here.map_id):null;
   if(!(map?.npc??[]).some(n=>n[this.npcField]===npcId&&Math.hypot(n.x-here.position_x,n.y-here.position_y)<=tradeRange))throw Error(this.tooFar);
   const result=await fn(c,context);
   await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 /** @returns {Promise<any>} */
 async view(c,characterId,{rules,trader},counted){
  const revisionId=await publishedRevisionId(c);
  await restackBag(c,characterId,revisionId);
  const bag=(await c.query('SELECT definition_id FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL',[characterId])).rows.map(r=>r.definition_id);
  const defs=await revisionItems(c,revisionId);
  const viewRules=await loadItemViewRules(c,revisionId);
  // Rabat policzony przy kupnie jest aktualny (kupno nie rusza założonych rzeczy), chyba że w międzyczasie opublikowano nową treść.
  const discount=counted&&counted.revisionId===revisionId?counted.discount:await merchantDiscount(c,characterId,revisionId,viewRules);
  const stock=trader.stock.flatMap(({itemId,price})=>{
   const d=defs.get(itemId);if(!d)return [];
   const item={definition_id:itemId,quality_id:qualityOf(d),upgrade_level:0,attributes:{},quantity:'1',
    definition:{name:d.name,slot:d.slot,stackable:d.stackable,requiredLevel:d.requiredLevel??1,requiredRace:d.requiredRace??null,...(d.requiredRaces?{requiredRaces:d.requiredRaces}:{}),image:typeof d.image==='string'?d.image:null,description:typeof d.description==='string'?d.description:''}};
   const view=itemTooltipView(viewRules,item,d);if(view)item.view=view;
   return [{...item,price:discounted(price,discount)}];
  });
  const prices={};
  for(const id of bag){const price=salePrice(rules,id,defs.get(id));if(price)prices[id]=price;}
  const {rows:[wallet]}=await c.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[characterId]);
  return {trader:{id:trader.id,name:trader.name,greeting:trader.greeting},gold:String(wallet?.balance??0),stock,prices};
 }
 // Powtórzona operacja (np. po zerwanym połączeniu) nic nie robi drugi raz.
 async once(c,characterId,operationId,action,target,apply){
  const {rows:[done]}=await c.query('SELECT action,target FROM character_item_operation_receipts WHERE character_id=$1 AND operation_id=$2',[characterId,operationId]);
  if(done){if(done.action!==action||done.target!==target)throw Error('item_operation_conflict');return;}
  await apply();
  await c.query("INSERT INTO character_item_operation_receipts(character_id,operation_id,action,target,result) VALUES($1,$2,$3,$4,'{}'::jsonb)",[characterId,operationId,action,target]);
 }
 read(accountId,characterId,traderId){return this.locked(accountId,characterId,traderId,(c,shop)=>this.view(c,characterId,shop));}
 buy(accountId,characterId,traderId,{itemId,quantity,price,operationId}){
  return this.locked(accountId,characterId,traderId,async(c,shop)=>{
   let counted; // puste przy powtórzonej operacji: wtedy rabat liczy view
   await this.once(c,characterId,operationId,'shop_buy',itemId+':'+quantity,async()=>{
    const row=shop.trader.stock.find(s=>s.itemId===itemId);
    if(!row)throw Error('item_unavailable');
    const revisionId=await publishedRevisionId(c);
    counted={revisionId,discount:await merchantDiscount(c,characterId,revisionId)};
    if(discounted(row.price,counted.discount)!==price)throw Error('price_changed');
    const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
    const {rows:[def]}=await c.query(published+"d.kind='item' AND d.definition_id=$1",[itemId]);
    if(!def)throw Error('item_unavailable');
    await changeWallet(c,{characterId,currencyId:'gold',delta:-BigInt(price)*BigInt(quantity),operationId,reason:'shop_buy:'+itemId});
    await grantItem(c,{characterId,revisionId:revision.id,definitionId:itemId,qualityId:qualityOf(def.data),quantity,capacity:defaultBagCapacity});
   });
   return this.view(c,characterId,shop,counted);
  });
 }
 // Sprzedaje całe stosy z plecaka; założonych przedmiotów nie rusza.
 sell(accountId,characterId,traderId,{itemIds,total,operationId}){
  return this.locked(accountId,characterId,traderId,async(c,shop)=>{
   await this.once(c,characterId,operationId,'shop_sell',[...itemIds].sort().join(','),async()=>{
    const {rows}=await c.query('SELECT id,definition_id,quality_id,bag_slot,quantity,attributes FROM inventory_items WHERE character_id=$1 AND id=ANY($2::uuid[]) AND equipment_slot IS NULL FOR UPDATE',[characterId,itemIds]);
    if(rows.length!==itemIds.length)throw Error('item_unavailable');
    const defs=new Map((await c.query(published+"d.kind='item' AND d.definition_id=ANY($1::text[])",[rows.map(r=>r.definition_id)])).rows.map(r=>[r.definition_id,r.data]));
    let sum=0n;
    for(const row of rows){
     const d=defs.get(row.definition_id);
     // Energie KI: od epickiej po 100 złota; poza plecakiem leżą tylko one.
     const price=d?.slot==='energia-ki'?kiTradeable(row.quality_id)&&kiSellPrice:row.bag_slot!==null&&salePrice(shop.rules,row.definition_id,d);
     if(isBound(row.attributes)||!price)throw Error('item_not_sellable');
     sum+=BigInt(price)*BigInt(row.quantity);
    }
    if(sum.toString()!==total)throw Error('price_changed');
    await c.query('DELETE FROM inventory_items WHERE character_id=$1 AND id=ANY($2::uuid[])',[characterId,itemIds]);
    await changeWallet(c,{characterId,currencyId:'gold',delta:sum,operationId,reason:'shop_sell'});
   });
   return this.view(c,characterId,shop);
  });
 }
}

const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
export const isUuid=v=>typeof v==='string'&&new RegExp('^'+uuid+'$','i').test(v);
const conflicts=['travel_active','shop_busy','trader_unavailable','trader_too_far','item_unavailable','item_not_sellable','price_changed','item_operation_conflict','world_publication_busy','smith_unavailable','smith_too_far','not_enough_dust','invalid_exchange','hunter_unavailable','hunter_too_far','hunter_day_conflict','hunter_not_ready','hunter_quest_unavailable','quest_reward_unsupported','quest_stat_missing','keeper_unavailable','keeper_too_far','not_enough_remnants','item_bound','storage_full','cell_occupied','wrong_bag_section','warehouse_locked','no_capsule','no_capsule_ingredient','capsule_maxed','storage_changed','warehouse_page_locked','premium_unavailable','premium_owned','premium_limit','kai_unavailable','kai_too_far','ascension_locked','ascension_resource_missing','quest_choice_required','quest_choice_unavailable'];
const walletErrors={'Insufficient funds':'not_enough_gold','Inventory full':'inventory_full'};
const zeniSegment='premium';

export function parseTrade(action,input){
 if(!input||typeof input!=='object'||!isUuid(input.operationId)||Object.keys(input).length!==(action==='buy'?4:3))return null;
 if(action==='buy')return typeof input.itemId==='string'&&input.itemId.length<=128&&Number.isSafeInteger(input.quantity)&&input.quantity>=1&&input.quantity<=1000&&Number.isSafeInteger(input.price)&&input.price>=1?input:null;
 const ids=input.itemIds;
 return Array.isArray(ids)&&ids.length>=1&&ids.length<=2000&&ids.every(isUuid)&&new Set(ids).size===ids.length&&typeof input.total==='string'&&/^[0-9]{1,30}$/.test(input.total)?input:null;
}
export const shopHandler=(auth,service)=>npcHandler(auth,service,{segment:'shop',actions:['buy','sell'],parse:parseTrade});
// Rozmowy z NPC: GET czyta okno, POST wykonuje jedną z akcji.
export function npcHandler(auth,service,{segment,actions,parse}){
 const route=new RegExp('^/api/v1/characters/('+uuid+')/'+segment+'/([a-z0-9-]{1,64})(?:/('+actions.join('|')+'))?$','i');
 const reply=(status,body)=>({status,body});
 return async(req,path)=>{
  const m=route.exec(path);if(!m)return null;
  const [,characterId,traderId,action]=m;
  if(req.method!==(action?'POST':'GET'))return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:action?'POST':'GET'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  let input;
  if(action)try{
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>131072)throw Error();chunks.push(chunk);}
   input=parse(action,JSON.parse(Buffer.concat(chunks).toString('utf8')));
   if(!input)throw Error();
  }catch{return reply(400,{error:'invalid_request'});}
  try{
   return reply(200,await(action?service[action](account.id,characterId,traderId,input):service.read(account.id,characterId,traderId)));
  }catch(e){
   if(e.message==='not_found')return reply(404,{error:'not_found'});
   if(walletErrors[e.message])return reply(409,{error:segment===zeniSegment&&e.message==='Insufficient funds'?'not_enough_zeni':walletErrors[e.message]});
   if(conflicts.includes(e.message))return reply(409,{error:e.message});
   throw e;
  }
 };
}
