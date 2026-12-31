import {loadMarketRules,marketCommission} from '../content/market-rules.mjs';
import {createHash} from 'node:crypto';
import {nextBagCell,stackRow,isBound} from '../inventory/repository.mjs';
import {bagSection,isMaterialItem} from '../client/inventory-view.mjs';
import {kiTradeable,assertKiRoom} from '../inventory/ki-energy.mjs';
import {hasEffect} from './premium-effects.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {cardItemId,cardItemIds} from '../content/card-rules.mjs';
import {addCards,takeCards,publishedCardRules} from './cards.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const validId=v=>typeof v==='string'&&uuid.test(v);
const maxOpenOffers=100;
export const tradeable=(id,d)=>!!d&&id!=='kapsula-cc'&&!id.startsWith('quest-')&&!['quest','questitem','fabularny'].includes(String(d.slot).toLowerCase())&&!d.questItem&&d.tradeable!==false;
// Energie KI są handlowe od jakości epickiej (definicja ma tradeable:false, bo niższych nie wolno).
export const sellable=(id,d,quality)=>d?.slot==='energia-ki'?kiTradeable(quality):tradeable(id,d);
// Umowa z Handlarzem: prowizja od wystawienia o połowę mniejsza.
export const contractCommission=async(c,characterId,bps)=>await hasEffect(c,characterId,'umowa-handlarza')?Math.floor(bps/2):bps;
export async function changeMarket(pool,accountId,characterId,input){
 if(!validId(characterId)||!input||!['list','listCard','buy','cancel'].includes(input.action)||!validId(input.operationId)||(input.action==='listCard'?typeof input.cardId!=='string'||input.cardId.length>64||typeof input.holo!=='boolean':!validId(input.action==='list'?input.itemId:input.offerId)))throw Error('invalid_request');
 characterId=characterId.toLowerCase();
 const listCard=input.action==='listCard',listing=input.action==='list'||listCard;
 input={...input,operationId:input.operationId.toLowerCase(),...(listCard?{}:listing?{itemId:input.itemId.toLowerCase()}:{offerId:input.offerId.toLowerCase()})};
 if(listing&&(!Number.isSafeInteger(input.quantity)||input.quantity<1||input.quantity>4000||!Number.isSafeInteger(input.price)||input.price<1||input.price>999999999999))throw Error('invalid_request');
 const hash=createHash('sha256').update(JSON.stringify(listCard?[input.action,input.cardId,input.holo,input.quantity,input.price]:listing?[input.action,input.itemId,input.quantity,input.price]:[input.action,input.offerId])).digest('hex');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[characterId,accountId]);
  if(!own.rowCount)throw Error('not_found');
  const seller=listing?null:(await c.query('SELECT seller_id FROM market_offers WHERE id=$1',[input.offerId])).rows[0]?.seller_id;
  await c.query('SELECT id FROM characters WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[seller?[characterId,seller]:[characterId]]);
  if(!(await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[characterId,accountId])).rowCount)throw Error('not_found');
  const {rows:[previous]}=await c.query('SELECT request_hash,result FROM market_operations WHERE character_id=$1 AND operation_id=$2',[characterId,input.operationId]);
  if(previous){if(previous.request_hash!==hash)throw Error('operation_conflict');await c.query('COMMIT');return {...previous.result,replayed:true};}
  let result;
  if(listing){
   const base=await loadMarketRules(c),rules={...base,commissionBps:await contractCommission(c,characterId,base.commissionBps)};
   if(input.expectedCommissionBps!==undefined&&input.expectedCommissionBps!==rules.commissionBps)throw Error('market_commission_conflict');
   if(input.quantity>rules.maxQuantity||input.price>rules.maxPrice)throw Error('market_listing_limit');
   const {rows:[open]}=await c.query("SELECT count(*)::int AS total FROM market_offers WHERE seller_id=$1 AND status='open'",[characterId]);
   if(open.total>=maxOpenOffers)throw Error('market_listing_limit');
   if(listCard){
    const cards=await publishedCardRules(c);
    if(!cards?.enabled)throw Error('cards_disabled');
    if(!cards.cards.some(x=>x.id===input.cardId))throw Error('card_unavailable');
    await takeCards(c,characterId,input.cardId,input.holo,input.quantity,{trade:true});
    const {rows:[offer]}=await c.query("INSERT INTO market_offers(seller_id,definition_id,quality_id,upgrade_level,quantity,attributes,price,commission_bps) VALUES($1,$2,'common',0,$3,$4::jsonb,$5,$6) RETURNING id",[characterId,cardItemId,input.quantity,JSON.stringify({cardId:input.cardId,holo:input.holo}),input.price,rules.commissionBps]);
    result={offerId:offer.id,status:'open',commissionBps:rules.commissionBps};
   }else{
   const {rows:[item]}=await c.query("SELECT i.*,d.data FROM inventory_items i JOIN content_revisions r ON r.status='published' JOIN content_definitions d ON d.revision_id=r.id AND d.kind='item' AND d.definition_id=i.definition_id WHERE i.id=$1 AND i.character_id=$2 AND i.equipment_slot IS NULL AND (i.bag_slot IS NOT NULL OR d.data->>'slot'='energia-ki') FOR UPDATE OF i",[input.itemId,characterId]);
   if(item&&cardItemIds.includes(item.definition_id)&&!(await publishedCardRules(c))?.enabled)throw Error('cards_disabled');
   if(!item||isBound(item.attributes)||!sellable(item.definition_id,item.data,item.quality_id)||typeof item.data.stackable!=='boolean'||!item.data.qualityIds?.includes(item.quality_id)||BigInt(item.quantity)<BigInt(input.quantity)||(!item.data.stackable&&input.quantity!==1))throw Error('market_invalid_item');
   const {rows:[offer]}=await c.query('INSERT INTO market_offers(seller_id,definition_id,quality_id,upgrade_level,quantity,attributes,price,commission_bps) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8) RETURNING id',[characterId,item.definition_id,item.quality_id,item.upgrade_level,input.quantity,JSON.stringify(item.attributes),input.price,rules.commissionBps]);
   if(BigInt(item.quantity)===BigInt(input.quantity))await c.query('DELETE FROM inventory_items WHERE id=$1',[item.id]);
   else await c.query('UPDATE inventory_items SET quantity=quantity-$2 WHERE id=$1',[item.id,input.quantity]);
   result={offerId:offer.id,status:'open',commissionBps:rules.commissionBps};
   }
  }else{
   const {rows:[offer]}=await c.query('SELECT * FROM market_offers WHERE id=$1 FOR UPDATE',[input.offerId]);
   if(!offer||offer.status!=='open')throw Error('market_unavailable');
   const cancel=input.action==='cancel';
   if(cancel!==(offer.seller_id===characterId))throw Error('market_forbidden');
   const {rows:[def]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=$1",[offer.definition_id]);
   if(!cancel&&(!sellable(offer.definition_id,def?.data,offer.quality_id)||typeof def.data.stackable!=='boolean'||!def.data.qualityIds?.includes(offer.quality_id)||(!def.data.stackable&&BigInt(offer.quantity)!==1n)))throw Error('market_invalid_item');
   // Wycofać ofertę można zawsze; kupić coś z kart tylko przy włączonym systemie.
   if(!cancel&&cardItemIds.includes(offer.definition_id)){
    const cards=await publishedCardRules(c);
    if(!cards?.enabled)throw Error('cards_disabled');
    // Karty usuniętej z listy nie da się kupić; wystawca może ją wycofać.
    if(offer.attributes.cardId&&!cards.cards.some(x=>x.id===offer.attributes.cardId))throw Error('card_unavailable');
   }
   // Karta z albumu wraca albo trafia do albumu, nie do plecaka.
   const card=offer.attributes.cardId;
   const energy=def?.data.slot==='energia-ki';
   if(energy)await assertKiRoom(c,characterId,offer.definition_id,offer.quality_id);
   // Identyczny stos przyjmuje zakup także przy pełnej części plecaka.
   const held=def?.data.stackable&&!card?await stackRow(c,characterId,{definitionId:offer.definition_id,qualityId:offer.quality_id,upgradeLevel:offer.upgrade_level,attributes:offer.attributes},bagSection(isMaterialItem(offer.definition_id,def.data))):null;
   const slot=energy||card?null:held?held.bag_slot:await nextBagCell(c,{characterId,definitionId:offer.definition_id,slot:def?.data.slot});
   const price=BigInt(offer.price),fee=marketCommission(price,offer.commission_bps),net=price-fee;
   if(!cancel){
    const debit=await changeWallet(c,{characterId,currencyId:'gold',delta:-price,operationId:offer.id,reason:'market_buy'});
    if(debit.replayed)throw Error('operation_conflict');
    if(net>0n){const credit=await changeWallet(c,{characterId:offer.seller_id,currencyId:'gold',delta:net,operationId:offer.id,reason:'market_sell'});if(credit.replayed)throw Error('operation_conflict');}
   }
   const item=card?await addCards(c,characterId,card,offer.attributes.holo,Number(offer.quantity)).then(()=>null)
    :(await c.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,upgrade_level,quantity,attributes,bag_slot) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7) RETURNING id',[characterId,offer.definition_id,offer.quality_id,offer.upgrade_level,offer.quantity,JSON.stringify(offer.attributes),slot])).rows[0];
   const status=cancel?'cancelled':'sold';
   await c.query('UPDATE market_offers SET status=$2,buyer_id=$3,settled_at=now() WHERE id=$1',[offer.id,status,cancel?null:characterId]);
   result={offerId:offer.id,...item&&{itemId:item.id},status,fee:cancel?'0':fee.toString(),net:cancel?'0':net.toString()};
  }
  await c.query('INSERT INTO market_operations(character_id,operation_id,request_hash,result) VALUES($1,$2,$3,$4::jsonb)',[characterId,input.operationId,hash,JSON.stringify(result)]);
  await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
