import {hasFixedAverages,resolveStoredPlans,planRollBounds,validPair,planBonusCatalog} from '../battle/stored-plans.mjs';
import {races as raceList,pvpPools,lostPool,lostBonusLimit,lostSlots} from '../battle/plan-pools.mjs';
export const lostSources=['lost-enhancement-scroll','lost-change-stone'];
const attrs=['strength','speed','endurance','intelligence','ki'].map(k=>k+'Pct');
const races=raceList;
const damage=races.map(k=>'raceDamage_'+k),reduction=races.map(k=>'raceReduction_'+k);
const plans={
 opaska:[...attrs,'bleedChance','stunResistance','doubleMobDropChance','defense','hp','critDamage',...reduction],
 naszyjnik:['maxHpPct','maxKiPct','allStatsPct',...attrs,'defense','hpRegenPct','kiRegenPct','hp','maxKi'],
 kolczyki:['pvmAttackPct','techniqueValuePct','critChance','armorPenetration',...attrs],
 zbroja:['maxHpPct','defensePct','attackPair','criticalDamageReduction','techniqueReductionPct','moveSpeedPct','gloryBonus','spiritualPointChancePct',...reduction],
 bron:['attackValuePct','attackPair','critChance','critDamage','techniqueCritChance','techniqueCritDamage','techniqueValuePct','allStatsPct','attackSpeedPct',...damage],
 pierscien:['mobExpPct','doublePvmExpPct','trainingBaseBonusPercent','bossRespawnMinutes','allStatsPct','dropChancePct',...damage.map(k=>'fixed_'+k)],
 pas:['mobExpPct','doublePvmExpPct','trainingBaseBonusPercent','allStatsPct','dropChancePct',...damage,'defense',...reduction],
 rekawice:['upgradeChancePct','hpRegenPct','kiRegenPct','defense',...damage,'attackValuePct','attackSpeedPct','mobExpPct','doublePvmExpPct'],
 buty:['mobExpPct','allStatsPct','critChance','techniqueCritChance','hp','maxKi','attackValuePct',...reduction]
};
const chips={
 'smith-chi-1':['chipDropChancePct','upgradeChancePct','combineChancePct','qualityChancePct','upgradeMaterialDiscount','doubleMobDropChance','runeChancePct','merchantDiscountPct'],
 'czarna-chi':['attackPair','allStatsPct','techniqueValuePct','critChance','techniqueCritChance','critDamage','techniqueCritDamage',...damage],
 symbol:['expBonusPct','chipDoublePvmExpPct','battleGoldBonusPct','dropChancePct','doubleMobDropChance','doubleBossRewardsChance','battlePointsBonus','bossRespawnMinutes'],
 stroj:['chipTrainingBasePct','trainingResultPct','spiritualEarnChancePct','adventureChancePct','dungeonEntries'],
 esencja:['essenceAttackPair',...attrs,'techniqueDamageBonusPct','attackSpeedPct','techniqueCritDamage','critDamage','armorPenetration'],
 scouter:['enemyStatsReductionPct','bossRespawnMinutes','bossDamageReductionPct','monsterDamageReductionPct','dropChancePct','doubleBossRewardsChance','doubleMobDropChance','mobGoldPct','smithDropChancePct','battlePointsBonus']
};
const averages=['averageDamagePct','averageTechniqueDamagePct'];
const pairs=[];for(let a=-30;a<=60;a++)for(let b=-30;b<=60;b++)if(validPair(a,b))pairs.push([a,b]);
const pick=(list,random)=>{const n=random();if(!Number.isFinite(n)||n<0||n>=1||!list.length)throw Error('invalid_plan_roll');return list[Math.floor(n*list.length)];};
export function rollWeaponAverages(random){
 const pair=pick(pairs,random);
 return averages.map((key,i)=>[key,pair[i],0]);
}
function roll(key,random,config,bounds){const {min,max,scale}={...planRollBounds(key),...(bounds??config.ranges?.[key])};const n=random();if(!Number.isFinite(n)||n<0||n>=1)throw Error('invalid_plan_roll');const value=(min*scale+Math.floor(n*(max*scale-min*scale+1)))/scale;return [key,value,key==='attackPair'?Math.ceil(value/2):key==='essenceAttackPair'?value:0];}
export const defaultPlanConfig=()=>({id:'equipment-plans',chances:[100,80,70,50],plans:structuredClone(plans),chips:structuredClone(chips)});
export function validatePlanConfig(data){
 if(!data||data.id!=='equipment-plans'||!Array.isArray(data.chances)||data.chances.length!==4||data.chances.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>100))throw Error('invalid_content_definition');
 for(const [name,defaults] of [['plans',plans],['chips',chips]]){
  const catalog=data[name];
  if(!catalog||typeof catalog!=='object'||Array.isArray(catalog)||Object.keys(catalog).length!==Object.keys(defaults).length)throw Error('invalid_content_definition');
  for(const key of Object.keys(defaults)){
   const pool=Object.hasOwn(catalog,key)?catalog[key]:null;
   if(!Array.isArray(pool)||pool.length>100||new Set(pool).size!==pool.length)throw Error('invalid_content_definition');
   for(const bonus of pool){if(typeof bonus!=='string'||bonus==='averageDamagePair'||averages.includes(bonus))throw Error('invalid_content_definition');try{planRollBounds(bonus);}catch{throw Error('invalid_content_definition');}}
  }
 }
 const catalog=planBonusCatalog();
 const ranges=data.ranges??{};
 if(!ranges||typeof ranges!=='object'||Array.isArray(ranges))throw Error('invalid_content_definition');
 for(const [key,range] of Object.entries(ranges)){
  const d=Object.hasOwn(catalog,key)?catalog[key]:null;
  if(!d||!range||Object.keys(range).length!==2||!['min','max'].every(k=>typeof range[k]==='number'&&Number.isFinite(range[k])&&range[k]>=0&&range[k]<=1000000&&Number.isInteger(range[k]*d.scale))||range.min>range.max)throw Error('invalid_content_definition');
 }
 validatePools(data);
 return structuredClone(data);
}
// Pule zwojów PvP i Zagubionego Zwoju z kreatora; brak wpisu = domyślne z plan-pools.mjs.
function validatePools({pvp,lost}){
 const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
 const pool=(rows,banned)=>{
  need(Array.isArray(rows)&&rows.length<=200&&new Set(rows.map(r=>r[0])).size===rows.length);
  for(const [key,min,max] of rows){
   need(typeof key==='string'&&key!=='averageDamagePair'&&!banned.includes(key));
   let scale;try{({scale}=planRollBounds(key));}catch{need(false);}
   need([min,max].every(v=>typeof v==='number'&&v>=0&&v<=1000000&&Number.isInteger(v*scale))&&min<=max);
  }
 };
 if(pvp!==undefined){
  need(pvp!==null&&typeof pvp==='object'&&!Array.isArray(pvp));
  for(const [slot,rows] of Object.entries(pvp)){need(Object.hasOwn(pvpPools,slot)&&Array.isArray(rows)&&rows.every(r=>Array.isArray(r)&&r.length===3));pool(rows,averages);}
 }
 if(lost!==undefined){
  need(Array.isArray(lost)&&lost.every(b=>b!==null&&typeof b==='object'&&typeof b.pvmOnly==='boolean'&&Object.keys(b).length===4));
  // Para ataku PvM/PvP nie ma jak zapisać się w bonusach 5–7.
  pool(lost.map(b=>[b.key,b.min,b.max]),['attackPair','essenceAttackPair']);
 }
}
const pvpRows=(config,slot)=>Object.hasOwn(pvpPools,slot)?config.pvp?.[slot]??pvpPools[slot]:null;
const lostRows=config=>config.lost??lostPool;
const knownBonus=key=>{try{planRollBounds(key);return true;}catch{return false;}};
export async function loadPlanConfig(c,revisionId){
 const {rows:[row]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='plan_rules' AND definition_id='equipment-plans'",[revisionId]);
 return row?validatePlanConfig(row.data):defaultPlanConfig();
}

// Zagubiony Zwój wzmocnienia (bonus 5-7, zawsze 100%) i Zagubiony kamień zmiany (losuje te bonusy od nowa).
export const lostBonusesOf=item=>{
 const seen=new Set();
 return (Array.isArray(item.attributes?.lost)?item.attributes.lost:[]).filter(r=>Array.isArray(r)&&knownBonus(r[0])&&typeof r[1]==='number'&&!seen.has(r[0])&&seen.add(r[0])).slice(0,lostBonusLimit).map(([k,v])=>[k,v,0]);
};
// Tylko bonusy 5–7. Po każdym trafieniu kamień usuwa klucz z puli,
// więc kolejne losowanie uwzględnia już wyłącznie pozostałe wagi.
function pickLost(pool,random){
 const weight=key=>key==='upgradeChancePct'?1:5;
 const total=pool.reduce((sum,key)=>sum+weight(key),0);
 const n=random();
 if(!Number.isFinite(n)||n<0||n>=1||!total)throw Error('invalid_plan_roll');
 let ticket=Math.floor(n*total);
 for(const key of pool){
  ticket-=weight(key);
  if(ticket<0)return key;
 }
 throw Error('invalid_plan_roll');
}
function quoteLost(item,sourceId,config){
 if(!lostSlots.includes(item.slot))return null;
 const current=lostBonusesOf(item),add=sourceId==='lost-enhancement-scroll';
 let pool=lostRows(config).filter(b=>!(item.category==='pvp'&&b.pvmOnly));
 if(add){pool=pool.filter(b=>!current.some(([k])=>k===b.key));if(current.length>=lostBonusLimit)return null;}
 else if(!current.length||pool.length<current.length)return null;
 return pool.length?{lost:true,add,pool:pool.map(b=>b.key),count:current.length,current,chance:100}:null;
}
export function quotePlanOperation(item,sourceId,config=defaultPlanConfig()){
 if(lostSources.includes(sourceId))return quoteLost(item,sourceId,config);
 const add=['reinforcement-plans','addition-chip'].includes(sourceId),reroll=['change-scroll','updating-chip'].includes(sourceId);
 if(!add&&!reroll)return null;
 const isChip=['addition-chip','updating-chip'].includes(sourceId);
 const key=isChip&&item.slot==='chi'?item.id:item.slot;
 const catalog=isChip?config.chips:config.plans;
 // Zestaw PvP losuje z własnej puli (nie z puli PvM) i z własnymi zakresami wartości.
 const own=item.category==='pvp'&&!isChip?pvpRows(config,item.slot):null;
 let pool=own?own.map(b=>b[0]):Object.hasOwn(catalog,key)?[...catalog[key]]:[];
 if(!pool.length)return null;
 const bounds=own?Object.fromEntries(own.map(([k,min,max])=>[k,{min,max}])):undefined;
 const fixed=item.slot==='bron'&&hasFixedAverages(item.id);
 const current=resolveStoredPlans({},item.slot,item.attributes,item.id).planBonuses;
 const reinforced=item.attributes?.reinforced===true&&Object.hasOwn(plans,item.slot);
 const count=current.length+Number(reinforced);
 if(add){pool=pool.filter(k=>!current.some(([used])=>used===k));if(count>=4||!pool.length)return null;}
 else{if(isChip&&item.slot==='esencja')pool.push(...averages);if(!count||pool.length<count-(fixed?2:0)||pool.every(k=>averages.includes(k))&&count%2!==0)return null;}
 return {add,pool,count,current,bounds,chance:add?config.chances[count]:100};
}
export function resolvePlanOperation(item,sourceId,random,config=defaultPlanConfig()){
 const q=quotePlanOperation(item,sourceId,config);if(!q)throw Error('plan_unavailable');
 if(q.chance<100){const n=random();if(!Number.isFinite(n)||n<0||n>=1)throw Error('invalid_plan_roll');if(n*100>=q.chance)return {success:false,attributes:item.attributes};}
 if(q.lost){
  const spin=key=>{const b=lostRows(config).find(x=>x.key===key);return roll(key,random,config,{min:b.min,max:b.max});};
  if(q.add)return {success:true,attributes:{...item.attributes,lost:[...q.current,spin(pickLost(q.pool,random))]}};
  const left=q.pool.slice(),next=[];
  while(next.length<q.count){const key=pickLost(left,random);left.splice(left.indexOf(key),1);next.push(spin(key));}
  return {success:true,attributes:{...item.attributes,lost:next}};
 }
 if(q.add){const key=pick(q.pool,random);return {success:true,attributes:{...item.attributes,plans:[...q.current,roll(key,random,config,q.bounds?.[key])]}};}
 let remaining=q.pool.slice(),result=item.slot==='bron'&&hasFixedAverages(item.id)?rollWeaponAverages(random):[];
 while(result.length<q.count){
  const needed=q.count-result.length;
  // If ordinary bonuses alone cannot fill the remaining slots, select the pair
  // before a single roll could leave one slot with only paired bonuses.
  const ordinary=remaining.filter(k=>!averages.includes(k));
  const hasPair=remaining.filter(k=>averages.includes(k)).length===2;
  const eligible=needed===1?ordinary:needed===2&&hasPair&&ordinary.length===0?remaining:needed===2&&hasPair&&ordinary.length===1?remaining.filter(k=>averages.includes(k)):remaining;
  const key=pick(eligible,random);
  if(averages.includes(key)){const pair=pick(pairs,random);for(const k of [key,...averages.filter(k=>k!==key)])result.push([k,pair[averages.indexOf(k)],0]);remaining=remaining.filter(k=>!averages.includes(k));}
  else{result.push(roll(key,random,config,q.bounds?.[key]));remaining=remaining.filter(k=>k!==key);}
 }
 return {success:true,attributes:{...item.attributes,reinforced:false,plans:result}};
}
