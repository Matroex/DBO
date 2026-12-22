// Wieża Mocy (task [38]): stan ekranu, start wspinaczki, reset, nagrody za progi i sprzedaż zaznaczonych.
// Przerwanie i „Weź wszystko” to zwykłe world-battle/stop i world-battle/claim.
import {randomUUID} from 'node:crypto';
import {startWorldBattle} from '../battle/world-repository.mjs';
import {buildTowerStart,powerTowerEncounterId} from '../battle/power-tower.mjs';
import {publicWorldStatus,enrichWorldLoot} from '../battle/world-status-http.mjs';
import {lootSaleGold} from '../battle/world-loot-claim.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {grantItem,defaultBagCapacity} from '../inventory/repository.mjs';
import {defaultItemQuality} from '../content/item-definition.mjs';
import {loadPowerTowerRules,towerStatKeys} from '../content/power-tower-rules.mjs';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const empty={floor:0,best_floor:0,claimed_floors:[],...Object.fromEntries(towerStatKeys.map(k=>['zenkai_'+k,'0']))};
const publishedRevision=async c=>(await c.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;

export class PowerTowerService{
 constructor(pool){this.pool=pool;}
 async #own(c,accountId,characterId,lock){
  if(!uuid.test(characterId??'')||!(await c.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2'+(lock?' FOR UPDATE':''),[characterId,accountId])).rowCount)throw Error('not_found');
 }
 async #transaction(accountId,characterId,work){
  const c=await this.pool.connect();
  try{await c.query('BEGIN');await this.#own(c,accountId,characterId,true);const result=await work(c);await c.query('COMMIT');return result;}
  catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async view(accountId,characterId){
  const c=this.pool;
  await this.#own(c,accountId,characterId);
  const revisionId=await publishedRevision(c),rules=await loadPowerTowerRules(c,revisionId);
  const tower=(await c.query('SELECT * FROM character_power_tower WHERE character_id=$1',[characterId])).rows[0]??empty;
  // Trwająca wspinaczka albo zakończona z nieodebranym łupem.
  const {rows:[row]}=await c.query(`SELECT id,encounter_id,status,version,state,revision_id FROM active_world_battles WHERE character_id=$1 AND encounter_id=$2
   AND (status='running' OR (state->'lootClaimed' IS DISTINCT FROM 'true'::jsonb AND CASE WHEN jsonb_typeof(state->'pendingLoot')='array' THEN jsonb_array_length(state->'pendingLoot')>0 ELSE false END))
   ORDER BY (status='running') DESC,created_at DESC LIMIT 1`,[characterId,powerTowerEncounterId]);
  const items=rules.rewards.flatMap(r=>r.items.map(i=>i.itemId));
  const names=new Map(items.length?(await c.query("SELECT definition_id,data->>'name' AS name FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=ANY($2::text[])",[revisionId,items])).rows.map(r=>[r.definition_id,r.name]):[]);
  const rewards=[...rules.rewards].sort((a,b)=>a.floor-b.floor).map(r=>({floor:r.floor,gold:r.gold,zeni:r.zeni,items:r.items.map(i=>({name:names.get(i.itemId)??i.itemId,quantity:i.quantity})),
   earned:r.floor<=tower.best_floor,claimed:tower.claimed_floors.includes(r.floor)}));
  return {floor:tower.floor,bestFloor:tower.best_floor,zenkai:Object.fromEntries(towerStatKeys.map(k=>[k,tower['zenkai_'+k]])),resetZeni:rules.resetZeni,
   rewards,earnedCount:rewards.filter(r=>r.earned).length,battle:row?await enrichWorldLoot(c,row,publicWorldStatus(row)):null};
 }
 async start(accountId,characterId){
  await this.#own(this.pool,accountId,characterId);
  await startWorldBattle(this.pool,{characterId,accountId,encounterId:powerTowerEncounterId,prepare:buildTowerStart});
  return this.view(accountId,characterId);
 }
 // Reset tylko gdy jest co resetować, więc podwójne kliknięcie nie płaci dwa razy.
 async reset(accountId,characterId){
  await this.#transaction(accountId,characterId,async c=>{
   if((await c.query("SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running'",[characterId])).rowCount)throw Error('tower_running');
   const {resetZeni}=await loadPowerTowerRules(c);
   if(!(await c.query('UPDATE character_power_tower SET floor=0 WHERE character_id=$1 AND floor>0',[characterId])).rowCount)throw Error('tower_nothing_to_reset');
   if(resetZeni>0)await changeWallet(c,{characterId,currencyId:'zeni',delta:-BigInt(resetZeni),operationId:randomUUID(),reason:'power_tower_reset'});
  });
  return this.view(accountId,characterId);
 }
 // Wszystkie zdobyte i nieodebrane progi naraz; brak miejsca cofa całość.
 async claimRewards(accountId,characterId){
  await this.#transaction(accountId,characterId,async c=>{
   const tower=(await c.query('SELECT best_floor,claimed_floors FROM character_power_tower WHERE character_id=$1',[characterId])).rows[0];
   const revisionId=await publishedRevision(c),rules=await loadPowerTowerRules(c,revisionId);
   const due=rules.rewards.filter(r=>tower&&r.floor<=tower.best_floor&&!tower.claimed_floors.includes(r.floor));
   if(!due.length)throw Error('tower_no_rewards');
   for(const reward of due){
    for(const item of reward.items){
     const {rows:[def]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revisionId,item.itemId]);
     const qualityId=defaultItemQuality(def?.data);
     if(!qualityId)throw Error('tower_reward_invalid');
     await grantItem(c,{characterId,revisionId,definitionId:item.itemId,qualityId,quantity:item.quantity,capacity:defaultBagCapacity});
    }
    for(const currencyId of ['gold','zeni'])if(reward[currencyId]>0)await changeWallet(c,{characterId,currencyId,delta:BigInt(reward[currencyId]),operationId:randomUUID(),reason:'power_tower_floor:'+reward.floor});
   }
   await c.query('UPDATE character_power_tower SET claimed_floors=claimed_floors||$2::integer[] WHERE character_id=$1',[characterId,due.map(r=>r.floor)]);
  });
  return this.view(accountId,characterId);
 }
 // „Sprzedaj zaznaczone”: reszta zostaje na liście. Wersja walki chroni przed sprzedaniem innych pozycji przy powtórzeniu.
 async sell(accountId,characterId,{battleId,version,sell}){
  if(!uuid.test(battleId??'')||typeof version!=='string'||!Array.isArray(sell)||!sell.length||sell.length>1000||new Set(sell).size!==sell.length)throw Error('invalid_request');
  await this.#transaction(accountId,characterId,async c=>{
   const {rows:[row]}=await c.query('SELECT * FROM active_world_battles WHERE id=$1 AND character_id=$2 AND encounter_id=$3 FOR UPDATE',[battleId,characterId,powerTowerEncounterId]);
   if(!row)throw Error('not_found');
   const state=row.state,loot=state.pendingLoot??[];
   if(row.status!=='finished')throw Error('tower_running');
   if(String(row.version)!==version||state.lootClaimed===true)throw Error('tower_loot_changed');
   if(sell.some(i=>!Number.isSafeInteger(i)||i<0||i>=loot.length))throw Error('invalid_request');
   let gold=0n;
   for(const index of sell)gold+=await lootSaleGold(c,row.revision_id,loot[index]);
   state.pendingLoot=loot.filter((_,index)=>!sell.includes(index));
   await changeWallet(c,{characterId,currencyId:'gold',delta:gold,operationId:randomUUID(),reason:'world_loot_sale'});
   await c.query('UPDATE active_world_battles SET state=$2::jsonb,version=version+1,updated_at=now() WHERE id=$1',[battleId,JSON.stringify(state)]);
  });
  return this.view(accountId,characterId);
 }
}

