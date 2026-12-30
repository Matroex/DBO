import {updateWorldBattle} from './world-repository.mjs';
import {advanceManualTower,manualTowerTickMs,techniqueCost,mergeEffects} from './manual-high-tower.mjs';
import {resolveOwnedTechniqueMoves,resolveKiCosts} from './duel-techniques.mjs';
import {mergeWorldLoot} from './world-rewards.mjs';
import {collectOrbProgress} from '../inventory/ki-orb.mjs';
import {loadDungeonWaves,weakenEnemies} from './high-tower-dungeon.mjs';
import {refreshWorldPlayer,waveDefinitionFor} from './world-player.mjs';
import {worldHitInputs} from './world-hit-input.mjs';
import {battleRules} from './world-battle-rules.mjs';
import {loadOwnedTechniques} from '../character/technique-catalog.mjs';
import {statBonus,formRamp} from '../../dist/domain/turn.js';
import {legacyWorldClockRules} from '../../dist/domain/world-clock.js';

// Wybór gracza z pierwszego kroku; serwer przyjmuje tylko techniki i przemiany, które postać ma.
export function chooseLoadout(loadout,active,forms){
 const pick=(list,id)=>{if(id==null)return null;const found=list.find(t=>t.id===id);if(!found)throw Error('invalid_request');return found;};
 // Ta sama technika w dwóch slotach omijałaby odnowienie.
 const chosen=(loadout?.techniques??[]).filter(id=>id!=null);
 if(new Set(chosen).size!==chosen.length)throw Error('invalid_request');
 if(loadout)return {techniques:Array.from({length:4},(_,i)=>pick(active,loadout.techniques[i])),form:pick(forms,loadout.form)};
 return {techniques:Array.from({length:4},(_,i)=>active[i]??null),form:forms[0]??null};
}
// Przemiana włączona klawiszem 5 liczy się jak ruch w walce turowej: premie do statystyk i obrażeń na kilka tur.
function formedPlayer(snapshot,base,option,form){
 if(!form)return {snapshot,hero:base};
 const fx=option.effects??{},bonus=statBonus(fx,snapshot.attributes),up=key=>1+bonus[key]/100;
 const attributes=Object.fromEntries(Object.entries(snapshot.attributes).map(([k,v])=>[k,v*up(k)]));
 const boost=base.passive?.damageBoost;
 // Premia rosnąca mnoży premię formy, jak w resolveTurn.
 const damagePct=((1+form.damagePct/100)*(1+formRamp(fx,form.total-form.turns)/100)-1)*100;
 return {
  snapshot:{...snapshot,attributes,armor:snapshot.armor*up('endurance'),attack:{min:snapshot.attack.min*up('strength'),max:snapshot.attack.max*up('strength')}},
  hero:{attack:base.attack*up('strength'),attackMax:base.attackMax*up('strength'),speed:base.speed*up('speed'),strength:base.strength*up('strength'),
   techniqueKi:base.techniqueKi*up('ki'),techniqueIntelligence:base.techniqueIntelligence*up('intelligence'),maxHp:base.maxHp*(1+(fx.maxHp?.pct??0)/100),
   passive:{...mergeEffects(base.passive,fx),damageBoost:{attackPct:(boost?.attackPct??0)+(fx.damageBoost?.attackPct??0)+damagePct,techniquePct:(boost?.techniquePct??0)+(fx.damageBoost?.techniquePct??0)+damagePct}}}
 };
}
const formKeys=['attack','attackMax','speed','strength','techniqueKi','techniqueIntelligence','maxHp','passive'];

