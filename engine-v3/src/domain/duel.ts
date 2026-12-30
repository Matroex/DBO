import type {CombatRules} from './combat.js';
import type {TechniqueRules} from './techniques.js';
import {kiSelf,kiFoe,kiWakes,kiLead,kiBonus,type KiStats} from './ki-tree.js';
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
function prepare(side:DuelParticipant,enemy:DuelParticipant,mode:string,random:()=>number){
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
 if(foe.enemyCurrentHpPct&&f.hp>0)f.hp=Math.max(1,f.hp*(1-foe.enemyCurrentHpPct/100));
 if(foe.enemyDefensePct)f.armor*=Math.max(0,1-foe.enemyDefensePct/100);
 return f;
}
// [T-009] Bierne Energii KI: raz na początku walki, obie strony od statystyk sprzed biernych.
const kiStats=(f:Fighter):KiStats=>({strength:f.strength??0,speed:f.speed,endurance:f.endurance??0,intelligence:f.intelligence,ki:f.kiStat});
function awaken(f:Fighter,random:()=>number):Fighter{
 const t=f.kiTree;
 if(!t)return f;
 const base=kiStats(f),more={strength:0,speed:0,endurance:0,intelligence:0,ki:0};
 for(const {node,stats} of kiWakes(t))if(random()*100<node.value)for(const s of stats)more[s]+=base[s]*node.extra/100;
 const twin=t.strTwin&&random()*100<t.strTwin.value?Math.round(t.strTwin.extra):0;
 if(!twin&&!Object.values(more).some(n=>n))return f;
 return {...f,...twin&&{twin},kiStat:f.kiStat+more.ki,speed:f.speed+more.speed,intelligence:f.intelligence+more.intelligence,
  ...f.strength!==undefined&&{strength:f.strength+more.strength},...f.endurance!==undefined&&{endurance:f.endurance+more.endurance},
  attack:f.attack+more.strength*t.perStrength,armor:f.armor+more.endurance*t.perEndurance};
}
// Procentowe bonusy (ciosy i szanse): Tempo Szybkości (węzeł 11) mnoży, węzły 6 i 11 Inteligencji dodają i odejmują punkty;
// ujemne zostają. `HitInput` atakującego niesie też redukcje broniącego, więc każdą grupę zmienia jej właściciel i jego wróg.
const offense=['criticalChancePct','criticalBonusPct','penetrationPct','averageDamagePct','outgoingRacePct'] as const;
const defense=['criticalReductionPct','incomingRacePct','techniqueReductionPct','extraTechniqueReductionPct'] as const;
function bonused(f:Fighter,foe:Fighter,tempo:number,foeTempo:number):Fighter{
 const mine=(n:number)=>kiBonus(n>0?n*foeTempo:n,f.kiTree?.intBonus?.value,foe.kiTree?.intDuel?.value);
 const theirs=(n:number)=>kiBonus(n>0?n*tempo:n,foe.kiTree?.intBonus?.value,f.kiTree?.intDuel?.value);
 const hit=(h:Fighter['normal'])=>{
  const out={...h};
  for(const k of offense){const n=out[k];if(n!==undefined)out[k]=mine(n);}
  for(const k of defense){const n=out[k];if(n!==undefined)out[k]=theirs(n);}
  return out;
 };
 return {...f,normal:hit(f.normal),technique:hit(f.technique),stunChancePct:mine(f.stunChancePct),stunResistancePct:mine(f.stunResistancePct),
  ...f.bleedChancePct!==undefined&&{bleedChancePct:mine(f.bleedChancePct)},...f.doubleAttackPct!==undefined&&{doubleAttackPct:mine(f.doubleAttackPct)}};
}
function kiStart(f:Fighter,foe:Fighter):Fighter{
 if(!f.kiTree&&!foe.kiTree)return f;
 const own=f.kiTree?kiSelf(f.kiTree,kiStats(f)):null,mine=f.kiTree?kiFoe(f.kiTree,f.kiStat,kiStats(foe),f.endurance??0,kiStats(f)):null;
 const theirs=foe.kiTree?kiFoe(foe.kiTree,foe.kiStat,kiStats(f),foe.endurance??0,kiStats(foe)):null;
 const tough=1+(mine?.tough??0)/100;
 // [T-012] Węzły 5 i 11 porównują statystyki ze startu walki.
 const lead=kiLead(f.kiTree,f.strength??0,kiStats(foe),f.intelligence),changed=bonused(f,foe,mine?.tempo??1,theirs?.tempo??1);
 // Węzeł 7 Inteligencji: premia do obrażeń za przewagę; węzeł 11 Siły: do obrażeń krytycznych.
 const extra=(hit:Fighter['normal'])=>({...hit,criticalBonusPct:hit.criticalBonusPct+lead.crit,averageDamagePct:hit.averageDamagePct+(mine?.firstPct??0)});
 // Węzeł 12: to, co traci przeciwnik, dostaje właściciel.
 const gain=mine?.gain,next=(value:number,stat:keyof KiStats,add=0)=>Math.max(0,value*(theirs?.[stat]??1)+add+(gain?.[stat]??0));
 return {...changed,normal:extra(changed.normal),technique:extra(changed.technique),...mine&&{mindPct:mine.mindPct},attack:Math.max(0,f.attack*(theirs?.strength??1)+(own?.attack??0)+(gain?.attack??0)),armor:Math.max(0,f.armor*(theirs?.endurance??1)+(own?.armor??0)+(gain?.armor??0))*tough,hp:f.hp*tough+lead.extraHp,
  ...f.strength!==undefined&&{strength:next(f.strength,'strength',own?.strength)},...f.endurance!==undefined&&{endurance:next(f.endurance,'endurance',own?.endurance)},
  speed:next(f.speed,'speed',own?.speed),intelligence:next(f.intelligence,'intelligence',own?.intelligence),kiStat:next(f.kiStat,'ki',own?.ki),
  ...mine?.techniqueBase&&{kiBase:mine.techniqueBase}};
}
export function simulateDuel(r:CombatRules,t:TechniqueRules,rules:DuelRules,player:DuelParticipant,enemy:DuelParticipant,mode:'pvm'|'pvp',random:()=>number,active:ActiveSkillRules=legacyActiveSkillRules){
 active=validateActiveSkillRules(active);
 const maxRounds=validateDuelRules(rules).maxRounds;
 const ready=(f:Fighter):Fighter=>startEffects({...f,maxHp:f.hp,maxKi:f.ki},f.passive);
 const first=awaken(prepare(player,enemy,mode,random),random),second=awaken(prepare(enemy,player,mode,random),random);
 let p=ready(kiStart(first,second)),e=ready(kiStart(second,first));
 // [T-014] Węzeł 7: Pierwszy Ruch zawsze zaczyna; gdy mają go obie strony, mądrzejsza.
 const first1=!!p.kiTree?.intFirst,first2=!!e.kiTree?.intFirst;
 const starts=first1!==first2?first1:first1&&p.intelligence!==e.intelligence?p.intelligence>e.intelligence:p.speed>=e.speed;
 const order:('player'|'enemy')[]=starts?['player','enemy']:['enemy','player'];
 const log:DuelLog[]=[];
 const frame=():DuelVitals=>({player:vitals(p),enemy:vitals(e)});
 const start=frame();
 const finish=(outcome:'win'|'loss'|'draw',rounds:number)=>({outcome,rounds,maxRounds,start,player:p,enemy:e,log});
 if(p.hp<=0||e.hp<=0)return finish(p.hp>0?'win':'loss',0);
 for(let round=1;round<=maxRounds;round++){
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
