import {initialTowerState,advanceTower} from '../../src/battle/tower-climb.mjs';
// Test-only search: choose legal ascending inputs and deduplicate equal x
// positions at each tick. Never fabricate a winning state.
export function findTowerInputs(){
 let states=[{state:initialTowerState(),inputs:[]}];
 for(let i=0;i<340;i++){
  const next=new Map();
  for(const {state,inputs} of states)for(const input of [1,3,5]){
   const candidate=advanceTower(state,input);
   if(candidate.height<=state.height)continue;
   const path=[...inputs,input];
   if(candidate.cleared)return path;
   const key=candidate.x.toFixed(4);
   if(!next.has(key))next.set(key,{state:candidate,inputs:path});
  }
  states=[...next.values()];if(!states.length)return null;
 }
 return null;
}
