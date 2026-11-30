import {saveZenExpiry} from '../character/zen-effects.mjs';
import {registerBossVictory} from './boss-victories.mjs';
import {randomUUID} from 'node:crypto';
import {advanceWorldBattle} from '../../dist/domain/world-battle.js';
import {updateWorldBattle} from './world-repository.mjs';
import {grantExperience} from '../character/progression.mjs';
import {changeWallet} from '../economy/wallet.mjs';
const beanIds={red:'zen-bean-red',blue:'zen-bean-blue',green:'zen-bean-green'};
// Internal only. Context and reward plans must be derived from trusted server data.
export async function settleWorldBattle(pool,{characterId,battleId,accountId,stop=false},buildContext,calculateKill){
 return updateWorldBattle(pool,{characterId,battleId,accountId},async(c,state,row)=>{
  let context=await buildContext(c,state,row);
  const initialGreenUntil=state.hero.greenUntil;
  const inventory=(await c.query('SELECT id,definition_id,quantity FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL AND definition_id=ANY($2::text[]) ORDER BY bag_slot FOR UPDATE',[characterId,Object.values(beanIds)])).rows;
  const used=new Map();let kills=[];
  const consume=color=>{
   const item=inventory.find(i=>i.definition_id===beanIds[color]&&BigInt(i.quantity)>0n);
   if(!item)return false;item.quantity=(BigInt(item.quantity)-1n).toString();used.set(item.id,item.quantity);return true;
  };
  let xp=0n,gold=0n;
  const loot=Array.isArray(state.pendingLoot)?state.pendingLoot:[];
  if(stop&&state.stopRequestedAt==null)state.stopRequestedAt=Math.max(state.processedThrough,Date.now());
  const until=state.stopRequestedAt??Math.max(state.processedThrough,Date.now());
  let remaining=1000;
  while(remaining>0&&state.status==='running'){
   kills=[];
   const step=advanceWorldBattle(state,until,{...context,consume,onKill:(enemy,at)=>kills.push({enemy:structuredClone(enemy),at})},1);
   remaining-=step.events;
   let leveled=false;
   for(const kill of kills){
   const current=(await c.query('SELECT level,experience FROM characters WHERE id=$1',[characterId])).rows[0];
   const plan=await calculateKill(c,row,{...kill,playerLevel:current.level,playerExperience:current.experience});
   if(typeof plan.xp!=='bigint'||plan.xp<0n||typeof plan.gold!=='bigint'||plan.gold<0n||!Array.isArray(plan.items))throw Error('Invalid world reward plan');
   if(plan.xp>0n){const next=await grantExperience(c,characterId,row.revision_id,plan.xp);leveled ||= next.level!==current.level;}
   xp+=plan.xp;gold+=plan.gold;
   for(const item of plan.items){
    if(typeof item.definitionId!=='string'||typeof item.qualityId!=='string'||!Number.isSafeInteger(item.quantity)||item.quantity<1)throw Error('Invalid world loot');
    const old=loot.find(x=>x.definitionId===item.definitionId&&x.qualityId===item.qualityId);
    if(old){old.quantity+=item.quantity;if(!Number.isSafeInteger(old.quantity))throw Error('Loot overflow');}
    else loot.push({definitionId:item.definitionId,qualityId:item.qualityId,quantity:item.quantity});
   }
  }
   if(state.mode==='boss'&&state.outcome==='win'){
    if(kills.length!==1)throw Error('Invalid boss victory');
    const q=await c.query("INSERT INTO battle_records(character_id,revision_id,mode,outcome,rounds,result,created_at) VALUES($1,$2,'boss','win',0,$3::jsonb,$4) RETURNING id",[characterId,row.revision_id,JSON.stringify({enemyId:row.encounter_id,worldBattleId:row.id}),new Date(kills[0].at)]);
    state.bossVictory=await registerBossVictory(c,{characterId,battleId:q.rows[0].id});
   }
   if(leveled&&state.status==='running')context=await buildContext(c,state,row);
   if(!step.pending||step.events===0)break;
  }
  if(state.status==='running'&&state.stopRequestedAt!=null&&state.processedThrough>=state.stopRequestedAt){state.status='finished';state.outcome='stopped';}
  for(const [id,qty] of used){
   if(qty==='0')await c.query('DELETE FROM inventory_items WHERE id=$1 AND character_id=$2',[id,characterId]);
   else await c.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1 AND character_id=$3',[id,qty,characterId]);
  }
  if(state.hero.greenUntil!==initialGreenUntil)await saveZenExpiry(c,characterId,'green',state.hero.greenUntil);
  if(gold>0n)await changeWallet(c,{characterId,currencyId:'gold',delta:gold,operationId:randomUUID(),reason:'world_battle_reward'});
  state.pendingLoot=loot;state.earnedXp=(BigInt(state.earnedXp??'0')+xp).toString();state.earnedGold=(BigInt(state.earnedGold??'0')+gold).toString();
  return state;
 });
}
