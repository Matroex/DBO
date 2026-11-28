export const spiritKeys=['stats','training','exp','upgrade','battlePoints','adventure','drop','progress','gold','boss','dungeon','attack','combine','rune','merchant'];
export function spiritBonuses(data={}){
 return Object.fromEntries(spiritKeys.map(k=>[k,Math.max(0,Math.min(5,Math.floor(Number(data?.[k])||0)))]));
}
export async function loadSpiritBonuses(c,characterId){
 const {rows:[row]}=await c.query('SELECT bonuses FROM character_spirit_progress WHERE character_id=$1',[characterId]);
 return spiritBonuses(row?.bonuses);
}
export function spiritRewardModifiers(ranks){
 const b=spiritBonuses(ranks);
 return {expPct:20*b.exp,goldPct:20*b.gold,dropPct:b.drop,bossRespawnMinutes:b.boss,trainingPct:b.training,upgradePct:b.upgrade,attackPct:.5*b.attack,statPct:b.stats};
}

export const spiritRequirements=Object.freeze([5,8,12,16,20,25,30,35,40,45,50,55,60,65,70,...Array.from({length:20},(_,i)=>75+i*5)]);
export function spiritMinute(state,{signChancePct=0,earnChancePct=0,extraPointChancePct=0,random=Math.random}={}){
 const level=state.level,points=Number(state.points);
 if(!Number.isInteger(level)||level<1||level>36||!Number.isFinite(points)||points<0)throw Error('invalid_spirit_state');
 for(const n of [signChancePct,earnChancePct,extraPointChancePct])if(!Number.isFinite(n))throw Error('invalid_spirit_modifier');
 const next={level,points,bonuses:spiritBonuses(state.bonuses)},advances=[];
 const roll=()=>{const n=random();if(!Number.isFinite(n)||n<0||n>=1)throw Error('invalid_random');return n;};
 if(level===36)return {state:{...next,points:0},advances};
 const chance=Math.min(1,Math.max(.3,1-(level-1)*.05)+(signChancePct+earnChancePct)/100);
 if(roll()<chance){
  next.points+=1+.5*next.bonuses.progress;
  if(extraPointChancePct>0&&roll()*100<extraPointChancePct)next.points++;
  while(next.level<36&&next.points>=spiritRequirements[next.level-1]){
   next.points-=spiritRequirements[next.level-1];next.level++;
   const pool=next.level===2?['stats']:spiritKeys.filter(k=>next.bonuses[k]<5);
   const key=pool[Math.floor(roll()*pool.length)];
   if(key){next.bonuses[key]++;advances.push({level:next.level,bonus:key});}
  }
  if(next.level===36)next.points=0;
 }
 return {state:next,advances};
}
