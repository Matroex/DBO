import {loadOwnedTechniques} from '../character/technique-catalog.mjs';
import {transformationForms,withDivineTechniqueBonus} from '../character/transformations.mjs';

// Convert trusted move selections to authoritative technique values.
// Missing ownership fails closed; non-technique moves remain the caller's responsibility.
export function resolveOwnedTechniqueMoves(moves,owned){
 const byId=new Map(owned.map(t=>[t.id,t]));
 return moves.map(move=>{
  if(!['technique','gather'].includes(move?.kind))return move;
  const definition=byId.get(move.id);
  if(!definition)throw Error('technique_locked');
  if(move.kind==='gather'){
   const gather=definition.effects?.gather;
   if(!gather)throw Error('technique_locked');
   return {kind:'gather',id:definition.id,bonusPct:gather.bonusPct,cooldownRounds:gather.cooldownRounds};
  }
  // Przemiana (Kaioken) w PvP: koszt, premia i czas z poziomu techniki postaci.
  if(definition.kind==='transformation'){
   const lv=definition.current,divine=transformationForms.some(f=>f.id===definition.formId&&f.divine);
   const effects=withDivineTechniqueBonus(definition.formId,definition.level,divine?{...lv.effects,divine:{}}:lv.effects);
   return {kind:'transformation',id:definition.id,costKi:lv.costKi??0,...(lv.costKiPct?{costKiPct:lv.costKiPct}:{}),costHpPct:lv.costHpPct,damagePct:lv.damagePct,durationTurns:lv.durationRounds,cooldownRounds:lv.cooldownRounds,backlash:lv.backlashMultiplier,...(effects?{effects}:{})};
  }
  const {id,cost,costKiPct,baseDamage,cooldownRounds,kiAttackFactor,effects,durationRounds}=definition;
  return {kind:'technique',id,cost,...(definition.divine?{divine:true}:{}),...(costKiPct?{costKiPct}:{}),baseDamage,...(definition.shots?{shots:definition.shots}:{}),...(kiAttackFactor===undefined?{}:{kiAttackFactor}),...(cooldownRounds===undefined?{}:{cooldownRounds}),...(effects&&Object.keys(effects).length?{effects,durationRounds}:{})};
 });
}
// Koszt w % maks. KI zamienia się na liczbę, gdy znamy maks. KI walczącego.
export function resolveKiCosts(moves,maxKi){
 return moves.map(move=>{
  if(!move?.costKiPct)return move;
  const {costKiPct,...rest}=move,cost=Math.round(maxKi*costKiPct/100);
  return move.kind==='transformation'?{...rest,costKi:cost}:{...rest,cost};
 });
}
export async function loadDuelTechniqueMoves(c,characterId,revisionId,moves){
 return resolveOwnedTechniqueMoves(moves,await loadOwnedTechniques(c,characterId,revisionId,{all:true}));
}
