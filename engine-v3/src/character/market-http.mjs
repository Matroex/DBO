import {loadMarketRules} from '../content/market-rules.mjs';
import {changeMarket,contractCommission} from './market.mjs';
import {cardItemIds} from '../content/card-rules.mjs';
import {publishedCardRules} from './cards.mjs';
import {isBound} from '../inventory/repository.mjs';
import {describeBoxes} from './character-box.mjs';
import {itemTooltipView,loadItemViewRules,itemDefinitionView} from '../inventory/item-view.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/market(?:\/(\d{1,7}))?$/i;
export async function marketView(pool,accountId,id,page=1){
 if(!Number.isSafeInteger(page)||page<1||page>1000000)throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  if(!(await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[id,accountId])).rowCount)throw Error('not_found');
  const cards=await publishedCardRules(c),hidden=cards?.enabled?[]:cardItemIds;
  // Oferta karty usuniętej z listy nie jest do kupienia: znika z targu, a wystawca widzi ją w swoich i może wycofać.
  const known=cards?.cards.map(x=>x.id)??[];
  const {rows:[count]}=await c.query("SELECT count(*)::text AS total FROM market_offers WHERE status='open' AND definition_id<>ALL($1::text[]) AND (attributes->>'cardId' IS NULL OR attributes->>'cardId'=ANY($2::text[]))",[hidden,known]);
  const columns="o.id,o.seller_id,s.name AS seller_name,o.buyer_id,b.name AS buyer_name,o.definition_id,o.quality_id,o.upgrade_level,o.quantity,o.attributes,o.price,o.commission_bps,o.status,o.created_at,o.settled_at,COALESCE(d.data->>'name',o.definition_id) AS name,d.data->>'slot' AS slot,d.data->>'image' AS image,d.data AS definition_data";
  const joins=" FROM market_offers o JOIN characters s ON s.id=o.seller_id LEFT JOIN characters b ON b.id=o.buyer_id LEFT JOIN content_revisions r ON r.status='published' LEFT JOIN content_definitions d ON d.revision_id=r.id AND d.kind='item' AND d.definition_id=o.definition_id";
  const {rows:offers}=await c.query("SELECT "+columns+joins+" WHERE o.status='open' AND o.definition_id<>ALL($2::text[]) AND (o.attributes->>'cardId' IS NULL OR o.attributes->>'cardId'=ANY($3::text[])) ORDER BY o.created_at DESC,o.id DESC LIMIT 20 OFFSET $1",[(page-1)*20,hidden,known]);
  const {rows:ownOffers}=await c.query("SELECT "+columns+joins+" WHERE o.status='open' AND o.seller_id=$1 ORDER BY o.created_at DESC,o.id DESC",[id]);
  const {rows:history}=await c.query("SELECT "+columns+joins+" WHERE o.status='sold' AND (o.seller_id=$1 OR o.buyer_id=$1) ORDER BY o.settled_at DESC,o.id DESC LIMIT 100",[id]);
  const {rows:items}=await c.query("SELECT i.id,i.definition_id,i.quality_id,i.upgrade_level,i.quantity,i.bag_slot,i.attributes,COALESCE(d.data->>'name',i.definition_id) AS name,d.data AS definition_data FROM inventory_items i JOIN content_revisions r ON r.status='published' JOIN content_definitions d ON d.revision_id=r.id AND d.kind='item' AND d.definition_id=i.definition_id WHERE i.character_id=$1 AND i.equipment_slot IS NULL AND i.definition_id NOT LIKE 'quest-%' AND lower(d.data->>'slot') NOT IN ('quest','questitem','fabularny') AND (d.data->>'slot'='energia-ki' AND i.quality_id IN ('epic','legendary','mythic') OR i.bag_slot IS NOT NULL AND d.data->>'slot'<>'energia-ki' AND COALESCE(d.data->'tradeable','true'::jsonb)<>'false'::jsonb) AND COALESCE(d.data->'questItem','false'::jsonb)='false'::jsonb ORDER BY i.bag_slot",[id]);
  const {rows:[wallet]}=await c.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[id]);
  const base=await loadMarketRules(c),rules={...base,commissionBps:await contractCommission(c,id,base.commissionBps)};
  // Dymki przedmiotów w Handlu jak w głównej wersji (api.inspect): definicja + statystyki.
  const viewRules=await loadItemViewRules(c);
  const sellableItems=items.filter(row=>!isBound(row.attributes)&&!hidden.includes(row.definition_id));
  for(const row of [...offers,...ownOffers,...history,...sellableItems]){
   const d=row.definition_data;delete row.definition_data;
   if(!d)continue;
   row.definition=itemDefinitionView(d,{},row);
   const view=itemTooltipView(viewRules,row,d);if(view)row.view=view;
  }
  // Oferta karty z albumu pokazuje nazwę i ilustrację karty, nie przedmiotu „Karta DBOIdle”.
  for(const row of [...offers,...ownOffers,...history]){
   if(!row.attributes?.cardId)continue;
   const card=cards?.cards.find(x=>x.id===row.attributes.cardId);
   if(!card){row.name='Karta usunięta z listy';if(row.definition)row.definition={...row.definition,name:row.name};delete row.view;continue;}
   const name=card.name+(row.attributes.holo?' (Holo)':'');
   row.name=name;row.card={color:card.color,rarity:card.rarity,holo:row.attributes.holo};
   row.definition={...row.definition,name,...card.image&&{image:card.image}};delete row.view;
  }
  // Historia sprzedaży to sam tekst, a jej skrzynie mogą się kumulować: nie opisujemy ich.
  await describeBoxes(c,[...offers,...ownOffers,...sellableItems],undefined,viewRules);
  await c.query('COMMIT');return {rules,offers,ownOffers,history,items:sellableItems,gold:wallet?.balance??'0',total:count.total,page,pageSize:20};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
export function marketHandler(auth,pool){
 return async(req,path)=>{
  const match=pattern.exec(path);if(!match)return null;
  const [,id,page]=match;
  if(req.method!=='GET'&&(req.method!=='POST'||page!==undefined))return {status:405,headers:{Allow:page?'GET':'GET, POST'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return {status:401,body:{error:'unauthorized'}};
  try{
   if(req.method==='GET')return {status:200,body:await marketView(pool,account.id,id,page===undefined?1:Number(page))};
   let input;
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error();chunks.push(chunk);}
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!(input.action==='list'?['action','operationId','itemId','quantity','price','expectedCommissionBps']:input.action==='listCard'?['action','operationId','cardId','holo','quantity','price','expectedCommissionBps']:['action','operationId','offerId']).includes(k)))throw Error();
    if(['list','listCard'].includes(input.action)&&(!Number.isInteger(input.expectedCommissionBps)||input.expectedCommissionBps<0||input.expectedCommissionBps>10000))throw Error();
   }catch{return {status:400,body:{error:'invalid_request'}};}
   return {status:200,body:await changeMarket(pool,account.id,id,input)};
  }catch(e){
   const errors={invalid_request:400,not_found:404,market_forbidden:403,market_invalid_item:409,market_unavailable:409,market_commission_conflict:409,market_listing_limit:409,operation_conflict:409,cards_disabled:409,card_unavailable:409,'Inventory full':409,'Insufficient funds':409,'Wallet overflow':409,'Operation conflict':409};
   if(Object.hasOwn(errors,e.message))return {status:errors[e.message],body:{error:e.message}};throw e;
  }
 };
}
