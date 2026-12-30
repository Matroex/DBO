// [T-009] Ścieżka Energii KI: te same liczby dla walk turowych (duel/turn) i walk na mapie (world-attacks).
export interface KiNode {value:number;extra:number;cost:number;cooldown:number}
export type KiSkill='intMirror'|'intStance'|'intParalyze'|'kiZap'|'kiDrain'|'kiOverload'|'endWave'|'endRegen'|'endCharge'|'strCrush'|'strDaze'|'strRage'|'spdStrike'|'spdConfuse'|'spdPerfect';
export type KiSkillName='mirror'|'stance'|'paralyze'|'zap'|'drain'|'overload'|'wave'|'regen'|'charge'|'crush'|'daze'|'rage'|'strike'|'confuse'|'perfect';
export type KiEffect=KiSkill|'kiAttack'|'kiShare'|'kiIgnore'|'kiEndurance'|'kiMind'|'kiAura'|'kiDisintegrate'|'kiAwaken'|'kiDominance'
 // [T-011] Ścieżka Wytrzymałości (węzły 5–15).
 |'endStrength'|'endReflect'|'endStone'|'endDrain'|'endBastion'|'endMountain'|'endWill'|'endSecond'|'endFury'
 // [T-012] Ścieżka Siły (węzły 5–15).
 |'strVigor'|'strWeak'|'strTwin'|'strFrenzy'|'strWrath'|'strGiant'|'strSurge'|'strFinish'|'strThird'
 // [T-013] Ścieżka Szybkości (węzły 5–15).
 |'spdCounter'|'spdMomentum'|'spdLastDodge'|'spdWind'|'spdFlurry'|'spdTempo'|'spdBurst'|'spdReply'|'spdBlade'
 // [T-014] Ścieżka Inteligencji (węzły 5–15).
 |'intShield'|'intBonus'|'intFirst'|'intSteal'|'intGenius'|'intDuel'|'intInsight'|'intRead'|'intLast';
// manual: gracz wyłączył samoczynne odpalanie umiejętności na mapie.
export type KiTree=Partial<Record<KiEffect,KiNode>>&{perStrength:number;perEndurance:number;manual?:boolean;auraOrder?:(keyof KiStats)[];skillOrder?:KiSkillName[];worldBossImmune?:boolean;drainBase?:'maxKi'|'kiStat';shares?:Omit<KiStats,'ki'>;weak?:{rolls:number;hits:number;points:number};rageAutoPct?:number;mirrorMax?:number};
export interface KiStats {strength:number;speed:number;endurance:number;intelligence:number;ki:number}
export const kiSkillIds:Readonly<Record<KiSkillName,KiSkill>>={zap:'kiZap',drain:'kiDrain',overload:'kiOverload',wave:'endWave',regen:'endRegen',charge:'endCharge',crush:'strCrush',daze:'strDaze',rage:'strRage',strike:'spdStrike',confuse:'spdConfuse',perfect:'spdPerfect',mirror:'intMirror',stance:'intStance',paralyze:'intParalyze'};
// Domyślne kolejności; kreator może je zmienić (tree.kiRules).
const auraOrder:(keyof KiStats)[]=['strength','speed','endurance','intelligence','ki'];
export const kiSkillOrder:KiSkillName[]=['overload','drain','zap','regen','wave','charge','rage','crush','daze','perfect','confuse','strike','paralyze','mirror','stance'];

