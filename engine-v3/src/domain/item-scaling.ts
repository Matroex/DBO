import {validateBonusMap,type BonusMap} from './equipment-bonuses.js';
export interface ItemScalingRules {qualityMultipliers:number[];flatGrowth:number;percentTarget:number;percentTargetLevel:number;maxUpgrade:number}
export function validateItemScalingRules(input:unknown):ItemScalingRules{
 if(!input||typeof input!=='object')throw Error('Invalid scaling rules');
 const v=input as Record<string,unknown>;
 const read=(k:string,min:number,max:number,integer=false)=>{const n=v[k];if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))throw Error('Invalid '+k);return n;};
 const q=v.qualityMultipliers;
 if(!Array.isArray(q)||q.length!==5||q.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<1||n>100))throw Error('Invalid quality multipliers');
 return {qualityMultipliers:[...q],flatGrowth:read('flatGrowth',1,100),percentTarget:read('percentTarget',0,100),percentTargetLevel:read('percentTargetLevel',1,100, true),maxUpgrade:read('maxUpgrade',1,100,true)};
}
const flat=new Set(['attack','attackMin','attackMax','defense','hp','maxHp','health','ki','maxKi','mana','damage','bonusDamage','physicalAttack','physicalAttackPower','attackPower','techniqueAttack','techniqueAttackMin','techniqueAttackMax','techniquePower','kiPoints','maxMp']);
const explicitGrowth=new Set(['extraTechniqueReductionPct','endurancePct','trainingBaseBonusPercent','trainingResultPct','upgradeChancePct']);
const percent=new Set(['damageReductionPct','allRaceDamagePct','maxHpPct','hpPct','defensePct','attackValuePct','techniqueValuePct','averageDamagePct','averageTechniqueDamagePct','techniqueDamageBonusPct','allStatsPct','maxKiPct','particleDoubleChancePct','particleTripleChancePct','attackSpeedPct','moveSpeedPct','critChance','criticalChance','critDamage','criticalDamage','techniqueCritChance','techCritChance','techniqueCritDamage','techCritDamage','armorPenetration','enemyArmorReduction','bleedChance','stunChance','dodgeChance','criticalDamageReduction','stunResistance','faintResistance','expBonusPct','experienceBonusPct','doubleMobDropChance','doubleBossRewardsChance','goldBonusPct','battleGoldBonusPct','monsterDamageReductionPct']);
export function enhancedFlat(r:ItemScalingRules,value:number,level:number){
 let result=value;
 for(let i=0;i<level&&result<Number.MAX_SAFE_INTEGER;i++){
  const next=Math.min(Number.MAX_SAFE_INTEGER,Math.ceil(result*r.flatGrowth));
  if(next===result)break;
  result=next;
 }
 return result;
}
// target: własna wartość docelowa na +9 (np. 10 albo 20 zamiast ogólnych 5%).
export function enhancedPercent(r:ItemScalingRules,base:number,level:number,target?:number){
 const goal=target??r.percentTarget;
 if(base<=0||base>=goal)return base;
 return Math.floor(base+(goal-base)*Math.min(level,r.percentTargetLevel)/r.percentTargetLevel+1e-9);
}
// Własne skalowanie procentów przedmiotu: target = wartość na +9 (rośnie liniowo do niej), perLevel = stały przyrost na każdy poziom (bez limitu, także od wartości ujemnej).
export interface GrowthRule {target?:number;perLevel?:number}
export interface ItemGrowth {default?:GrowthRule;keys?:Record<string,GrowthRule>}
export function validateGrowth(input:unknown):ItemGrowth|undefined{
 if(input===undefined)return undefined;
 const fail=()=>{throw Error('invalid_content_definition');};
 if(!input||typeof input!=='object'||Array.isArray(input))fail();
 const g=input as Record<string,unknown>;
 if(Object.keys(g).some(k=>!['default','keys'].includes(k)))fail();
 const rule=(r:unknown):GrowthRule=>{
  if(!r||typeof r!=='object'||Array.isArray(r))return fail() as never;
  const x=r as Record<string,unknown>;
  if(Object.keys(x).some(k=>!['target','perLevel'].includes(k))||(x.target!==undefined&&x.perLevel!==undefined))fail();
  if(x.target!==undefined&&(typeof x.target!=='number'||!Number.isFinite(x.target)||x.target<0||x.target>1000))fail();
  if(x.perLevel!==undefined&&(typeof x.perLevel!=='number'||!Number.isFinite(x.perLevel)||x.perLevel<-100||x.perLevel>100))fail();
  return {...x} as GrowthRule;
 };
 const out:ItemGrowth={};
 if(g.default!==undefined)out.default=rule(g.default);
 if(g.keys!==undefined){
  if(!g.keys||typeof g.keys!=='object'||Array.isArray(g.keys)||Object.keys(g.keys).length>40)fail();
  out.keys=Object.fromEntries(Object.entries(g.keys as Record<string,unknown>).map(([k,v])=>{if(!/^[A-Za-z][A-Za-z0-9]{0,63}$/.test(k))fail();return [k,rule(v)];}));
 }
 return out;
}
export function isEndlessEquipment(id:string){return id.startsWith('pvp-')||id.startsWith('royal-500-')||id.startsWith('earth-500-');}
const specialPvp=new Set(['doubleWinPct','enemyCurrentHpPct','enemyDefensePct','drainBonusHpPct','drainBonusKiPct','criticalDefensePct','criticalAttackPct','agilityPct','healthBlessingPct','freezePct','shadowPct','doubleAttackPct','doubleStrongestPct','kiPiercePct','destructionPct','angelDodgePct','doubleAllPct','enemyStatsReductionPct']);
export function scaleItem(r:ItemScalingRules,base:BonusMap,quality:number,level:number,equippable:boolean,upgradeEligible:boolean,inheritance:BonusMap={},endless=false,growth?:ItemGrowth,definitionId?:string):BonusMap{
 if(!Number.isInteger(quality)||quality<0||quality>5||(quality===5&&!endless)||!Number.isInteger(level)||level<0||level>(endless?2147483647:r.maxUpgrade))throw Error('Invalid item grade');
 const values={...validateBonusMap(base)};
 for(const [key,value] of Object.entries(validateBonusMap(inheritance)))if((flat.has(key)||percent.has(key))&&value>0)values[key]=(values[key]??0)+value;
 const multiplier=equippable?(quality===5?2.5:r.qualityMultipliers[quality]??1):1;
 if(!(equippable&&multiplier>1)&&!(level>0&&upgradeEligible))return values;
 const round=(n:number)=>multiplier===1?n:Math.round(n*multiplier*100)/100;
 for(const [key,value] of Object.entries(values)){
 const mythSet=definitionId?.startsWith('pvp-myth-');
 const rule=mythSet||percent.has(key)||explicitGrowth.has(key)?(growth?.keys?.[key]??growth?.default):undefined;
 // Stały przyrost na poziom działa też od wartości ujemnej (np. -10% ruchu maleje do 0% i dalej rośnie).
 if(rule?.perLevel!==undefined){
  // Buty Kowalskie rosną na +1…+10, potem na +20, +30 itd.
  const smithBoots=definitionId==='pvp-70-buty'&&key==='upgradeChancePct';
  const steps=smithBoots&&level>10
   ?10+Math.floor((level-10)/10):level;
  const grown=value+rule.perLevel*steps;
  if(mythSet&&specialPvp.has(key)){values[key]=grown;continue;}
  // Tylko legendarne Buty Kowalskie: ×1,6 zamiast ×2, pełne punkty procentowe.
  values[key]=smithBoots&&equippable&&quality===4?Math.floor(grown*8/5):grown>0?round(grown):grown;
  continue;
 }
 if(value<=0)continue;
 if(flat.has(key))values[key]=enhancedFlat(r,round(value),level);
 else if(percent.has(key))values[key]=round(level>0?enhancedPercent(r,value,level,rule?.target):value);
 }
 return values;
}

// percentOnly: od zestawu 250 dziedziczą się tylko bonusy procentowe (stałe wartości przechodzą w procenty nowego przedmiotu).
export function reforgeInheritance(resolvedBase:BonusMap,factor=0.5,percentOnly=false):BonusMap{
 if(!Number.isFinite(factor)||factor<0||factor>1)throw Error('Invalid inheritance factor');
 return Object.fromEntries(Object.entries(validateBonusMap(resolvedBase)).filter(([key,value])=>(percentOnly?percent.has(key):flat.has(key)||percent.has(key))&&value>0).map(([key,value])=>[key,Number((value*factor).toFixed(4))]));
}
