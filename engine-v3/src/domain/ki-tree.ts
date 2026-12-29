// [T-009] Ścieżka Energii KI: te same liczby dla walk turowych (duel/turn) i walk na mapie (world-attacks).
export interface KiNode {value:number;extra:number;cost:number;cooldown:number}
export type KiSkill='kiZap'|'kiDrain'|'kiOverload';
export type KiEffect=KiSkill|'kiAttack'|'kiShare'|'kiIgnore'|'kiEndurance'|'kiMind'|'kiAura'|'kiDisintegrate'|'kiAwaken'|'kiDominance';
// manual: gracz wyłączył samoczynne odpalanie umiejętności na mapie.
export type KiTree=Partial<Record<KiEffect,KiNode>>&{perStrength:number;perEndurance:number;manual?:boolean;auraOrder?:(keyof KiStats)[];skillOrder?:('zap'|'drain'|'overload')[];worldBossImmune?:boolean;drainBase?:'maxKi'|'kiStat';shares?:Omit<KiStats,'ki'>};
export interface KiStats {strength:number;speed:number;endurance:number;intelligence:number;ki:number}
export const kiSkillIds:Readonly<Record<'zap'|'drain'|'overload',KiSkill>>={zap:'kiZap',drain:'kiDrain',overload:'kiOverload'};
// Domyślne kolejności; kreator może je zmienić (tree.kiRules).
const auraOrder:(keyof KiStats)[]=['strength','speed','endurance','intelligence','ki'];
export const kiSkillOrder:('zap'|'drain'|'overload')[]=['overload','drain','zap'];

// Bierne 5, 6, 8: wszystkie procenty od tego samego KI z początku walki (me.ki, już po ewentualnym podwojeniu).
export function kiSelf(t:KiTree,me:KiStats){
 const part=(n:KiNode|undefined)=>me.ki*(n?.value??0)/100;
 // Udziały węzła 6 w procentach (razem 100), ustawiane w kreatorze.
 const share=Math.min(me.ki,part(t.kiShare)),of=(stat:'strength'|'speed'|'endurance'|'intelligence')=>share*(t.shares?.[stat]??25)/100;
 const add={strength:of('strength'),speed:of('speed'),endurance:of('endurance')+part(t.kiEndurance),intelligence:of('intelligence'),ki:-share};
 return {...add,attack:add.strength*t.perStrength+part(t.kiAttack),armor:add.endurance*t.perEndurance};
}
// Bierne 9, 12, 15: co zostaje przeciwnikowi (ułamek każdej statystyki), co przechodzi na mnie (12) i premia do bazy moich technik.
export function kiFoe(t:KiTree,ki:number,foe:Partial<KiStats>){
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
 return {...left,gain:{...gain,attack:gain.strength*t.perStrength,armor:gain.endurance*t.perEndurance},techniqueBase:percent*(dominance?.value??0)};
}
// Umiejętność gotowa: odnowienie jak w technikach (tura − ostatnie użycie > odnowienie) i starcza KI.
// Koszt: porażenie % maks. KI, wyssanie punkty KI, przeładowanie % aktualnego KI.
export function kiSkillCost(id:KiSkill,node:KiNode,ki:number,maxKi:number){
 return Math.round(id==='kiZap'?maxKi*node.cost/100:id==='kiOverload'?ki*node.cost/100:node.cost);
}
