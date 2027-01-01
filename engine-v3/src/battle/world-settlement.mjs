import {dropTowerForm} from './manual-high-tower.mjs';
import {memoizeReads} from '../db/read-memo.mjs';
import {applyBattleBean,validBattleBean} from './manual-beans.mjs';
import {saveZenExpiry,purpleDurationMs} from '../character/zen-effects.mjs';
import {registerBossVictory} from './boss-victories.mjs';
import {releaseWorldBoss} from './world-boss.mjs';
import {advanceWorldBattle} from '../../dist/domain/world-battle.js';
import {updateWorldBattle} from './world-repository.mjs';
import {mergeWorldLoot,createKillBatch,flushKillBatch} from './world-rewards.mjs';
import {experienceTracker} from '../character/progression.mjs';
import {addBattleGold} from '../economy/wallet.mjs';
import {addMedalProgress} from '../character/medals.mjs';
import {collectOrbProgress,worldFightDamage} from '../inventory/ki-orb.mjs';
const beanIds={red:'zen-bean-red',blue:'zen-bean-blue',green:'zen-bean-green',purple:'zen-bean-purple'};
// Internal only. Context and reward plans must be derived from trusted server data.
export async function settleWorldBattle(pool,{characterId,battleId,accountId,stop=false,manual=null},buildContext,calculateKill){
 if(manual&&!validBattleBean(manual))throw Error('invalid_request');
 let reason='battle_finished';
 const target=manual?battleId+':'+manual.color:null;
 const receipt=async c=>{
  const {rows:[old]}=await c.query('SELECT action,target,result FROM character_item_operation_receipts WHERE character_id=$1 AND operation_id=$2',[characterId,manual.operationId]);
  if(old&&(old.action!=='battle_bean'||old.target!==target))throw Error('item_operation_conflict');
  return old?.result??null;
 };
 const rowResult=await updateWorldBattle(pool,{characterId,battleId,accountId},async(conn,state,row)=>{
  const c=memoizeReads(conn);
  if(state.manualTower){
   // Walka ręczna sprzed [52a] (bez v:2) nie ma czym dalej iść, więc kończy się przy pierwszej synchronizacji.
   if(stop||state.manualTower.v!==2){dropTowerForm(state.manualTower,state.hero);state.status='finished';state.outcome='stopped';}
   return state;
  }
  if(manual&&await receipt(c))return state;
  let context=await buildContext(c,state,row);
  const initialGreenUntil=state.hero.greenUntil,takenBefore=state.damageTaken??0;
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
  let remaining=1000,hero=null,mobs=0;
  const defeated=[];
  const batch=createKillBatch();
  // Przyjęte obrażenia sprzed ostatniego pełnego odcinka 30 s: po śmierci medal nie zależy od tego, jak długą porcję liczył worker.
  let survived=takenBefore,mark=state.processedThrough;
  while(remaining>0&&state.status==='running'){
   kills=[];
   const step=advanceWorldBattle(state,until,{...context,consume,onKill:(enemy,at)=>kills.push({enemy:structuredClone(enemy),at})},1);
   remaining-=step.events;
   if(state.outcome!=='loss'&&state.processedThrough-mark>=30000){mark=state.processedThrough;survived=state.damageTaken??0;}
   let leveled=false;
   for(const kill of kills){
   defeated.push(kill);
   if(state.mode!=='boss'&&state.mode!=='tower'&&!kill.enemy.dungeonCommander&&!kill.enemy.dungeonFinal)mobs++;
   hero??=await experienceTracker(c,characterId,row.revision_id);
   const plan=await calculateKill(c,row,{...kill,playerLevel:hero.level,playerExperience:hero.experience,pendingLoot:loot,batch});
   if(typeof plan.xp!=='bigint'||plan.xp<0n||typeof plan.gold!=='bigint'||plan.gold<0n||!Array.isArray(plan.items))throw Error('Invalid world reward plan');
   // Nowy poziom zapisujemy od razu: statystyki i nagrody liczą się już z niego.
   if(plan.xp>0n&&hero.add(plan.xp)){leveled=true;await hero.save();batch.player=null;}
   xp+=plan.xp>0n?hero.last:0n;gold+=plan.gold;
   mergeWorldLoot(loot,plan.items);
  }
   if(state.mode==='boss'&&!state.worldBoss&&state.outcome==='win'){
    if(kills.length!==1)throw Error('Invalid boss victory');
    const q=await c.query("INSERT INTO battle_records(character_id,revision_id,mode,outcome,rounds,result,created_at) VALUES($1,$2,'boss','win',0,$3::jsonb,$4) RETURNING id",[characterId,row.revision_id,JSON.stringify({enemyId:row.encounter_id,worldBattleId:row.id}),new Date(kills[0].at)]);
    state.bossVictory=await registerBossVictory(c,{characterId,battleId:q.rows[0].id,equipment:context.snapshot?.equipment});
   }
   if(leveled&&state.status==='running')context=await buildContext(c,state,row);
   if(!step.pending||step.events===0)break;
  }
  await hero?.save();
  const flushed=await flushKillBatch(c,row,batch);
  // Nieskończona wieża nie liczy postępu Kuli ani medali: nagrodami są tylko Zenkai, drop i progi pięter.
  const orb=state.mode!=='tower'&&await collectOrbProgress(c,characterId,{mob:mobs,damage:worldFightDamage(state,defeated,row.id)});
  // Medal „Wytrwały”: przyjęte obrażenia liczą się tylko z walk, w których nie poległeś.
  const taken=(state.outcome==='loss'?survived:state.damageTaken??0)-takenBefore;
  if(state.mode!=='tower'&&taken>0)await addMedalProgress(c,characterId,'damage_taken',taken);
  if(state.status==='running'&&state.stopRequestedAt!=null&&state.processedThrough>=state.stopRequestedAt){state.status='finished';state.outcome='stopped';}
  if(state.worldBoss&&state.status==='finished')await releaseWorldBoss(c,state.worldBoss,{characterId,battleId:row.id,win:state.outcome==='win'});
  if(manual&&state.status==='running'){
   if(state.stopRequestedAt!=null||state.processedThrough<until)reason='battle_catchup_pending';
   else{
    const effect=applyBattleBean(state.hero,manual.color,until,context.beanRules,()=>consume(manual.color));
    if(!effect.applied)reason=effect.reason;
    else{
     if(manual.color==='purple')await saveZenExpiry(c,characterId,'purple',until+Math.round(purpleDurationMs*(1+(context.timePct??0)/100)));
     const result={color:manual.color,at:until};
     await c.query("INSERT INTO character_item_operation_receipts(character_id,operation_id,action,target,result) VALUES($1,$2,'battle_bean',$3,$4::jsonb)",[characterId,manual.operationId,target,JSON.stringify(result)]);
    }
   }
  }
  for(const [id,qty] of used){
   if(qty==='0')await c.query('DELETE FROM inventory_items WHERE id=$1 AND character_id=$2',[id,characterId]);
   else await c.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1 AND character_id=$3',[id,qty,characterId]);
  }
  if(state.hero.greenUntil!==initialGreenUntil)await saveZenExpiry(c,characterId,'green',state.hero.greenUntil);
  const wallet=gold>0n?await addBattleGold(c,{characterId,delta:gold}):null;
  // Znaczniki zmian rosną w stanie walki (nie w odpowiedzi), więc klient widzi też to, co rozliczył worker.
  if(used.size)state.inventoryVersion=(state.inventoryVersion??0)+1;
  if(orb||flushed.orb)state.orbVersion=(state.orbVersion??0)+1;
  if(flushed.quests)state.questVersion=(state.questVersion??0)+1;
  // Po zabójstwie klient bierze EXP, poziom, złoto i punkty walki stąd zamiast pobierać profil.
  if(hero)state.player={level:hero.level,experience:hero.experience,...wallet&&{gold:wallet.balance},...flushed.battlePoints!=null&&{battlePoints:flushed.battlePoints}};
  state.pendingLoot=loot;state.earnedXp=(BigInt(state.earnedXp??'0')+xp).toString();state.earnedGold=(BigInt(state.earnedGold??'0')+gold).toString();
  return state;
 });
 if(!manual)return rowResult;
 // A finished battle can still return a previous successful receipt. No new debit is possible.
 const confirmed=await receipt(pool);
 return {row:rowResult,receipt:confirmed,reason:confirmed?null:reason};
}