const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/power-tower(?:\/(start|reset|rewards|sell))?$/i;
const conflicts=['tower_running','tower_nothing_to_reset','tower_no_rewards','tower_reward_invalid','tower_loot_changed','activity_busy','world_loot_pending','world_battle_busy','world_publication_busy'];
export function powerTowerHandler(auth,service){
 return async(req,path)=>{
  const match=pattern.exec(path);if(!match)return null;
  const [,characterId,action]=match,reply=(status,body,headers)=>({status,body,headers});
  if(req.method!==(action?'POST':'GET'))return reply(405,{error:'method_not_allowed'},{Allow:action?'POST':'GET'});
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  let input={};
  if(action)try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>16384)throw Error();chunks.push(chunk);}
   input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!input||typeof input!=='object'||Array.isArray(input))throw Error();
  }catch{return reply(400,{error:'invalid_request'});}
  try{
   const run={start:()=>service.start(account.id,characterId),reset:()=>service.reset(account.id,characterId),rewards:()=>service.claimRewards(account.id,characterId),sell:()=>service.sell(account.id,characterId,input)}[action?.toLowerCase()];
   return reply(200,{tower:await(run?run():service.view(account.id,characterId))});
  }catch(e){
   if(['not_found','Character missing'].includes(e.message))return reply(404,{error:'not_found'});
   if(e.message==='invalid_request')return reply(400,{error:e.message});
   if(conflicts.includes(e.message))return reply(409,{error:e.message});
   if(e.message==='Insufficient funds')return reply(409,{error:'not_enough_zeni'});
   if(e.message==='Inventory full')return reply(409,{error:'inventory_full'});
   if(e.message==='Item cannot be sold')return reply(409,{error:'item_not_sellable'});
   if(e.code==='23505')return reply(409,{error:'world_battle_busy'});
   throw e;
  }
 };
}