// [T-014] Węzły 6 i 11: +/− punkty procentowe do dodatnich bonusów (bonusu z niczego nie tworzą).
export const kiBonus=(n:number,add=0,cut=0)=>n>0?Math.max(0,n+add-cut):n;
// [T-014] Przewaga inteligencji: punkty i procent (wróg bez inteligencji = bez limitu).
export function kiMindLead(intelligence:number,foe:number){
 const points=Math.max(0,intelligence-foe);
 return {points,pct:points>0?(foe>0?points/foe*100:Infinity):0};
}
// [T-009][T-011][T-012][T-013] Rzuty na starcie walki: `extra`% więcej w wymienionych statystykach, każdy rzut osobno.
const allStats=['strength','speed','endurance','intelligence','ki'] as const;
export function kiWakes(t:KiTree){
 return ([['kiAwake',t.kiAwaken,['ki']],['kiAwake',t.endWill,['endurance']],['frenzy',t.strFrenzy,allStats],['surge',t.strSurge,['strength']],['burst',t.spdBurst,['speed']],['insight',t.intInsight,['intelligence']]] as const)
  .flatMap(([flag,node,stats])=>node?[{flag,node,stats}]:[]);
}
// [T-012] Węzeł 6: rzut 0…rolls−1; trafiony słaby punkt dostaje swoją ranę, a rana rośnie o `value`% zadanych obrażeń.
export function kiWeak(t:KiTree|undefined,foe:{wounds?:number[]},damage:number,random:()=>number){
 const n=t?.strWeak,w=t?.weak;
 if(!n||!w)return {bonus:0,weak:false};
 const rolled=Math.floor(random()*w.rolls);
 if(rolled>=w.hits)return {bonus:0,weak:false};
 const point=rolled%w.points,wounds=Array.from({length:w.points},(_,i)=>foe.wounds?.[i]??0),bonus=wounds[point]!;
 wounds[point]=bonus+damage*n.value/100;foe.wounds=wounds;
 return {bonus,weak:true};
}
// [T-012] Węzły 5 i 11: dodatkowe HP za przewagę siły i obrażenia krytyczne, gdy siła > wytrzymałość + inteligencja wroga.
// [T-014] Węzeł 5 Inteligencji: dodatkowe HP za przewagę inteligencji.
export function kiLead(t:KiTree|undefined,strength:number,foe:Partial<KiStats>,intelligence=0){
 return {extraHp:Math.max(0,strength-(foe.strength??0))*(t?.strVigor?.value??0)+Math.max(0,intelligence-(foe.intelligence??0))*(t?.intShield?.value??0),
  crit:t?.strGiant&&strength>(foe.endurance??0)+(foe.intelligence??0)?t.strGiant.value:0};
}
// [T-011][T-012] Węzeł 15 Wytrzymałości i 9 Siły: mnożnik ataku za każde pełne `extra`% straconego HP.
export function kiFury(t:KiTree|undefined,hp:number|undefined,maxHp:number|undefined){
 const n=t?.endFury??t?.strWrath;
 if(!n||!(n.extra>0)||!maxHp||hp===undefined)return 1;
 return 1+Math.floor(Math.max(0,1-hp/maxHp)*100/n.extra+1e-9)*n.value/100;
}
// Bierne 5, 6, 8: wszystkie procenty od tego samego KI z początku walki (me.ki, już po ewentualnym podwojeniu).
export function kiSelf(t:KiTree,me:KiStats){
 const part=(n:KiNode|undefined)=>me.ki*(n?.value??0)/100;
 // Udziały węzła 6 w procentach (razem 100), ustawiane w kreatorze.
 const share=Math.min(me.ki,part(t.kiShare)),of=(stat:'strength'|'speed'|'endurance'|'intelligence')=>share*(t.shares?.[stat]??25)/100;
 // Wytrzymałość: węzeł 7 przenosi % pozostałych statystyk w wytrzymałość, węzeł 5 dodaje siłę za wytrzymałość.
 const stone=(t.endStone?.value??0)/100;
 const add={strength:of('strength')-me.strength*stone+me.endurance*(t.endStrength?.value??0)/100,speed:of('speed')-me.speed*stone,
  endurance:of('endurance')+part(t.kiEndurance)+(me.strength+me.speed+me.intelligence+me.ki)*stone,intelligence:of('intelligence')-me.intelligence*stone,ki:-share-me.ki*stone};
 return {...add,attack:add.strength*t.perStrength+part(t.kiAttack),armor:add.endurance*t.perEndurance};
}
// Bierne 9, 12, 15: co zostaje przeciwnikowi (ułamek każdej statystyki), co przechodzi na mnie (12) i premia do bazy moich technik.
export function kiFoe(t:KiTree,ki:number,foe:Partial<KiStats>,endurance=0,me?:KiStats){
 // [T-013] Węzeł 11: wszystkie statystyki i bonusy przeciwnika mnożone przez `tempo`.
 const tempo=1-Math.min(100,t.spdTempo?.value??0)/100;
 const theirs=foe.ki??0,lead=Math.max(0,ki-theirs);
 const gain={strength:0,speed:0,endurance:0,intelligence:0,ki:0};
 const taken=(stat:keyof KiStats)=>{
  const have=foe[stat]??0;if(have<=0)return tempo;
  let off=stat==='intelligence'?ki*(t.kiMind?.value??0)/100:0;
  const aura=t.kiAura;
  if(aura&&(t.auraOrder??auraOrder).indexOf(stat)<aura.value){gain[stat]=Math.max(0,Math.min(lead,have*aura.extra/100,have-off));off+=gain[stat];}
  return Math.max(0,1-off/have)*tempo;
 };
 const dominance=t.kiDominance;
 // Przewaga w pełnych procentach, najwyżej `extra` (przeciwnik bez KI = pełny limit).
 const percent=dominance&&lead>0?Math.min(dominance.extra,theirs>0?Math.floor(lead/theirs*100):Infinity):0;
 const left={strength:taken('strength'),speed:taken('speed'),endurance:taken('endurance'),intelligence:taken('intelligence'),ki:taken('ki')};
 // [T-011] Węzły 11 i 9: przewaga wytrzymałości. 11 dodaje jej część do każdej statystyki, 9 daje obronę i HP (`tough`).
 const theirEndurance=foe.endurance??0,more=Math.max(0,endurance-theirEndurance),mountain=more*(t.endMountain?.value??0)/100;
 if(mountain)for(const stat of Object.keys(gain) as (keyof KiStats)[])gain[stat]+=mountain;
 // [T-013] Węzeł 6: cała przewaga szybkości (× siła węzła) do siły i KI. Węzeł 8: za każdy 1% przewagi reszta statystyk rośnie o siłę węzła.
 const faster=Math.max(0,(me?.speed??0)-(foe.speed??0)),momentum=faster*(t.spdMomentum?.value??0)/100;
 gain.strength+=momentum;gain.ki+=momentum;
 const wind=t.spdWind;
 if(wind&&me&&faster>0){
  const lead=Math.min(wind.extra,(foe.speed??0)>0?Math.floor(faster/foe.speed!*100):Infinity);
  for(const stat of ['strength','endurance','intelligence','ki'] as const)gain[stat]+=me[stat]*lead*wind.value/100;
 }
 // [T-014] Węzły 5, 7, 9: przewaga inteligencji nad wrogiem (statystyki ze startu walki).
 const mind=kiMindLead(me?.intelligence??0,foe.intelligence??0),genius=mind.points*(t.intGenius?.value??0);
 if(genius)for(const stat of ['strength','speed','endurance','ki'] as const)gain[stat]+=genius;
 const firstPct=t.intFirst?Math.min(t.intFirst.extra,Math.floor(mind.pct+1e-9))*t.intFirst.value:0;
 const bastion=t.endBastion;
 const tough=bastion&&more>0?Math.min(bastion.extra,theirEndurance>0?Math.floor(more/theirEndurance*100):Infinity)*bastion.value:0;
 return {...left,tempo,tough,gain:{...gain,attack:gain.strength*t.perStrength,armor:gain.endurance*t.perEndurance+mind.points*(t.intShield?.value??0)},firstPct,mindPct:mind.pct,techniqueBase:percent*(dominance?.value??0)};
}
// Umiejętność gotowa: odnowienie jak w technikach (tura − ostatnie użycie > odnowienie) i starcza KI.
// Koszt: porażenie % maks. KI, wyssanie punkty KI, przeładowanie % aktualnego KI.
export function kiSkillCost(id:KiSkill,node:KiNode,ki:number,maxKi:number){
 return Math.round(id==='kiZap'?maxKi*node.cost/100:id==='kiOverload'?ki*node.cost/100:node.cost);
}
