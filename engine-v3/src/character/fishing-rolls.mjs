// Czyste liczenie łowienia: jedna próba na minutę, przynęta od wybranej w dół, porażki dają +1% szansy i rzadkości.
import {ownValue} from '../../dist/domain/own.js';
export function weighted(rows,random){
 let roll=random()*rows.reduce((sum,row)=>sum+row.weight,0);
 for(const row of rows){roll-=row.weight;if(roll<0)return row;}
 return rows.at(-1);
}
export const catchChance=(session,bait,luck)=>Math.min(100,session.catchPct+bait.catchPct+luck);
export const rareChance=(session,bait,luck)=>Math.min(100,session.rarePct+bait.rarePct+luck);
// session: {catchPct,rarePct,fish:[{rawId,weight}],shellId}; state: {processed,luck,baits:[{itemId,count,catchPct,rarePct}],loot}
export function rollAttempts(session,state,minutes,random=Math.random){
 const next=structuredClone(state);let caught=0;
 while(next.processed<minutes){
  const bait=next.baits.find(b=>b.count>0);if(!bait)break;
  bait.count--;next.processed++;
  if(random()*100>=catchChance(session,bait,next.luck)){next.luck++;continue;}
  const id=random()*100<rareChance(session,bait,next.luck)?session.shellId:weighted(session.fish,random).rawId;
  next.loot[id]=(ownValue(next.loot,id)??0)+1;next.luck=0;caught++;
 }
 return {state:next,caught};
}
// Średnia liczba minut do połowu przy rosnącym szczęściu.
export function expectedMinutes(chancePct){
 let expected=0,alive=1;
 for(let k=0;alive>1e-9&&k<1000;k++){expected+=alive;alive*=1-Math.min(100,chancePct+k)/100;}
 return expected;
}
