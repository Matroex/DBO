// Original combat layout spacing: a normal attack is always legal, repeated abilities need a gap.
export function canPlaceCombatMove(moves,index,action,techniques){
 if(action===null)return true;
 const technique=techniques.find(t=>'tech:'+t.id===action);
 const cooldown=technique?.cooldownRounds??(action==='tech:fala_uderzeniowa'?13:1);
 return moves.every((existing,i)=>existing!==action||i===index||Math.abs(i-index)>cooldown);
}