export async function stepManualTower(pool,{characterId,battleId,accountId,expectedTick,inputs,loadout},calculateKill){
 return updateWorldBattle(pool,{characterId,battleId,accountId},async(c,state,row)=>{
  const tower=state.manualTower;
  if(!tower)throw Error('invalid_request');
  // Walka zapisana przed [52a] nie ma strażników w nowym kształcie.
  if(tower.v!==2){state.status='finished';state.outcome='stopped';return state;}
  if(tower.tick!==expectedTick||tower.tick+inputs.length>Math.floor((Date.now()-state.started)/manualTowerTickMs))throw Error('dungeon_tick_conflict');
  if(loadout&&tower.slots)throw Error('invalid_request');
  const hero=state.hero,clock=state.clockRules??legacyWorldClockRules;
  // Przemiana z walki zwiększa maks. HP; odświeżenie statystyk liczy od wartości bez niej.
  const grow=()=>1+(tower.form?tower.formOption.effects?.maxHp?.pct??0:0)/100;
  hero.hp/=grow();
  const {snapshot,regen,monsterReductionPct,bossReductionPct}=await refreshWorldPlayer(c,state,row);
  const active=await loadOwnedTechniques(c,characterId,row.revision_id);
  if(!tower.slots){
   const chosen=chooseLoadout(loadout,active,await loadOwnedTechniques(c,characterId,row.revision_id,{transformations:true}));
   tower.slots=chosen.techniques.map(t=>({id:t?.id??null,name:t?.name??null,cost:t?techniqueCost(t,hero.maxKi):0,readyAt:0}));
   const form=chosen.form;
   // Ruch przemiany budowany tym samym kodem co w walkach turowych (koszty, czas, efekty z premią boskiej formy).
   tower.formOption=form?{name:form.name,...resolveKiCosts(resolveOwnedTechniqueMoves([{kind:'technique',id:form.id}],[form]),hero.maxKi)[0]}:null;
  }
  const slots=tower.slots.map(slot=>{const t=active.find(x=>x.id===slot.id);return t?{...waveDefinitionFor(t,snapshot),id:t.id}:null;});
  tower.slots.forEach((slot,i)=>{if(slots[i])slot.cost=slots[i].cost;});
  const base=Object.fromEntries(formKeys.map(k=>[k,hero[k]]));
  let player,hits;
  const applyForm=(form,keepHp)=>{
   const before=hero.maxHp;
   player=formedPlayer(snapshot,base,tower.formOption,form);hits=new Map();
   for(const k of formKeys){if(player.hero[k]===undefined)delete hero[k];else hero[k]=player.hero[k];}
   // HP zmienia się w tej samej proporcji co maks. HP, więc przemiana nie leczy.
   if(!keepHp&&before)hero.hp*=hero.maxHp/before;
  };
  applyForm(tower.form,true);
  hero.hp=Math.min(hero.maxHp,hero.hp*grow());
  // Obrażenia liczy ten sam zestaw co na mapie; atak postaci losuje się przy każdym ciosie.
  const hit=e=>{let h=hits.get(e.id);if(!h)hits.set(e.id,h=worldHitInputs(player.snapshot,e,Math.random));return h;};
  const waves=await loadDungeonWaves(c,row.revision_id,clock,{base:tower.level,legacy:true});
  const {combat,techniques,statusRules}=await battleRules(c,row.revision_id);
  const context={combat,techniques,statusRules,clock,regen,monsterReductionPct,bossReductionPct,random:Math.random,slots,formOption:tower.formOption,applyForm,
   outgoing:(e,w)=>hit(e).outgoing(w),incoming:e=>hit(e).incoming(),
   nextFloor:(floor,at)=>{const next=waves.floor(floor,at);return next&&weakenEnemies(next,snapshot.equipment,false,clock,at,snapshot.kiTree);}};
  const loot=state.pendingLoot??[];
  for(const input of inputs){
   const at=state.started+(tower.tick+1)*manualTowerTickMs;
   const {defeated,dealt,taken}=advanceManualTower(tower,hero,input,{...context,at});
   state.totalDamage=(state.totalDamage??0)+dealt;state.damageTaken=(state.damageTaken??0)+taken;
   for(const enemy of defeated){
    state.kills++;
    const plan=await calculateKill(c,row,{enemy,at,playerLevel:tower.level});
    mergeWorldLoot(loot,plan.items);
    if(!enemy.dungeonCommander)await collectOrbProgress(c,characterId,{mob:1});
   }
   if(tower.phase!=='running'){state.status='finished';state.outcome=tower.phase;break;}
  }
  if(state.status==='finished'&&tower.form){tower.form=null;applyForm(null);}
  state.processedThrough=state.started+tower.tick*manualTowerTickMs;
  state.pendingLoot=loot;
  return state;
 });
}
