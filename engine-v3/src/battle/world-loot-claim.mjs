import {changeWallet} from '../economy/wallet.mjs';
import {isParticleDrop,particleIdOf,addParticles} from '../character/particles.mjs';
import {addMedalProgress} from '../character/medals.mjs';
import {addRebirthCounter} from '../character/rebirth-counters.mjs';
import {advanceLootQuests} from '../content/quest-service.mjs';
import {grantItem,defaultBagCapacity} from '../inventory/repository.mjs';
export async function lootSaleGold(c,revisionId,item){
 const d=(await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revisionId,item.definitionId])).rows[0]?.data;
 if(!d||d.sellable===false||item.definitionId==='quest-turtle-stone'||!Number.isSafeInteger(d.sell)||d.sell<=0)throw Error('Item cannot be sold');
 return BigInt(d.sell)*BigInt(item.quantity);
}
// Internal only. Ownership must be verified by the service before calling.
export async function claimWorldLoot(pool,{characterId,battleId,sell=[],accountId}){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const lock=await c.query('SELECT id FROM characters WHERE id=$1 AND ($2::uuid IS NULL OR account_id=$2) FOR UPDATE',[characterId,accountId??null]);
  if(!lock.rowCount)throw Error('Character missing');
  const q=await c.query('SELECT * FROM active_world_battles WHERE id=$1 AND character_id=$2 FOR UPDATE',[battleId,characterId]);
  const row=q.rows[0];if(!row)throw Error('Battle missing');
  if(row.status!=='finished')throw Error('Battle still running');
  const state=row.state;
  if(state.lootClaimed===true){await c.query('COMMIT');return {replayed:true,items:state.claimedLoot??[],soldGold:state.soldGold??'0'};}
  const loot=state.pendingLoot??[];
  if(!Array.isArray(loot))throw Error('Invalid pending loot');
  if(!Array.isArray(sell)||sell.some(i=>!Number.isSafeInteger(i)||i<0||i>=loot.length)||new Set(sell).size!==sell.length)throw Error('Invalid sale selection');
  const selected=new Set(sell);let soldGold=0n;
  const items=[];
  const {rows:occupied}=await c.query('SELECT bag_slot FROM inventory_items WHERE character_id=$1 AND bag_slot>=0 AND bag_slot<$2',[characterId,defaultBagCapacity]);
  let freeSlots=defaultBagCapacity-occupied.length;
  const grants=[],particleGrants=[];
  for(const [index,item] of loot.entries()){
   if(!Number.isSafeInteger(item.quantity)||item.quantity<1)throw Error('Invalid pending loot quantity');
   if(selected.has(index)){
    soldGold+=await lootSaleGold(c,row.revision_id,item);continue;
   }
   // Cząsteczki nie zajmują miejsca w plecaku: idą do licznika postaci przy odbiorze.
   if(isParticleDrop(item.definitionId)){particleGrants.push(item);continue;}
   // Reject impossible non-stackable claims before allocating a large batch.
   const {rows:[definition]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[row.revision_id,item.definitionId]);
   if(!definition)throw Error('Missing loot item definition');
   if(typeof definition.data.stackable!=='boolean'||!Array.isArray(definition.data.qualityIds)||!definition.data.qualityIds.includes(item.qualityId))throw Error('Invalid item definition or quality');
   const needed=definition.data.stackable?Math.ceil(item.quantity/1000000):item.quantity;
   if(needed>freeSlots)throw Error('Inventory full');
   freeSlots-=needed;
   grants.push(item);
  }
  // Validate the entire claim before performing any inventory inserts.
  for(const item of grants){
   let remaining=item.quantity;
   while(remaining>0){
    const quantity=Math.min(remaining,1000000);
    items.push(...await grantItem(c,{characterId,revisionId:row.revision_id,definitionId:item.definitionId,qualityId:item.qualityId,upgradeLevel:item.upgradeLevel??0,quantity,capacity:defaultBagCapacity}));
    remaining-=quantity;
   }
  }
  if(soldGold>0n)await changeWallet(c,{characterId,currencyId:'gold',delta:soldGold,operationId:battleId,reason:'world_loot_sale'});
  for(const item of particleGrants)await addParticles(c,characterId,particleIdOf(item.definitionId),item.quantity);
  await addMedalProgress(c,characterId,'loot_items',grants.reduce((sum,item)=>sum+item.quantity,0));
  await addRebirthCounter(c,characterId,'miniBalls',grants.filter(item=>item.definitionId==='miniaturowe-smocze-kule').reduce((sum,item)=>sum+item.quantity,0));
  state.soldGold=soldGold.toString();state.pendingLoot=[];state.lootClaimed=true;state.claimedLoot=items;
  await advanceLootQuests(c,characterId,grants.map(item=>item.definitionId));
  await c.query('UPDATE active_world_battles SET state=$2::jsonb,version=version+1,updated_at=now() WHERE id=$1',[battleId,JSON.stringify(state)]);
  await c.query('COMMIT');return {replayed:false,items,soldGold:state.soldGold};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
