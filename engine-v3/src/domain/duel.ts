import {type CombatRules,curve} from './combat.js';
import type {TechniqueRules} from './techniques.js';
import {resolveTurn,startEffects,legacyActiveSkillRules,validateActiveSkillRules,type ActiveSkillRules,type Fighter,type Move,type TurnEvent} from './turn.js';
export interface DuelRules {maxRounds:number}
interface Opening {attributes:number[];all:number;best:number;attack:number;armor:number;hp:number;ki:number}
export interface DuelParticipant {frozen?:DuelParticipant;opening?:Opening;fighter:Fighter;moves:readonly Move[];enemyStatsReductionPct:number}
// maxHp tylko przy formie, która je powiększa (pasek w oknie walki).
const vitals=(fighter:Fighter)=>({hp:fighter.hp,ki:fighter.ki,...fighter.formHp?{maxHp:fighter.maxHp}:{}});
type DuelVitals={player:ReturnType<typeof vitals>;enemy:ReturnType<typeof vitals>};
export interface DuelLog {round:number;side:'player'|'enemy';events:TurnEvent[];vitals:DuelVitals}
export function validateDuelRules(input:unknown):DuelRules{
 const n=(input as Partial<DuelRules>|null)?.maxRounds;
 if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>10000)throw Error('Invalid duel rounds');
 return {maxRounds:n};
}
function weaken(f:Fighter,pct:number):Fighter{
 if(!Number.isFinite(pct))throw Error('Invalid stat reduction');
 const scale=1-Math.min(100,Math.max(0,pct))/100;
 return {...f,...(typeof f.power==='number'&&Number.isFinite(f.power)?{power:f.power*scale}:{}),speed:f.speed*scale,...f.strength!==undefined&&{strength:f.strength*scale},...f.endurance!==undefined&&{endurance:f.endurance*scale},attack:f.attack*scale,armor:f.armor*scale,intelligence:f.intelligence*scale,kiStat:f.kiStat*scale,lastTechniqueRound:{...f.lastTechniqueRound}};
}
function startFighter(side:DuelParticipant,mode:string,random:()=>number){
 const o=side.opening,f=side.fighter;
 if(mode!=='pvp'||!o)return f;
 const all=o.all>0&&random()*100<o.all;
 if(!all&&!(o.best>0&&random()*100<o.best))return f;
 const highest=Math.max(...o.attributes);
 const tied=o.attributes.flatMap((v,i)=>v===highest?[i]:[]);
 const index=tied[!all&&tied.length>1?Math.floor(random()*tied.length):0];
 const double=(i:number)=>all||i===index;
 return {...f,power:o.attributes.reduce((n,v,i)=>n+v*(double(i)?2:1),0),
  ...f.strength!==undefined&&{strength:double(0)?2*f.strength:f.strength},...f.endurance!==undefined&&{endurance:double(2)?2*f.endurance:f.endurance},
  attack:double(0)?o.attack:f.attack,speed:double(1)?2*f.speed:f.speed,
  armor:double(2)?o.armor:f.armor,hp:double(2)?o.hp:f.hp,
  intelligence:double(3)?2*f.intelligence:f.intelligence,
  kiStat:double(4)?2*f.kiStat:f.kiStat,ki:double(4)?o.ki:f.ki};
}
function prepare(side:DuelParticipant,enemy:DuelParticipant,mode:string,random:()=>number,curveK?:number){
 if(mode!=='pvp')return weaken(side.fighter,enemy.enemyStatsReductionPct);
 const roll=(n=0)=>n>0&&random()*100<n;
 const frozen=roll(side.fighter.freezePct);
 const f=weaken(startFighter(frozen?side.frozen??side:side,mode,random),frozen?0:enemy.enemyStatsReductionPct);
 if(roll(f.agilityPct))f.incomingCount=0;
 if(roll(f.healthBlessingPct))f.hp*=2;
 if(frozen)return {...f,frozen:true};
 const foe=enemy.fighter;
 if(roll(foe.drainBonusHpPct))f.hp-=Math.max(0,f.hp-(f.baseHp??f.hp))/2;
 if(roll(foe.drainBonusKiPct))f.ki-=Math.max(0,f.ki-(f.baseKi??f.ki))/2;
 if(foe.enemyCurrentHpPct&&f.hp>0)f.hp=Math.max(1,f.hp*(1-curve(foe.enemyCurrentHpPct,curveK)/100));
 if(foe.enemyDefensePct)f.armor*=1-curve(foe.enemyDefensePct,curveK)/100;
 return f;
}
// [46b] Po tej rundzie obie strony naraz tracą co rundę drainStartPct% maks. HP, za każdym razem dwa razy więcej.
export const drainAfterRound=10,drainStartPct=2;
export function simulateDuel(r:CombatRules,t:TechniqueRules,rules:DuelRules,player:DuelParticipant,enemy:DuelParticipant,mode:'pvm'|'pvp',random:()=>number,active:ActiveSkillRules=legacyActiveSkillRules){
 active=validateActiveSkillRules(active);
 const maxRounds=validateDuelRules(rules).maxRounds;
 const ready=(f:Fighter):Fighter=>startEffects({...f,maxHp:f.hp,maxKi:f.ki,turnDamage:0},f.passive);
 let p=ready(prepare(player,enemy,mode,random,r.reductionCurveK)),e=ready(prepare(enemy,player,mode,random,r.reductionCurveK));
 const order:('player'|'enemy')[]=p.speed>=e.speed?['player','enemy']:['enemy','player'];
 const log:DuelLog[]=[];
 const frame=():DuelVitals=>({player:vitals(p),enemy:vitals(e)});
 const start=frame();
 const finish=(outcome:'win'|'loss'|'draw',rounds:number)=>({outcome,rounds,maxRounds,start,player:p,enemy:e,log});
 if(p.hp<=0||e.hp<=0)return finish(p.hp>0?'win':'loss',0);
 for(let round=1;round<=maxRounds;round++){
  if(round>drainAfterRound){
   const lost=drainStartPct/100*2**(round-1-drainAfterRound),x=p.hp/p.maxHp!-lost,y=e.hp/e.maxHp!-lost;
   for(const [side,f,left] of [['player',p,x],['enemy',e,y]] as const){
    const hp=Math.max(0,left*f.maxHp!),damage=f.hp-hp;f.hp=hp;
    log.push({round,side,events:[{kind:'drain',damage}],vitals:frame()});
   }
   // Gdy życie kończy się obu, wygrywa ten, komu zostało go więcej; przy równym rzut monetą.
   if(x<=0||y<=0)return finish(Math.abs(x-y)<1e-9?random()<.5?'win':'loss':x>y?'win':'loss',round);
  }
  for(const side of order){
   const isPlayer=side==='player';
   const move=(isPlayer?player.moves:enemy.moves)[round-1]??{kind:'normal'};
   const result=resolveTurn(r,t,isPlayer?p:e,isPlayer?e:p,move,round,mode,random,active);
   if(isPlayer){p=result.actor;e=result.target;}else{e=result.actor;p=result.target;}
   log.push({round,side,events:result.events,vitals:frame()});
   if(p.hp<=0||e.hp<=0)return finish(p.hp>0?'win':'loss',round);
  }
 }
 return finish('draw',maxRounds);
}
