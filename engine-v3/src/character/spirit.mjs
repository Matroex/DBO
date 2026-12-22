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
// Punkty zdobyte łącznie: te wydane na kolejne poziomy plus niewydane.
export const spiritTotalPoints=(state,requirements=spiritRequirements)=>state?requirements.slice(0,Number(state.level)-1).reduce((sum,n)=>sum+n,Number(state.points)):0;
export async function loadSpiritTotal(c,characterId){
 const {rows:[state]}=await c.query('SELECT level,points FROM character_spirit_progress WHERE character_id=$1',[characterId]);
 if(!state)return 0;
 const {rows:[config]}=await c.query("SELECT d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id AND d.kind='combat_rules' AND d.definition_id='spirit' WHERE r.status='published'");
 return spiritTotalPoints(state,config?.data.requirements);
}
export const legacySpiritRules=Object.freeze({initialChancePct:100,chanceLossPerLevelPct:5,minimumChancePct:30,basePoints:1,progressRankPoints:.5,requirements:spiritRequirements});
export function validateSpiritRules(r){
 const keys=Object.keys(legacySpiritRules).filter(k=>k!=='requirements');
 if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!keys.includes(k)&&k!=='requirements')||!keys.every(k=>typeof r[k]==='number'&&Number.isFinite(r[k])&&r[k]>=0&&r[k]<=100)||r.minimumChancePct>r.initialChancePct)throw Error('invalid_content_definition');
 const requirements=Object.hasOwn(r,'requirements')?r.requirements:spiritRequirements;
 if(!Array.isArray(requirements)||requirements.length!==35||requirements.some(n=>!Number.isSafeInteger(n)||n<1||n>1000000))throw Error('invalid_content_definition');
 return {...r,requirements:[...requirements]};
}
export function spiritProgressView(state,rules=legacySpiritRules){
 rules=validateSpiritRules(rules);
 if(!Number.isSafeInteger(state.level)||state.level<1||state.level>36||!Number.isFinite(state.points)||state.points<0)throw Error('invalid_spirit_state');
 const required=state.level===36?null:rules.requirements[state.level-1];
 return {required,remaining:required===null?0:Math.max(0,required-state.points),maxLevel:36};
}
export function spiritMinute(state,{signChancePct=0,earnChancePct=0,extraPointChancePct=0,random=Math.random,rules=legacySpiritRules,premium=false}={}){
 rules=validateSpiritRules(rules);
 const level=state.level,points=Number(state.points);
 if(!Number.isInteger(level)||level<1||level>36||!Number.isFinite(points)||points<0)throw Error('invalid_spirit_state');
 for(const n of [signChancePct,earnChancePct,extraPointChancePct])if(!Number.isFinite(n))throw Error('invalid_spirit_modifier');
 const next={level,points,bonuses:spiritBonuses(state.bonuses)},advances=[];
 const roll=()=>{const n=random();if(!Number.isFinite(n)||n<0||n>=1)throw Error('invalid_random');return n;};
 if(level===36)return {state:{...next,points:0},advances};
 const chance=Math.min(1,Math.max(rules.minimumChancePct/100,rules.initialChancePct/100-(level-1)*rules.chanceLossPerLevelPct/100)+(signChancePct+earnChancePct)/100);
 // Ulepszenie za Zeni: dwa losowania na minutę i podwójne punkty za każde trafione.
 for(let attempt=0;attempt<(premium?2:1);attempt++)if(roll()<chance){
  let gained=rules.basePoints+rules.progressRankPoints*next.bonuses.progress;
  if(extraPointChancePct>0&&roll()*100<extraPointChancePct)gained++;
  next.points+=premium?gained*2:gained;
  while(next.level<36&&next.points>=rules.requirements[next.level-1]){
   next.points-=rules.requirements[next.level-1];next.level++;
   const pool=next.level===2?['stats']:spiritKeys.filter(k=>next.bonuses[k]<5);
   const key=pool[Math.floor(roll()*pool.length)];
   if(key){next.bonuses[key]++;advances.push({level:next.level,bonus:key});}
  }
  if(next.level===36)next.points=0;
 }
 return {state:next,advances};
}
