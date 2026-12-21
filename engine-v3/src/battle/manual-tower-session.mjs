import {updateWorldBattle} from './world-repository.mjs';
import {advanceManualTower,manualTowerTickMs} from './manual-high-tower.mjs';
import {mergeWorldLoot} from './world-rewards.mjs';
import {collectOrbProgress} from '../inventory/ki-orb.mjs';

export async function stepManualTower(pool,{characterId,battleId,accountId,expectedTick,inputs},calculateKill){
 return updateWorldBattle(pool,{characterId,battleId,accountId},async(c,state,row)=>{
  const tower=state.manualTower;
  if(!tower)throw Error('invalid_request');
  if(tower.tick!==expectedTick||tower.tick+inputs.length>Math.floor((Date.now()-state.started)/manualTowerTickMs))throw Error('dungeon_tick_conflict');
  const {rows:[hero]}=await c.query('SELECT level FROM characters WHERE id=$1',[characterId]);
  const loot=state.pendingLoot??[];
  const reward=async(enemy,at)=>{
   const plan=await calculateKill(c,row,{enemy,at,playerLevel:hero.level});
   mergeWorldLoot(loot,plan.items);
  };
  for(const input of inputs){
   const defeated=advanceManualTower(tower,input);
   const at=state.started+tower.tick*manualTowerTickMs;
   if(defeated){
    state.kills++;
    if(!defeated.boss){await reward({},at);await collectOrbProgress(c,characterId,{mob:1});}
   }
   if(tower.phase!=='running'){
    state.status='finished';state.outcome=tower.phase;
    if(tower.phase==='win')await reward({dungeonCommander:true,dungeonFinal:true},at);
    break;
   }
  }
  state.processedThrough=state.started+tower.tick*manualTowerTickMs;
  state.pendingLoot=loot;
  return state;
 });
}
