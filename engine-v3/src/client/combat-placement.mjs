// Original combat layout spacing: a normal attack is always legal, repeated abilities need a gap.
export function canPlaceCombatMove(moves,index,action,techniques){
 if(action===null)return true;
 const technique=techniques.find(t=>'tech:'+t.id===action);
 // Zbieranie energii ma własne odnowienie i nigdy dwa razy pod rząd.
 const gather=techniques.find(t=>'gather:'+t.id===action)?.effects?.gather;
 const cooldown=gather?Math.max(1,gather.cooldownRounds):technique?.cooldownRounds??(action.startsWith('tech:')?13:1);
 return moves.every((existing,i)=>existing!==action||i===index||Math.abs(i-index)>cooldown);
}
