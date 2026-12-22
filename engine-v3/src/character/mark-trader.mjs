// Mistrz Znaków: Sakwa za Szczątki znaków oraz Oczyszczacz i Zaciągnięcie energii za złoto.
import {ShopService,npcHandler,published,isUuid} from './shop.mjs';
import {loadMarkRules} from '../inventory/marks.mjs';
import {add} from '../inventory/usable-items.mjs';
import {consumeMaterials} from '../inventory/upgrade.mjs';
import {restackBag} from '../inventory/repository.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {markBagId,markRemnantsId,markCleanerId,markSiphonId} from '../client/marks.mjs';

const tools=[markCleanerId,markSiphonId];
const priceOf=(rules,itemId)=>itemId===markCleanerId?rules.cleanerPrice:rules.siphonPrice;

export class MarkTraderService extends ShopService{
 npcField='markTraderId';
 tooFar='keeper_too_far';
 async npc(c,keeperId){
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  const rules=await loadMarkRules(c,revision.id),keeper=rules?.keepers.find(k=>k.id===keeperId);
  if(!keeper)throw Error('keeper_unavailable');
  return {rules,keeper,revisionId:revision.id};
 }
 async view(c,characterId,{rules,keeper}){
  await restackBag(c,characterId);
  const ids=[markBagId,markRemnantsId,...tools];
  const defs=new Map((await c.query(published+"d.kind='item' AND d.definition_id=ANY($1::text[])",[ids])).rows.map(r=>[r.definition_id,r.data]));
  const show=id=>({id,name:defs.get(id)?.name??id,image:defs.get(id)?.image??null,description:defs.get(id)?.description??''});
  const {rows:[wallet]}=await c.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[characterId]);
  const {rows:[held]}=await c.query('SELECT coalesce(sum(quantity),0)::text AS total FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL AND definition_id=$2',[characterId,markRemnantsId]);
  return {keeper,gold:String(wallet?.balance??0),remnants:held.total,
   bag:{...show(markBagId),cost:rules.bagRemnants},
   offers:tools.map(id=>({...show(id),price:priceOf(rules,id)}))};
 }
 exchange(accountId,characterId,keeperId,{quantity,cost,operationId}){
  return this.locked(accountId,characterId,keeperId,async(c,context)=>{
   await this.once(c,characterId,operationId,'mark_trade','bag:'+quantity,async()=>{
    if(context.rules.bagRemnants!==cost)throw Error('price_changed');
    let bound;
    try{bound=await consumeMaterials(c,characterId,null,[{id:markRemnantsId,count:BigInt(cost)*BigInt(quantity)}]);}
    catch(e){throw e.message==='Insufficient upgrade materials'?Error('not_enough_remnants'):e;}
    await add(c,characterId,context.revisionId,markBagId,quantity,null,bound);
   });
   return this.view(c,characterId,context);
  });
 }
 buy(accountId,characterId,keeperId,{itemId,quantity,price,operationId}){
  return this.locked(accountId,characterId,keeperId,async(c,context)=>{
   await this.once(c,characterId,operationId,'mark_trade',itemId+':'+quantity,async()=>{
    if(priceOf(context.rules,itemId)!==price)throw Error('price_changed');
    if(price>0)await changeWallet(c,{characterId,currencyId:'gold',delta:-BigInt(price)*BigInt(quantity),operationId,reason:'mark_trade:'+itemId});
    await add(c,characterId,context.revisionId,itemId,quantity);
   });
   return this.view(c,characterId,context);
  });
 }
}

const whole=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function parseMarkTrade(action,input){
 if(!input||typeof input!=='object'||!isUuid(input.operationId)||!whole(input.quantity,1,1000))return null;
 const size=Object.keys(input).length;
 if(action==='exchange')return size===3&&whole(input.cost,1,1e9)?input:null;
 return size===4&&tools.includes(input.itemId)&&whole(input.price,0,1e12)?input:null;
}
export const markTraderHandler=(auth,service)=>npcHandler(auth,service,{segment:'mark-trader',actions:['exchange','buy'],parse:parseMarkTrade});
