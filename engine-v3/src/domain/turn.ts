import {type CombatRules} from './combat.js';
import {resolveHit,stunChance,type HitInput} from './hit.js';
import {type TechniqueRules,attackRules,shotFactors,techniqueReady,techniqueAttack,intelligenceReduction} from './techniques.js';
export const legacyActiveSkillRules=Object.freeze({"guardRounds":2,"guardPerRankPct":2,"stunRounds":2,"stunPerRankPct":1,"bleedRounds":3,"bleedPerRankPct":1,"bleedDamagePct":10,"kiStrikeBasePct":110,"kiStrikePerRankPct":0.5});
export type ActiveSkillRules={guardRounds:number;guardPerRankPct:number;stunRounds:number;stunPerRankPct:number;bleedRounds:number;bleedPerRankPct:number;bleedDamagePct:number;kiStrikeBasePct:number;kiStrikePerRankPct:number};
export function validateActiveSkillRules(input:unknown):ActiveSkillRules{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('invalid_content_definition');
 const data=input as Record<string,unknown>;
 const keys=Object.keys(legacyActiveSkillRules);
 if(Object.keys(data).length!==keys.length||!keys.every(k=>{
  const n=data[k];return typeof n==='number'&&Number.isFinite(n)&&n>=0&&(k.endsWith('Rounds')?Number.isInteger(n)&&n<=100:k==='kiStrikeBasePct'?n>=100&&n<=1000:k==='guardPerRankPct'?n<=10:n<=100);
 }))throw Error('invalid_content_definition');
 return {...data} as ActiveSkillRules;
}
export interface Fighter {
 doubleWinPct?:number;enemyCurrentHpPct?:number;enemyDefensePct?:number;drainBonusHpPct?:number;drainBonusKiPct?:number;criticalDefensePct?:number;criticalAttackPct?:number;agilityPct?:number;healthBlessingPct?:number;freezePct?:number;shadowPct?:number;
 baseHp?:number;baseKi?:number;frozen?:boolean;incomingCount?:number;firstHitTaken?:boolean;
 // Display-only sum of attributes; never used by hit or technique formulas.
 power?:number|null;
 doubleAttackPct?:number;kiPiercePct?:number;destructionPct?:number;destroyed?:boolean;
 angelDodgePct?:number;protectedUntil?:number;bleedResistance?:number;
 hp:number;ki:number;attack:number;armor:number;speed:number;intelligence:number;kiStat:number;
 techniquePvm:number;techniquePvp:number;techniqueValuePct:number;techniqueDamagePct:number;
 normal:HitInput;technique:HitInput;bleedChancePct?:number;stunChancePct:number;stunResistancePct:number;
 bleedTurns:number;bleedDamage:number;stunTurns:number;guardTurns:number;guardReduction:number;
 lastTechniqueRound:Record<string,number>;
 // Premia z przemiany (Kaioken): % do obrażeń przez buffTurns własnych tur; transformUses liczy użycia w tej walce.
 buffTurns?:number;buffPct?:number;transformUses?:number;
}
export type Move={kind:'normal'}|{kind:'guard'|'stun'|'bleed'|'kiStrike';rank:number}|{kind:'technique';id:string;cost:number;baseDamage:number;shots?:number;cooldownRounds?:number;kiAttackFactor?:number}|{kind:'transformation';id:string;costKi:number;costHpPct:number;damagePct:number;durationTurns:number;cooldownRounds:number;backlash:number};
export interface TurnEvent {kind:string;damage?:number;critical?:boolean;buffPct?:number;kiCost?:number;hpCost?:number}
export function resolveTurn(r:CombatRules,t:TechniqueRules,actor:Fighter,target:Fighter,move:Move,round:number,mode:'pvm'|'pvp',random:()=>number,active:ActiveSkillRules=legacyActiveSkillRules){
 const a={...actor,lastTechniqueRound:{...actor.lastTechniqueRound}},d={...target,lastTechniqueRound:{...target.lastTechniqueRound}};
 const events:TurnEvent[]=[];
 const roll=(pct:number)=>{const p=Math.min(100,Math.max(0,pct));if(p===0)return false;const n=random();if(!Number.isFinite(n)||n<0||n>=1)throw Error('Invalid random sample');return n*100<p;};
 const finish=()=>{if(d.guardTurns>0)d.guardTurns--;return {actor:a,target:d,events};};
 if(a.hp<=0||d.hp<=0)return {actor:a,target:d,events};
 if(a.bleedTurns>0){a.bleedTurns--;const damage=mode==='pvp'&&(a.protectedUntil??0)>=round?0:Math.min(a.hp,a.bleedDamage*(1-(a.guardTurns>0?a.guardReduction:0)));a.hp-=damage;events.push({kind:'bleedTick',damage});if(a.hp<=0)return finish();}
 if(a.stunTurns>0){a.stunTurns--;events.push({kind:'stunned'});return finish();}
 // Premia z przemiany trwa określoną liczbę własnych tur po włączeniu; sama tura włączenia jej nie zużywa.
 const buffActive=(a.buffTurns??0)>0;if(buffActive)a.buffTurns=(a.buffTurns??0)-1;
 if(move.kind==='transformation'){
  // Każde kolejne użycie w walce mnoży koszt KI, koszt % aktualnego HP i premię przez backlash (x2, x4, ...).
  const uses=a.transformUses??0,factor=Math.pow(move.backlash,uses),last=a.lastTechniqueRound[move.id];
  const kiCost=Math.round(move.costKi*factor),hpPct=Math.min(95,move.costHpPct*factor);
  if(a.ki>=kiCost&&(last===undefined||round-last>move.cooldownRounds)){
   const hpCost=Math.min(Math.max(0,a.hp-1),Math.floor(a.hp*hpPct/100));
   a.ki-=kiCost;a.hp-=hpCost;a.lastTechniqueRound[move.id]=round;a.transformUses=uses+1;a.buffTurns=move.durationTurns;a.buffPct=move.damagePct*factor;
   events.push({kind:'transformation',buffPct:a.buffPct,kiCost,hpCost});return finish();
  }
 }
 if(move.kind==='guard'&&move.rank>0){a.guardTurns=active.guardRounds;a.guardReduction=move.rank*active.guardPerRankPct/100;events.push({kind:'guard'});return finish();}
 const tech=move.kind==='technique'&&techniqueReady({...t,cooldownRounds:move.cooldownRounds??t.cooldownRounds},round,a.lastTechniqueRound[move.id],a.ki,move.cost)?move:undefined;
 if(tech){a.ki-=tech.cost;a.lastTechniqueRound[tech.id]=round;}
 const extra=mode==='pvp'&&roll(a.doubleAttackPct??0);
 for(let strike=0;strike<=(extra?1:0)&&d.hp>0;strike++){
 const basicExtra=strike===1;
 if(basicExtra)events.push({kind:'doubleAttack'});
 const shot=basicExtra?undefined:tech;
 const attack=(shot?techniqueAttack(attackRules(t,shot.id,shot.kiAttackFactor),shot.baseDamage,mode==='pvp'?a.techniquePvp:a.techniquePvm,a.kiStat,a.techniqueValuePct,a.techniqueDamagePct):a.attack)*(1+(buffActive?(a.buffPct??0):0)/100);
 const factors=shotFactors(shot?.id,shot?.shots);
 // Jeden rzut na atak, również przy siedmiu pociskach Działa KI.
 if(mode==='pvp'){
  if(d.incomingCount!==undefined && ++d.incomingCount%5===0){events.push({kind:'dodge'});continue;}
  if((d.protectedUntil??0)<round&&roll(d.angelDodgePct??0))d.protectedUntil=round+1;
  if((d.protectedUntil??0)>=round){events.push({kind:'angelDodge'});continue;}
 }
 for(const factor of factors){
 if(d.hp<=0)break;
 const result=resolveHit(r,{...(shot?a.technique:a.normal),attack:attack*factor,
  bypassPct:mode==='pvp'?a.criticalAttackPct??0:0,
  firstDefensePct:mode==='pvp'&&!d.firstHitTaken?d.criticalDefensePct??0:0,armor:d.armor,attackerSpeed:a.speed,defenderSpeed:d.speed,technique:!!shot,intelligenceReduction:shot?Math.max(0,intelligenceReduction(t,d.intelligence,a.intelligence)-(mode==='pvp'?(a.kiPiercePct??0)/100:0)):0,guardReduction:d.guardTurns>0?d.guardReduction:0,forcedCriticalMultiplier:!basicExtra&&move.kind==='kiStrike'&&move.rank>0?active.kiStrikeBasePct/100+(move.rank-1)*active.kiStrikePerRankPct/100:0},random);
 if(result.dodged){events.push({kind:'dodge'});continue;}
 if(mode==='pvp'&&d.criticalDefensePct)d.firstHitTaken=true;
 const damage=Math.min(d.hp,result.damage*(mode==='pvp'&&a.destroyed ? 0.9:1));d.hp-=damage;events.push({kind:shot?'technique':'hit',damage,critical:result.critical});
 if(mode==='pvp'&&damage>0&&d.hp>0&&!d.frozen&&!d.destroyed&&roll(a.destructionPct??0)){
  d.destroyed=true;events.push({kind:'destruction'});
 }
 if(!shot&&damage>0&&d.hp>0){
 const stun=!basicExtra&&move.kind==='stun'&&move.rank>0?move.rank*active.stunPerRankPct+a.stunChancePct:mode==='pvp'?a.stunChancePct:0;
 if(stun>0&&roll(stunChance(stun,d.stunResistancePct))){d.stunTurns=active.stunRounds;events.push({kind:'stun'});}
 const bleed=(!basicExtra&&move.kind==='bleed'?move.rank*active.bleedPerRankPct:0)+(mode==='pvp'?a.bleedChancePct??0:0);
 if(roll(mode==='pvp'?stunChance(bleed,d.bleedResistance??0):bleed)){d.bleedTurns=active.bleedRounds;d.bleedDamage=damage*active.bleedDamagePct/100;events.push({kind:'bleed'});}
 }
 }
 }
 return finish();
}
