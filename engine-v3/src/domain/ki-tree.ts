// [T-009] Ścieżka Energii KI: te same liczby dla walk turowych (duel/turn) i walk na mapie (world-attacks).
export interface KiNode {value:number;extra:number;cost:number;cooldown:number}
export type KiSkill='kiZap'|'kiDrain'|'kiOverload'|'endWave'|'endRegen'|'endCharge';
export type KiSkillName='zap'|'drain'|'overload'|'wave'|'regen'|'charge';
export type KiEffect=KiSkill|'kiAttack'|'kiShare'|'kiIgnore'|'kiEndurance'|'kiMind'|'kiAura'|'kiDisintegrate'|'kiAwaken'|'kiDominance'
 // [T-011] Ścieżka Wytrzymałości (węzły 5–15).
 |'endStrength'|'endReflect'|'endStone'|'endDrain'|'endBastion'|'endMountain'|'endWill'|'endSecond'|'endFury';
// manual: gracz wyłączył samoczynne odpalanie umiejętności na mapie.
export type KiTree=Partial<Record<KiEffect,KiNode>>&{perStrength:number;perEndurance:number;manual?:boolean;auraOrder?:(keyof KiStats)[];skillOrder?:KiSkillName[];worldBossImmune?:boolean;drainBase?:'maxKi'|'kiStat';shares?:Omit<KiStats,'ki'>};
export interface KiStats {strength:number;speed:number;endurance:number;intelligence:number;ki:number}
export const kiSkillIds:Readonly<Record<KiSkillName,KiSkill>>={zap:'kiZap',drain:'kiDrain',overload:'kiOverload',wave:'endWave',regen:'endRegen',charge:'endCharge'};
// Domyślne kolejności; kreator może je zmienić (tree.kiRules).
const auraOrder:(keyof KiStats)[]=['strength','speed','endurance','intelligence','ki'];
export const kiSkillOrder:KiSkillName[]=['overload','drain','zap','regen','wave','charge'];

// [T-009][T-011] Przebudzenie na starcie: węzeł 14 KI mnoży KI, węzeł 12 Wytrzymałości wytrzymałość.
export const kiWake=(t:KiTree)=>t.kiAwaken?{stat:'ki' as const,node:t.kiAwaken}:t.endWill?{stat:'endurance' as const,node:t.endWill}:null;
// [T-011] Węzeł 15: mnożnik ataku za każde pełne `extra`% straconego HP.
export function kiFury(t:KiTree|undefined,hp:number|undefined,maxHp:number|undefined){
 const n=t?.endFury;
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
export function kiFoe(t:KiTree,ki:number,foe:Partial<KiStats>,endurance=0){
 const theirs=foe.ki??0,lead=Math.max(0,ki-theirs);
 const gain={strength:0,speed:0,endurance:0,intelligence:0,ki:0};
 const taken=(stat:keyof KiStats)=>{
  const have=foe[stat]??0;if(have<=0)return 1;
  let off=stat==='intelligence'?ki*(t.kiMind?.value??0)/100:0;
  const aura=t.kiAura;
  if(aura&&(t.auraOrder??auraOrder).indexOf(stat)<aura.value){gain[stat]=Math.max(0,Math.min(lead,have*aura.extra/100,have-off));off+=gain[stat];}
  return Math.max(0,1-off/have);
 };
 const dominance=t.kiDominance;
 // Przewaga w pełnych procentach, najwyżej `extra` (przeciwnik bez KI = pełny limit).
 const percent=dominance&&lead>0?Math.min(dominance.extra,theirs>0?Math.floor(lead/theirs*100):Infinity):0;
 const left={strength:taken('strength'),speed:taken('speed'),endurance:taken('endurance'),intelligence:taken('intelligence'),ki:taken('ki')};
 // [T-011] Węzły 11 i 9: przewaga wytrzymałości. 11 dodaje jej część do każdej statystyki, 9 daje obronę i HP (`tough`).
 const theirEndurance=foe.endurance??0,more=Math.max(0,endurance-theirEndurance),mountain=more*(t.endMountain?.value??0)/100;
 if(mountain)for(const stat of Object.keys(gain) as (keyof KiStats)[])gain[stat]+=mountain;
 const bastion=t.endBastion;
 const tough=bastion&&more>0?Math.min(bastion.extra,theirEndurance>0?Math.floor(more/theirEndurance*100):Infinity)*bastion.value:0;
 return {...left,tough,gain:{...gain,attack:gain.strength*t.perStrength,armor:gain.endurance*t.perEndurance},techniqueBase:percent*(dominance?.value??0)};
}
// Umiejętność gotowa: odnowienie jak w technikach (tura − ostatnie użycie > odnowienie) i starcza KI.
// Koszt: porażenie % maks. KI, wyssanie punkty KI, przeładowanie % aktualnego KI.
export function kiSkillCost(id:KiSkill,node:KiNode,ki:number,maxKi:number){
 return Math.round(id==='kiZap'?maxKi*node.cost/100:id==='kiOverload'?ki*node.cost/100:node.cost);
}
