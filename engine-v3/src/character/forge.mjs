// Kowal NPC: wymiana smoczego pyłu na wyższy. Zasięg, ceny i zapas sprawdza serwer.
import {ShopService,npcHandler,published,qualityOf,isUuid} from './shop.mjs';
import {emptyForgeRules,validateForgeRules,exchangeCost} from '../content/forge-rules.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {consumeMaterials} from '../inventory/upgrade.mjs';
import {grantItem,restackBag,defaultBagCapacity} from '../inventory/repository.mjs';

export class ForgeService extends ShopService{
 npcField='smithId';
 tooFar='smith_too_far';
 async npc(c,smithId){
  const {rows:[row]}=await c.query(published+"d.kind='combat_rules' AND d.definition_id='blacksmiths'");
  const rules=validateForgeRules(row?.data??emptyForgeRules());
  const smith=rules.smiths.find(s=>s.id===smithId);
  if(!smith)throw Error('smith_unavailable');
  return {rules,smith};
 }
 async view(c,characterId,{rules,smith}){
  await restackBag(c,characterId);
  const ids=rules.tiers.map(t=>t.itemId);
  const owned=new Map((await c.query('SELECT definition_id,sum(quantity)::text AS total FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL AND definition_id=ANY($2::text[]) GROUP BY definition_id',[characterId,ids])).rows.map(r=>[r.definition_id,r.total]));
  const defs=new Map((await c.query(published+"d.kind='item' AND d.definition_id=ANY($1::text[])",[ids])).rows.map(r=>[r.definition_id,r.data]));
  const {rows:[wallet]}=await c.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[characterId]);
  return {smith,gold:String(wallet?.balance??0),tiers:rules.tiers.map(t=>({...t,image:typeof defs.get(t.itemId)?.image==='string'?defs.get(t.itemId).image:null,owned:owned.get(t.itemId)??'0'}))};
 }
 exchange(accountId,characterId,smithId,{from,to,quantity,dust,gold,operationId}){
  return this.locked(accountId,characterId,smithId,async(c,shop)=>{
   await this.once(c,characterId,operationId,'dust_exchange',from+'>'+to+':'+quantity,async()=>{
    const cost=exchangeCost(shop.rules,from,to,quantity);
    if(!cost)throw Error('invalid_exchange');
    if(cost.dust.toString()!==dust||cost.gold.toString()!==gold)throw Error('price_changed');
    const source=shop.rules.tiers[from].itemId,target=shop.rules.tiers[to].itemId;
    const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
    const {rows:[def]}=await c.query(published+"d.kind='item' AND d.definition_id=$1",[target]);
    if(!def)throw Error('item_unavailable');
    let bound;
    try{bound=await consumeMaterials(c,characterId,null,[{id:source,count:cost.dust}]);}
    catch(e){throw e.message==='Insufficient upgrade materials'?Error('not_enough_dust'):e;}
    if(cost.gold>0n)await changeWallet(c,{characterId,currencyId:'gold',delta:-cost.gold,operationId,reason:'dust_exchange:'+target});
    await grantItem(c,{characterId,revisionId:revision.id,definitionId:target,qualityId:qualityOf(def.data),quantity,capacity:defaultBagCapacity,bound});
   });
   return this.view(c,characterId,shop);
  });
 }
}

export function parseExchange(action,input){
 if(!input||typeof input!=='object'||Object.keys(input).length!==6||!isUuid(input.operationId))return null;
 const whole=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max,digits=v=>typeof v==='string'&&/^[0-9]{1,30}$/.test(v);
 return whole(input.from,0,3)&&whole(input.to,0,3)&&whole(input.quantity,1,1000)&&digits(input.dust)&&digits(input.gold)?input:null;
}
export const forgeHandler=(auth,service)=>npcHandler(auth,service,{segment:'forge',actions:['exchange'],parse:parseExchange});
