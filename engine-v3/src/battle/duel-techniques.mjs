import {loadOwnedTechniques} from '../character/technique-catalog.mjs';

// Convert trusted move selections to authoritative technique values.
// Missing ownership fails closed; non-technique moves remain the caller's responsibility.
export function resolveOwnedTechniqueMoves(moves,owned){
 const byId=new Map(owned.map(t=>[t.id,t]));
 return moves.map(move=>{
  if(move?.kind!=='technique')return move;
  const definition=byId.get(move.id);
  if(!definition)throw Error('technique_locked');
  // Przemiana (Kaioken) w PvP: koszt, premia i czas z poziomu techniki postaci.
  if(definition.kind==='transformation'){
   const lv=definition.current;
   return {kind:'transformation',id:definition.id,costKi:lv.costKi,costHpPct:lv.costHpPct,damagePct:lv.damagePct,durationTurns:lv.durationRounds,cooldownRounds:lv.cooldownRounds,backlash:lv.backlashMultiplier};
  }
  const {id,cost,baseDamage,cooldownRounds}=definition;
  return {kind:'technique',id,cost,baseDamage,...(definition.shots?{shots:definition.shots}:{}),...(cooldownRounds===undefined?{}:{cooldownRounds})};
 });
}
export async function loadDuelTechniqueMoves(c,characterId,revisionId,moves){
 return resolveOwnedTechniqueMoves(moves,await loadOwnedTechniques(c,characterId,revisionId,{all:true}));
}
