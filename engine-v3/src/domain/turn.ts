import {type CombatRules,damageAfterArmor,effectiveArmor} from './combat.js';
import {resolveHit,stunChance,type HitInput} from './hit.js';
import {type KiTree,type KiNode,kiSkillIds,kiSkillCost,kiFury,kiWeak} from './ki-tree.js';
import {type TechniqueRules,attackRules,strikeFactors,techniqueReady,techniqueAttack,intelligenceReduction} from './techniques.js';
import {stackedBonus} from './equipment-bonuses.js';
import {ownValue} from './own.js';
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
 // [40b] Efekty technik. Czasy liczą się w turach postaci, która ma efekt.
 maxHp?:number;maxKi?:number;
 passive?:Effects|undefined;buffEffects?:Effects|undefined;
 regenHp?:Timed|undefined;regenKi?:Timed|undefined;reduce?:Timed|undefined;evade?:Timed|undefined;weaken?:Timed|undefined;
 shield?:number|undefined;shieldTurns?:number|undefined; // przemiana (w PvM bez końca)
 techShield?:number|undefined;techShieldTurns?:number|undefined;
 counter?:{turns:number;pct:number;stored:number;every?:number|undefined}|undefined;
 charge?:{turns:number;move:TechniqueMove}|undefined;
 absorbed?:Absorbed|undefined;
 gathered?:Record<string,number>;
 // [42a] Siła i wytrzymałość liczą serię zwykłych ataków i premie do statystyk.
 strength?:number;endurance?:number;
 // Premie i dodatkowe HP przemiany włączonej w walce (% statystyk, punkty HP).
 formStats?:Record<Stat,number>|undefined;formHp?:number|undefined;formLock?:string;
 revived?:boolean;
 // [T-009] Ścieżka Energii KI: parametry, premia do bazy technik, przeładowanie i dezintegracja na tej postaci.
 kiTree?:KiTree|undefined;kiBase?:number;kiOverload?:number;disintegrate?:number;
 // [T-011] Wytrzymałość: obrażenia do oddania (odbicie, Drugi Oddech), zużyty Drugi Oddech, Fala na tej postaci (na turę) i Ostatni Szturm.
 backlash?:number;windUsed?:boolean;quake?:number;endCharge?:{turns:number;amount:number}|undefined;
 // [T-012] Siła: dodatkowe ciosy (węzeł 7), licznik trafień (15), zmiażdżona obrona (4), rany słabych punktów (6) i Szał (16).
 twin?:number;landed?:number;crushed?:boolean;wounds?:number[];rage?:{turns:number;pct:number}|undefined;
 // [43b] Tury włączonej formy (premia rosnąca) i obrażenia przyjęte, oddawane na jej koniec.
 formTurns?:number;formDamage?:number|undefined;
 // [T-013] Szybkość: licznik zwykłych ataków (węzeł 9) i perfekcyjny unik (16).
 swings?:number;perfect?:{turns:number}|undefined;
 // [T-014] Inteligencja: przewaga w % ze startu walki, Obrócona Siła na tej postaci, Paraliż na tej postaci,
 // przechwycony ruch czekający na następny atak i zużyta Ostatnia Myśl.
 mindPct?:number;mirrored?:{left:number;pct:number}|undefined;held?:number;stolen?:{move:Move;node?:KiNode}|undefined;lastThought?:boolean;
}
export const statKeys=['strength','speed','endurance','intelligence','ki'] as const;
export type Stat=typeof statKeys[number];
// [42a] Procent premii do każdej statystyki; najsilniejsze liczone od podanych wartości, remis wg kolejności statKeys.
export function statBonus(fx:Effects|undefined,values:Record<Stat,number>){
 const order=[...statKeys].sort((a,b)=>values[b]-values[a]);
 return Object.fromEntries(statKeys.map(k=>[k,(fx?.statsAll?.pct??0)+(k===order[0]?fx?.statStrongest?.pct??0:0)+(order.indexOf(k)<3?fx?.statTop3?.pct??0:0)+(fx?.statsSelected?.[`${k}Pct`]??0)])) as Record<Stat,number>;
}
export const basicSeriesHits=(s:NonNullable<Effects['basicSeries']>,strength:number,enemyEndurance:number)=>Math.max(1,Math.min(s.limit,Math.floor(s.shots+s.perTenThousand*(strength-enemyEndurance)/10000)));
// Reguły włączonej formy wspólne dla walk turowych i ręcznej Wieży [52a].
// Koszt utrzymania za turę; null, gdy KI nie starcza i forma gaśnie.
export function payUpkeep(f:{ki:number;maxKi?:number|undefined},fx:Effects|undefined):number|null{
 const cost=Math.round((f.maxKi??f.ki)*(fx?.kiUpkeep?.pct??0)/100);
 if(f.ki<cost)return null;
 f.ki-=cost;return cost;
}
export const formRamp=(fx:Effects|undefined,turns:number)=>(fx?.ramp?.pct??0)*turns;
export const endReleaseDamage=(stored:number,fx:Effects|undefined)=>stored*(fx?.endRelease?.pct??0)/100;
function endForm(f:Fighter){
 // HP skaluje się w tej samej proporcji co maks. HP, więc wyłączanie i włączanie formy nie leczy.
 if(f.formHp){const max=f.maxHp??f.hp;f.maxHp=max-f.formHp;f.hp*=f.maxHp/max;}
 f.formHp=undefined;f.formStats=undefined;
 if(f.buffEffects?.shield)f.shield=0;
}
// Kształt z src/client/technique-effects.mjs (sprawdzany przy zapisie treści). rounds ma tylko przemiana.
export interface Effects {
 charge?:{turns:number};series?:{shots:number};lifesteal?:{pct:number};drainKi?:{pct:number};
 regenHp?:{pct:number};regenKi?:{pct:number};shield?:{pct:number};guard?:{pct:number};dodge?:{chancePct:number};
 pierce?:{pct:number};execute?:{belowHpPct:number;bonusPct:number};gather?:{bonusPct:number;cooldownRounds:number};
 stun?:{chancePct:number;rounds?:number};bleed?:{damagePct:number;rounds?:number};
 counter?:{returnPct:number;rounds?:number};candy?:{weakenPct:number;chancePct?:number;rounds?:number};
 crit?:{chancePct:number;multiplier:number};unavoidable?:object;hpCost?:{pct:number};absorb?:{pct:number;rounds:number};seriesBonus?:{pct:number};boost?:{pct:number};
 statsAll?:{pct:number};statStrongest?:{pct:number};statTop3?:{pct:number};statsSelected?:Partial<Record<`${Stat}Pct`,number>>;maxHp?:{pct:number};
 damageBoost?:{attackPct:number;techniquePct:number};vulnerable?:{pct:number};kiUpkeep?:{pct:number};extraAttack?:{chancePct:number};revive?:{pct:number};lockForms?:object;
 basicSeries?:{chancePct:number;shots:number;perTenThousand:number;limit:number};
 blockNonDivine?:object;ramp?:{pct:number};endRelease?:{pct:number};
 // [43b] Nie jest efektem z kreatora: dokłada go serwer przemianom o boskim wyglądzie (transformations.mjs).
 divine?:object;
 // [b] Też od serwera: premia formy do obrażeń Boskiej techniki (transformations.mjs).
 divineTechPct?:{pct:number};
}
interface Timed {pct:number;turns:number}
// [41a] Wchłonięcie: tyle statystyk użytkownik ma więcej, a przeciwnik mniej, przez turns tur użytkownika.
// Statystyk nie zmieniamy w postaciach, więc po wygaśnięciu nie ma czego przywracać.
export interface Absorbed {turns:number;attack:number;armor:number;speed:number;intelligence:number;ki:number}
export const absorbStats=(fx:{pct:number;rounds:number},victim:Omit<Absorbed,'turns'>):Absorbed=>({turns:fx.rounds,attack:victim.attack*fx.pct/100,armor:victim.armor*fx.pct/100,speed:victim.speed*fx.pct/100,intelligence:victim.intelligence*fx.pct/100,ki:victim.ki*fx.pct/100});
export const tickAbsorbed=(a:Absorbed|undefined)=>a&&a.turns>0?{...a,turns:a.turns-1}:undefined;
// Koszt w % aktualnego HP nie zabija.
export const hpPrice=(hp:number,pct:number)=>Math.min(Math.max(0,hp-1),Math.floor(hp*pct/100));
// Pola efektów wspólne dla walk turowych i mapy (tam postać nie jest całym Fighter).
export type EffectState=Pick<Fighter,'hp'|'ki'|'maxHp'|'maxKi'|'formDamage'|'passive'|'buffEffects'|'buffTurns'|'regenHp'|'regenKi'|'reduce'|'evade'|'shield'|'shieldTurns'|'techShield'|'techShieldTurns'|'counter'|'absorbed'|'revived'|'kiTree'|'backlash'|'windUsed'|'endCharge'|'rage'|'perfect'|'lastThought'>;
export type EffectTarget=Pick<Fighter,'hp'|'ki'|'maxKi'|'stunTurns'|'stunResistancePct'|'bleedTurns'|'bleedDamage'|'weaken'>;
export type TechniqueMove={kind:'technique';id:string;cost:number;baseDamage:number;shots?:number;cooldownRounds?:number;kiAttackFactor?:number;effects?:Effects;durationRounds?:number;divine?:boolean};
export type Move={kind:'normal'}|{kind:'tree';id:keyof typeof kiSkillIds}|{kind:'guard'|'stun'|'bleed'|'kiStrike';rank:number}|TechniqueMove|{kind:'gather';id:string;bonusPct:number;cooldownRounds:number}|{kind:'transformation';id:string;costKi:number;costHpPct:number;damagePct:number;durationTurns:number;cooldownRounds:number;backlash:number;effects?:Effects};
export interface TurnEvent {tree?:string;kind:string;damage?:number;critical?:boolean;buffPct?:number;kiCost?:number;hpCost?:number;amount?:number;counter?:boolean}
// Efekty włączonej przemiany: w PvM stale, w PvP dopóki trwa jej premia.
const passiveOf=(f:EffectState,buffed=(f.buffTurns??0)>0)=>f.passive??(buffed?f.buffEffects:undefined);
// Tarcza i kumulacja przemiany muszą działać, zanim przeciwnik zaatakuje.
export function startEffects<F extends EffectState>(f:F,fx:Effects|undefined,turns?:number):F{
 if(fx?.shield){f.shield=(f.maxHp??f.hp)*fx.shield.pct/100;f.shieldTurns=turns;}
 if(fx?.counter){const every=fx.counter.rounds??1;f.counter={turns:every,every,pct:fx.counter.returnPct,stored:0};}
 return f;
}
// Obrażenia po redukcji i tarczy; zwraca, ile HP zeszło.
export function hurt(f:EffectState,amount:number,floor=0,reflected=false){
 const reduction=f.reduce&&f.reduce.turns>0?f.reduce.pct:0,form=passiveOf(f);
 let damage=Math.max(floor,amount*(1-reduction/100)*(1-(form?.guard?.pct??0)/100)*(1+(form?.vulnerable?.pct??0)/100));
 for(const pool of ['techShield','shield'] as const){
  const absorbed=Math.min(f[pool]??0,damage);
  if(absorbed>0){f[pool]=(f[pool]??0)-absorbed;damage-=absorbed;}
 }
 const raw=damage;
 damage=Math.min(f.hp,damage);
 // [T-012] Szał: HP nie spada poniżej progu (ani niżej, jeśli już jest pod nim).
 if(f.rage)damage=Math.min(damage,Math.max(0,f.hp-(f.maxHp??0)*f.rage.pct/100));
 // [T-014] Ostatnia Myśl: pierwszy śmiertelny cios nic nie zabiera, a jego część wraca do przeciwnika (`backlash`).
 const thought=f.kiTree?.intLast;
 if(thought&&!f.lastThought&&damage>0&&damage>=f.hp){f.lastThought=true;f.backlash=(f.backlash??0)+raw*thought.value/100;return 0;}
 f.hp-=damage;
 if(f.counter)f.counter={...f.counter,stored:f.counter.stored+damage};
 if(form?.endRelease)f.formDamage=(f.formDamage??0)+damage;
 // [42a] Raz na walkę, gdy forma jest aktywna w chwili śmierci.
 if(f.hp<=0&&form?.revive&&!f.revived){f.revived=true;f.hp=(f.maxHp??0)*form.revive.pct/100;}
 // [T-011] Odbicie (odbite obrażenia nie odbijają się drugi raz) i Drugi Oddech (raz na walkę). Oddaje je silnik (`backlash`).
 const reflect=f.kiTree?.endReflect,wind=f.kiTree?.endSecond;
 if(reflect&&!reflected&&damage>0)f.backlash=(f.backlash??0)+damage*reflect.value/100;
 if(wind&&!f.windUsed&&f.hp>0&&f.hp<(f.maxHp??0)*wind.extra/100){
  const gain=(f.maxHp??0)*wind.value/100;
  f.windUsed=true;f.hp=Math.min(f.maxHp??f.hp,f.hp+gain);f.backlash=(f.backlash??0)+gain;
 }
 return damage;
}
export const tick=(t:Timed|undefined)=>t&&t.turns>0?{...t,turns:t.turns-1}:undefined;
const share=(max:number|undefined,pct:number|undefined)=>(max??0)*(pct??0)/100;
export function heal(a:EffectState,key:'hp'|'ki',amount:number,events:TurnEvent[]){
 const gain=Math.max(0,Math.min(amount,((key==='hp'?a.maxHp:a.maxKi)??a[key])-a[key]));
 if(gain>0){a[key]+=gain;events.push({kind:key==='hp'?'heal':'kiRegen',amount:gain});}
}
// Początek własnej tury: regeneracja i upływ czasu efektów. Zwraca obrażenia oddane przez kumulację.
export function beginTurn(a:EffectState,events:TurnEvent[]){
 const mine=passiveOf(a);
 if(a.regenHp&&a.regenHp.turns>0)heal(a,'hp',share(a.maxHp,a.regenHp.pct),events);
 if(a.regenKi&&a.regenKi.turns>0)heal(a,'ki',share(a.maxKi,a.regenKi.pct),events);
 heal(a,'hp',share(a.maxHp,mine?.regenHp?.pct),events);heal(a,'ki',share(a.maxKi,mine?.regenKi?.pct),events);
 a.regenHp=tick(a.regenHp);a.regenKi=tick(a.regenKi);
 if(a.shieldTurns&&--a.shieldTurns===0)a.shield=0;
 if(a.techShieldTurns&&--a.techShieldTurns===0)a.techShield=0;
 a.reduce=tick(a.reduce);a.evade=tick(a.evade);
 if(a.counter?.every&&!mine?.counter)a.counter=undefined;
 let released=0;
 if(a.counter){
  const turns=a.counter.turns-1;
  if(turns>0)a.counter={...a.counter,turns};
  else{
   const {stored,pct,every}=a.counter;a.counter=every?{turns:every,every,pct,stored:0}:undefined;
   released=stored*pct/100;
  }
 }
 // Kumulacja z techniki chwilowo zastępuje kumulację przemiany.
 if(!a.counter&&mine?.counter)startEffects(a,{counter:mine.counter});
 return released;
}
// Efekty, które technika nakłada na swojego użytkownika; `duration` w jego turach.
export function selfEffects(a:EffectState,fx:Effects|undefined,duration:number,events:TurnEvent[]){
 if(fx?.regenHp)a.regenHp={pct:fx.regenHp.pct,turns:duration};
 if(fx?.regenKi)a.regenKi={pct:fx.regenKi.pct,turns:duration};
 if(fx?.shield){a.techShield=share(a.maxHp??a.hp,fx.shield.pct);a.techShieldTurns=duration;events.push({kind:'shield',amount:a.techShield});}
 if(fx?.guard){a.reduce={pct:fx.guard.pct,turns:duration};events.push({kind:'damageReduction'});}
 if(fx?.dodge){a.evade={pct:fx.dodge.chancePct,turns:duration};events.push({kind:'evasion'});}
 if(fx?.counter){a.counter={turns:duration,pct:fx.counter.returnPct,stored:0};events.push({kind:'accumulate'});}
}
// Efekty po udanym ataku: z techniki albo z włączonej przemiany.
export function hitEffects(a:EffectState,d:EffectTarget,e:Effects,rounds:number,damage:number,roll:(pct:number)=>boolean,events:TurnEvent[]){
 if(e.lifesteal)heal(a,'hp',damage*e.lifesteal.pct/100,events);
 if(e.drainKi){
  const drained=Math.min(d.ki,share(d.maxKi??d.ki,e.drainKi.pct));
  if(drained>0){d.ki-=drained;a.ki=Math.max(a.ki,Math.min(a.maxKi??a.ki,a.ki+drained));events.push({kind:'kiDrain',amount:drained});}
 }
 if(d.hp<=0)return;
 if(e.stun&&roll(stunChance(e.stun.chancePct,d.stunResistancePct))){d.stunTurns=Math.max(d.stunTurns,e.stun.rounds??rounds);events.push({kind:'stun'});}
 if(e.bleed&&damage>0){
  const perTurn=damage*e.bleed.damagePct/100;
  if(!(d.bleedTurns>0&&d.bleedDamage>perTurn)){d.bleedTurns=e.bleed.rounds??rounds;d.bleedDamage=perTurn;events.push({kind:'bleed'});}
 }
 if(e.candy&&(e.candy.chancePct===undefined||roll(e.candy.chancePct))){d.stunTurns=Math.max(d.stunTurns,1);d.weaken={pct:e.candy.weakenPct,turns:e.candy.rounds??rounds};events.push({kind:'candy'});}
}
export function resolveTurn(r:CombatRules,t:TechniqueRules,actor:Fighter,target:Fighter,move:Move,round:number,mode:'pvm'|'pvp',random:()=>number,active:ActiveSkillRules=legacyActiveSkillRules){
 const a={...actor,lastTechniqueRound:{...actor.lastTechniqueRound}},d={...target,lastTechniqueRound:{...target.lastTechniqueRound}};
 const events:TurnEvent[]=[];
 const roll=(pct:number)=>{const p=Math.min(100,Math.max(0,pct));if(p===0)return false;const n=random();if(!Number.isFinite(n)||n<0||n>=1)throw Error('Invalid random sample');return n*100<p;};
 // [43b] Boskie ataki (aktywna boska forma) przechodzą przez blokadę nieboskich ataków.
 const blocked=(divine:unknown)=>!!passiveOf(d)?.blockNonDivine&&!divine;
 // Koniec formy: jeden atak z obrażeń zebranych podczas niej.
 const releaseForm=()=>{
  // Przeciwnik, który właśnie wstał, nie dostaje oddanych obrażeń w tej turze: zostają na później.
  if(d.revived&&!target.revived)return;
  const stored=a.formDamage??0,release=endReleaseDamage(stored,a.buffEffects);a.formDamage=undefined;
  // Nienaganny Unik omija też obrażenia oddawane przez formę.
  if(release>0&&a.hp>0&&d.hp>0)events.push({kind:'technique',counter:true,damage:blocked(a.passive?.divine??a.buffEffects?.divine)||mode==='pvp'&&(d.protectedUntil??0)>=round||d.perfect?0:hurt(d,release)});
 };
 // [T-013] Węzły 5 i 13: po uniku kontra od szybkości i cios za część ataku. Ogłuszony nie kontruje, a kontra nie wywołuje kontry.
 let idle=false;
 const riposte=()=>{
  const flat=d.kiTree?.spdCounter,reply=d.kiTree?.spdReply;
  if(d.stunTurns>0)return;
  const stop=!!a.perfect||mode==='pvp'&&(a.protectedUntil??0)>=round||!!passiveOf(a)?.blockNonDivine&&!passiveOf(d)?.divine;
  const speed=d.speed*(1+(d.formStats?.speed??0)/100),attack=d.attack*(1+(d.formStats?.strength??0)/100)+speed*(d.kiTree?.spdBlade?.value??0)/100;
  const hit=(tree:string,damage:number)=>{if(damage>0&&a.hp>0&&d.hp>0)events.push({kind:'reflect',tree,damage:stop||roll(a.kiTree?.intRead?.value??0)?0:hurt(a,damage*(1-(d.held??0)/100))});};
  // Obie kontry to ataki: obrona działa, uniku i krytyka nie ma.
  const through=(raw:number)=>damageAfterArmor(r,raw,effectiveArmor(r,a.armor,0,false));
  if(flat)hit('counter',through(speed*flat.value/100));
  if(reply)hit('reply',through(attack*reply.value/100));
 };
 const dodge=()=>{events.push({kind:'dodge'});riposte();};
 const finish=()=>{
  if(!a.buffTurns)releaseForm();
  if(d.guardTurns>0)d.guardTurns--;
  if(!a.buffTurns)endForm(a);
  // [T-012] Dobicie: tarcze nie ratują, Szał i ochrona w PvP tak.
  const last=a.kiTree?.strFinish;
  if(last&&!idle&&!d.perfect&&a.hp>0&&d.hp>0&&d.hp<(d.maxHp??d.hp)*last.value/100&&!(mode==='pvp'&&(d.protectedUntil??0)>=round)){d.shield=d.techShield=0;events.push({kind:'technique',tree:'execute',damage:hurt(d,0,d.hp)});}
  // [T-011] Wysysanie Sił od zadanych w tej turze obrażeń, potem oddane obrażenia obu stron. Powalony nie odbija.
  const drain=a.kiTree?.endDrain;
  if(drain&&a.hp>0)heal(a,'hp',events.reduce((n,e)=>n+(e.kind==='hit'||e.kind==='technique'?e.damage??0:0),0)*drain.value/100,events);
  for(const [from,to] of [[d,a],[a,d]] as const){
   const back=from.backlash??0;from.backlash=0;
   if(back>0&&from.hp>0&&to.hp>0)events.push({kind:to===a?'reflect':'technique',tree:'reflect',damage:to.perfect?0:hurt(to,back,0,true)});
  }
  if(a.lastThought&&!actor.lastThought||d.lastThought&&!target.lastThought)events.push({kind:'lastThought',tree:'lastThought'});
  if(a.revived&&!actor.revived)events.push({kind:'revive'});
  if(d.revived&&!target.revived)events.push({kind:'reviveTarget'});
  return {actor:a,target:d,events};
 };
 if(a.hp<=0||d.hp<=0)return {actor:a,target:d,events};
 // [T-012] Szał chroni przez `extra` tur przeciwnika po włączeniu.
 if(a.rage)a.rage=a.rage.turns>1?{...a.rage,turns:a.rage.turns-1}:undefined;
 // [T-013] Perfekcyjny unik liczy tury tak samo jak Szał.
 if(a.perfect)a.perfect=a.perfect.turns>1?{turns:a.perfect.turns-1}:undefined;
 if(a.bleedTurns>0){a.bleedTurns--;const damage=mode==='pvp'&&(a.protectedUntil??0)>=round?0:hurt(a,a.bleedDamage*(1-(a.guardTurns>0?a.guardReduction:0)));events.push({kind:'bleedTick',damage});if(a.hp<=0)return finish();}
 // [T-009] Dezintegracja: losuje się co turę, a po trafieniu zabiera część maks. HP do końca walki, także przy ogłuszeniu.
 const melt=a.kiTree?.kiDisintegrate;
 if(melt&&!d.disintegrate&&roll(melt.extra))d.disintegrate=melt.value;
 if(d.disintegrate){
  const damage=mode==='pvp'&&(d.protectedUntil??0)>=round?0:hurt(d,(d.maxHp??d.hp)*d.disintegrate/100);
  events.push({kind:'technique',tree:'disintegrate',damage});if(d.hp<=0)return finish();
 }
 // [42a] Koszt utrzymania formy; ogłuszenie nie zużywa jej tur, więc i KI.
 if(a.stunTurns<=0&&(a.buffTurns??0)>0&&a.buffEffects?.kiUpkeep?.pct){
  const kiCost=payUpkeep(a,a.buffEffects);
  if(kiCost===null){a.buffTurns=0;endForm(a);events.push({kind:'formEnd'});}
  else events.push({kind:'formUpkeep',kiCost});
 }
 // [T-011] Fala Uderzeniowa: po trafieniu obrażenia w każdej turze tego, kto ją rzucił, do końca walki.
 if(d.quake){
  const damage=mode==='pvp'&&(d.protectedUntil??0)>=round?0:hurt(d,d.quake);
  events.push({kind:'technique',tree:'wave',damage});if(d.hp<=0)return finish();
 }
 // [T-011] Ostatni Szturm trwa określoną liczbę własnych tur po włączeniu.
 if(a.endCharge)a.endCharge=a.endCharge.turns>0?{...a.endCharge,turns:a.endCharge.turns-1}:undefined;
 const mine=passiveOf(a);
 a.absorbed=tickAbsorbed(a.absorbed);
 const released=beginTurn(a,events);
 if(released>0){events.push({kind:'technique',counter:true,damage:blocked(mine?.divine)||mode==='pvp'&&(d.protectedUntil??0)>=round||d.perfect?0:hurt(d,released)});if(d.hp<=0)return finish();}
 if(a.charge)a.charge={...a.charge,turns:a.charge.turns-1};
 if(a.stunTurns>0){a.stunTurns--;idle=true;events.push({kind:'stunned'});return finish();}
 const weakened=a.weaken&&a.weaken.turns>0?a.weaken.pct:0;a.weaken=tick(a.weaken);
 // Naładowana technika strzela zamiast ruchu z układu.
 const fired=a.charge&&a.charge.turns<=0?a.charge.move:undefined;
 // [T-014] Przechwycenie: technika albo umiejętność przejęta od wroga zastępuje ten ruch, bez KI i odnowienia.
 const loot=fired?undefined:a.stolen;
 if(loot){a.stolen=undefined;move=loot.move;events.push({kind:'stolen',tree:'stolen'});}
 const intercept=(what:Move,node?:KiNode)=>{
  if(loot||d.stolen||!roll(d.kiTree?.intSteal?.value??0))return false;
  d.stolen={move:what,...node&&{node}};events.push({kind:'intercept',tree:'intercept'});return true;
 };
 // Premia z przemiany trwa określoną liczbę własnych tur po włączeniu; sama tura włączenia jej nie zużywa.
 const buffActive=(a.buffTurns??0)>0;if(buffActive)a.buffTurns=(a.buffTurns??0)-1;
 if(!fired&&move.kind==='gather'){
  const key='gather:'+move.id,last=a.lastTechniqueRound[key];
  if(last===undefined||round-last>Math.max(1,move.cooldownRounds)){
   a.lastTechniqueRound[key]=round;a.gathered={...a.gathered,[move.id]:(ownValue(a.gathered,move.id)??0)+move.bonusPct};
   events.push({kind:'gather'});return finish();
  }
 }
 if(!fired&&move.kind==='transformation'){
  // Każde kolejne użycie w walce mnoży koszt KI, koszt % aktualnego HP i premię przez backlash (x2, x4, ...).
  const uses=a.transformUses??0,factor=Math.pow(move.backlash,uses),last=ownValue(a.lastTechniqueRound,move.id);
  const kiCost=Math.round(move.costKi*factor),hpPct=Math.min(95,move.costHpPct*factor);
  if(a.ki>=kiCost&&(last===undefined||round-last>move.cooldownRounds)&&(!a.formLock||a.formLock===move.id)){
   const hpCost=hpPrice(a.hp,hpPct);
   a.ki-=kiCost;a.hp-=hpCost;a.lastTechniqueRound[move.id]=round;releaseForm();a.transformUses=uses+1;a.buffTurns=a.formTurns=move.durationTurns;a.buffPct=move.damagePct*factor;
   endForm(a);
   a.formStats=statBonus(move.effects,{strength:a.strength??0,speed:a.speed,endurance:a.endurance??0,intelligence:a.intelligence,ki:a.kiStat});
   if(move.effects?.maxHp){const max=a.maxHp??a.hp,grow=move.effects.maxHp.pct/100;a.formHp=max*grow;a.maxHp=max+a.formHp;a.hp*=1+grow;}
   if(move.effects?.lockForms)a.formLock=move.id;
   a.buffEffects=move.effects;startEffects(a,move.effects,move.durationTurns);
   events.push({kind:'transformation',buffPct:a.buffPct,kiCost,hpCost});return finish();
  }
 }
 // [T-009] Umiejętność drzewka zabiera turę; bez odnowienia, KI albo węzła zostaje zwykły atak.
 if(!fired&&move.kind==='tree'){
  const node=loot?.node??a.kiTree?.[kiSkillIds[move.id]],key='tree:'+move.id,last=a.lastTechniqueRound[key];
  // [T-014] Obrócona Siła: jeden atak wroga za każde `extra`% przewagi.
  const attacks=move.id==='mirror'&&node?.extra?Math.min(a.kiTree?.mirrorMax??10,Math.floor((a.mindPct??0)/node.extra+1e-9)):0;
  const busy=move.id==='overload'&&a.kiOverload||move.id==='wave'&&d.quake||move.id==='charge'&&a.endCharge||move.id==='regen'&&a.hp>=(a.maxHp??a.hp)
   ||move.id==='crush'&&d.crushed||(move.id==='daze'||move.id==='confuse')&&d.stunTurns>0||move.id==='rage'&&a.rage||move.id==='perfect'&&a.perfect
   ||move.id==='mirror'&&(d.mirrored?.left||attacks<1&&!loot)||move.id==='paralyze'&&d.held;
  if(node&&!busy&&(loot||last===undefined||round-last>node.cooldown)){
   const cost=loot?0:kiSkillCost(kiSkillIds[move.id],node,a.ki,a.maxKi??a.ki);
   if(a.ki>=cost){
    a.ki-=cost;if(!loot)a.lastTechniqueRound[key]=round;
    if(intercept(move,node))return finish();
    // Perfekcyjny unik celu omija też obrażenia i kontrole z umiejętności.
    const untouched=blocked(mine?.divine)||mode==='pvp'&&(d.protectedUntil??0)>=round||!!d.perfect;
    // [T-014] Czytanie Ruchów: umiejętność wymierzona w cel też może chybić.
    const hostile=!['regen','charge','rage','perfect','overload'].includes(move.id);
    // Regeneracja, Szał, Ostatni Szturm, Błyskawiczny Cios i umiejętności Inteligencji nie mają rzutu na udanie.
    if(hostile&&roll(d.kiTree?.intRead?.value??0))events.push({kind:'treeMiss',tree:move.id});
    else if((move.id==='mirror'||move.id==='paralyze')&&untouched)events.push({kind:'treeMiss',tree:move.id});
    else if(move.id==='mirror'){d.mirrored={left:Math.max(1,attacks),pct:node.value};events.push({kind:'mirror',tree:'mirror'});}
    else if(move.id==='stance'){
     events.push({kind:'technique',tree:'stance',damage:untouched?0:hurt(d,a.intelligence*(1+(a.formStats?.intelligence??0)/100)*node.value/100)});
     // Powalony traci turę (odporność na ogłuszenie nie pomaga).
     if(!untouched){d.stunTurns=Math.max(d.stunTurns,Math.round(node.extra));events.push({kind:'stun',tree:'stance'});}
    }
    else if(move.id==='paralyze'){
     const held=Math.min(99,node.value),left=1-held/100;
     d.held=held;d.hp*=left;d.ki*=left;d.armor*=left;
     if(d.maxHp!==undefined)d.maxHp*=left;
     if(d.maxKi!==undefined)d.maxKi*=left;
     events.push({kind:'paralyze',tree:'paralyze'});
    }
    else if(move.id==='regen'){heal(a,'hp',(a.maxHp??a.hp)*node.value/100,events);const e=events.at(-1);if(e)e.tree='regen';}
    else if(move.id==='charge'){a.endCharge={turns:Math.round(node.extra),amount:a.armor*node.value/100};events.push({kind:'charge',tree:'charge'});}
    else if(move.id==='rage'){a.rage={turns:Math.round(node.extra),pct:node.value};events.push({kind:'rage',tree:'rage'});}
    else if(move.id==='strike')events.push({kind:'technique',tree:'strike',damage:untouched?0:hurt(d,node.value+a.speed*(1+(a.formStats?.speed??0)/100)*node.extra/100)});
    // [T-012] Boska forma blokuje też Zmiażdżenie, Przytłoczenie i Dezorientację.
    else if(!roll(node.value)||(move.id==='crush'||move.id==='daze'||move.id==='confuse')&&(blocked(mine?.divine)||d.perfect))events.push({kind:'treeMiss',tree:move.id});
    else if(move.id==='crush'){d.crushed=true;d.armor*=Math.max(0,1-node.extra/100);events.push({kind:'crush',tree:'crush'});}
    else if(move.id==='daze'||move.id==='confuse'){d.stunTurns=Math.max(d.stunTurns,Math.round(node.extra));events.push({kind:'stun',tree:move.id});}
    else if(move.id==='perfect'){a.perfect={turns:Math.round(node.extra)};events.push({kind:'evasion',tree:'perfect'});}
    else if(move.id==='wave'){
     d.quake=(a.endurance??0)*node.extra/100;
     events.push({kind:'technique',tree:'wave',damage:untouched?0:hurt(d,d.quake)});
    }
    else if(move.id==='zap'){
     const raw=a.kiStat*(1+(a.formStats?.ki??0)/100)*node.extra/100;
     events.push({kind:'technique',tree:'zap',damage:untouched?0:hurt(d,raw)});
    }else if(move.id==='drain'){
     const amount=d.ki*node.extra/100;d.ki-=amount;a.ki=Math.max(a.ki,Math.min(a.maxKi??a.ki,a.ki+amount));events.push({kind:'kiDrain',tree:'drain',amount});
    }else{a.kiOverload=node.extra;events.push({kind:'overload',tree:'overload'});}
    return finish();
   }
  }
 }
 if(!fired&&move.kind==='guard'&&move.rank>0){if(intercept(move))return finish();a.guardTurns=active.guardRounds;a.guardReduction=move.rank*active.guardPerRankPct/100;events.push({kind:'guard'});return finish();}
 let tech=fired;
 if(fired){a.charge=undefined;if(intercept(fired))return finish();}
 else if(move.kind==='technique'&&loot)tech=move;
 else if(move.kind==='technique'&&!(move.effects?.charge&&a.charge)&&techniqueReady({...t,cooldownRounds:move.cooldownRounds??t.cooldownRounds},round,ownValue(a.lastTechniqueRound,move.id),a.ki,move.cost)){
  a.ki-=move.cost;a.lastTechniqueRound[move.id]=round;
  if(move.effects?.hpCost){const hpCost=hpPrice(a.hp,move.effects.hpCost.pct);a.hp-=hpCost;events.push({kind:'hpCost',hpCost});}
  if(intercept(move))return finish();
  // Ładowanie nie zabiera tury: w tej rundzie postać jeszcze zwykle atakuje.
  if(move.effects?.charge){a.charge={turns:move.effects.charge.turns,move};events.push({kind:'charging'});}
  else tech=move;
 }
 if(!fired&&(move.kind==='stun'||move.kind==='bleed'||move.kind==='kiStrike')&&move.rank>0&&intercept(move))return finish();
 const fx=tech?.effects,duration=tech?.durationRounds??1;
 const gathered=tech?1+(ownValue(a.gathered,tech.id)??0)/100:1;
 if(tech&&ownValue(a.gathered,tech.id))a.gathered={...a.gathered,[tech.id]:0};
 selfEffects(a,fx,duration,events);
 // Obrażenia 0 i efekty: technika wspierająca, bez ciosu.
 const support=!!fx&&tech?.baseDamage===0;
 const theirs=passiveOf(d);
 // [43b] Premia rosnąca: +% za każdą turę formy, licząc bieżącą.
 const ramp=buffActive?formRamp(mine,(a.formTurns??0)-(a.buffTurns??0)):0;
 // [41a] Statystyki po Wchłonięciu: moje plus zabrane przeze mnie, minus zabrane mi.
 const boosted=(base:number,stat:Stat,own:Fighter)=>base*(1+(own.formStats?.[stat]??0)/100);
 const net=(base:number,key:'attack'|'armor'|'speed'|'intelligence'|'ki',own:Fighter,other:Fighter)=>Math.max(0,boosted(base,key==='attack'?'strength':key==='armor'?'endurance':key,own)+(own.absorbed?.[key]??0)-(other.absorbed?.[key]??0));
 let landed=false,dealt=0,shotLanded=false,shotDealt=0;
 const extras=Number(mode==='pvp'&&roll(a.doubleAttackPct??0))+Number(roll(mine?.extraAttack?.chancePct??0))+(a.twin??0);
 // [42a] Powrót do życia przerywa pozostałe ciosy, inaczej ta sama seria od razu zabija.
 let rose=false;
 const before=events.length;
 for(let strike=0;strike<=extras&&d.hp>0&&a.hp>0&&!rose;strike++){
 const basicExtra=strike>0;
 // [T-013] Węzeł 15: część szybkości dochodzi do ataku i obrażeń technik.
 const blade=net(a.speed,'speed',a,d)*(a.kiTree?.spdBlade?.value??0)/100;
 if(basicExtra)events.push({kind:'doubleAttack'});
 const shot=basicExtra?undefined:tech;
 let attack=(shot?techniqueAttack(attackRules(t,shot.id,shot.kiAttackFactor),shot.baseDamage+(shot.baseDamage>0?a.kiBase??0:0),mode==='pvp'?a.techniquePvp:a.techniquePvm,net(a.kiStat,'ki',a,d),a.techniqueValuePct,a.techniqueDamagePct)*gathered+(shot.baseDamage>0?(a.endCharge?.amount??0)+blade:0):net(a.attack,'attack',a,d)+(a.endCharge?.amount??0)+blade)*kiFury(a.kiTree,a.hp,a.maxHp)*(1+(buffActive?(a.buffPct??0):0)/100)*(1+ramp/100)*(1-weakened/100)*(1-(a.held??0)/100)*(1+((shot?mine?.damageBoost?.techniquePct:mine?.damageBoost?.attackPct)??0)/100);
 for(const e of [shot&&fx?.execute,mine?.execute])if(e&&d.hp<(d.maxHp??d.hp)*e.belowHpPct/100)attack*=1+e.bonusPct/100;
 if(shot)attack*=(1+(a.kiOverload??0)/100)*(1+(fx?.boost?.pct??0)/100)*(1+(shot.divine?mine?.divineTechPct?.pct??0:0)/100);
 const shotPierce=shot?fx?.pierce?.pct??0:0,formPierce=mine?.pierce?.pct??0;
 // [46b] Przebicie techniki i formy mnoży się jak inne źródła.
 const pierce=stackedBonus([{pct:shotPierce},{pct:formPierce}],'pct');
 const volley=shot?.id==='dzialo_ki';
 let factors=strikeFactors(shot?shot.shots:mine?.series?.shots,shot?fx?.seriesBonus?.pct:mine?.seriesBonus?.pct,volley);
 // [42a] Seria zwykłych ataków: każdy cios pełny (inaczej niż seria technik).
 const flurry=shot?undefined:mine?.basicSeries;
 if(flurry&&roll(flurry.chancePct))factors=Array<number>(basicSeriesHits(flurry,boosted(a.strength??0,'strength',a),boosted(d.endurance??0,'endurance',d))).fill(1);
 // [T-013] Węzeł 9: co `extra`. zwykły atak to seria `value` pełnych ciosów.
 const combo=a.kiTree?.spdFlurry;
 if(combo&&!shot&&!basicExtra&&(a.swings=(a.swings??0)+1)%Math.max(1,Math.round(combo.extra))===0)factors=Array<number>(Math.max(factors.length,Math.round(combo.value))).fill(1);
 const sure=!!shot&&!!fx?.unavoidable,crit=shot?fx?.crit:undefined;
 // Jeden rzut na atak, również przy siedmiu pociskach Działa KI.
 if(mode==='pvp'&&!sure){
  if(d.incomingCount!==undefined && ++d.incomingCount%5===0){dodge();continue;}
  if((d.protectedUntil??0)<round&&roll(d.angelDodgePct??0))d.protectedUntil=round+1;
  if((d.protectedUntil??0)>=round){events.push({kind:'angelDodge'});continue;}
 }
 if(blocked(mine?.divine||shot?.divine)){events.push({kind:'blocked'});continue;}
 // [T-013] Perfekcyjny unik omija każdy cios, także nieuchronny.
 const agile=Math.max(d.evade&&d.evade.turns>0?d.evade.pct:0,theirs?.dodge?.chancePct??0),read=d.kiTree?.intRead?.value??0;
 const evadePct=d.perfect?100:sure?0:read?100-(100-agile)*(1-read/100):agile;
 // Seria: każdy cios chybia osobno. Salwa Działa KI i pojedynczy cios: jeden rzut na atak.
 const perHit=!volley&&!support&&factors.length>1;
 if(!perHit&&roll(evadePct)){dodge();continue;}
 if(shot&&support){shotLanded=true;continue;}
 // Seria to jeden atak: ogłuszenie, krwawienie i zniszczenie losują się po niej raz.
 let attackDamage=0;
 const destroy=()=>{if(mode==='pvp'&&d.hp>0&&!d.frozen&&!d.destroyed&&roll(a.destructionPct??0)){d.destroyed=true;events.push({kind:'destruction'});}};
 for(const factor of factors){
 if(d.hp<=0||a.hp<=0||rose)break;
 if(perHit&&roll(evadePct)){dodge();continue;}
 const ignore=shot?a.kiTree?.kiIgnore?.value:undefined,base=shot?{...a.technique,...ignore&&{techniqueIgnorePct:ignore}}:a.normal,last=d.kiTree?.spdLastDodge;
 const result=resolveHit(r,{...base,attack:attack*factor,noDodge:sure,...last&&{secondDodgeFromPct:last.extra-last.value},
  ...(crit?{criticalChancePct:base.criticalChancePct+crit.chancePct,minCriticalMultiplier:crit.multiplier}:{}),
  bypassPct:mode==='pvp'?a.criticalAttackPct??0:0,
  firstDefensePct:mode==='pvp'&&!d.firstHitTaken?d.criticalDefensePct??0:0,armor:(d.endCharge?0:net(d.armor,'armor',d,a))*(1-pierce/100)*(volley?1:factor),attackerSpeed:net(a.speed,'speed',a,d),defenderSpeed:net(d.speed,'speed',d,a),technique:!!shot,intelligenceReduction:shot?Math.max(0,intelligenceReduction(t,net(d.intelligence,'intelligence',d,a),net(a.intelligence,'intelligence',a,d))-(mode==='pvp'?(a.kiPiercePct??0)/100:0)):0,guardReduction:d.guardTurns>0?d.guardReduction:0,forcedCriticalMultiplier:!shot&&!basicExtra&&move.kind==='kiStrike'&&move.rank>0?active.kiStrikeBasePct/100+(move.rank-1)*active.kiStrikePerRankPct/100:0},random);
 if(result.dodged){dodge();continue;}
 if(mode==='pvp'&&d.criticalDefensePct)d.firstHitTaken=true;
 const wound=kiWeak(a.kiTree,d,result.damage*(mode==='pvp'&&a.destroyed ? 0.9:1),random);
 const revived=d.revived,damage=hurt(d,result.damage*(mode==='pvp'&&a.destroyed ? 0.9:1)+wound.bonus);rose=!!d.revived&&!revived;events.push({kind:shot?'technique':'hit',damage,critical:result.critical,...wound.weak&&{tree:'weak'}});
 landed=true;dealt+=damage;attackDamage+=damage;
 // Pociski techniki losują zniszczenie osobno, jak przed [40b].
 if(shot){shotLanded=true;shotDealt+=damage;if(damage>0)destroy();}
 }
 // [T-012] Trzeci Cios: co `extra`. trafiony atak dokłada % zdrowia, które celowi zostało.
 const third=a.kiTree?.strThird;
 if(third&&attackDamage>0&&d.hp>0&&!rose&&(a.landed=(a.landed??0)+1)%Math.max(1,Math.round(third.extra))===0){
  const damage=hurt(d,0,d.hp*third.value/100);dealt+=damage;events.push({kind:'technique',tree:'third',damage});
 }
 if(!shot&&attackDamage>0&&d.hp>0){
 destroy();
 const stun=!basicExtra&&move.kind==='stun'&&move.rank>0?move.rank*active.stunPerRankPct+a.stunChancePct:mode==='pvp'?a.stunChancePct:0;
 if(stun>0&&roll(stunChance(stun,d.stunResistancePct))){d.stunTurns=Math.max(d.stunTurns,active.stunRounds);events.push({kind:'stun'});}
 const bleed=(!basicExtra&&move.kind==='bleed'?move.rank*active.bleedPerRankPct:0)+(mode==='pvp'?a.bleedChancePct??0:0);
 if(roll(mode==='pvp'?stunChance(bleed,d.bleedResistance??0):bleed)){d.bleedTurns=active.bleedRounds;d.bleedDamage=attackDamage*active.bleedDamagePct/100;events.push({kind:'bleed'});}
 }
 }
 // [T-014] Obrócona Siła: część tego, co zadał ten atak, rani też atakującego.
 const turned=a.mirrored;
 if(turned&&turned.left>0){
  const done=events.slice(before).reduce((n,e)=>n+(e.kind==='hit'||e.kind==='technique'?e.damage??0:0),0),back=done*turned.pct/100;
  a.mirrored={...turned,left:turned.left-1};
  if(back>0&&a.hp>0)events.push({kind:'reflect',tree:'mirror',damage:a.perfect?0:hurt(a,back,0,true)});
 }
 // Efekty po ciosach: z techniki (czas z jej poziomu) i z włączonej przemiany (czas z efektu).
 if(fx&&shotLanded)hitEffects(a,d,fx,duration,shotDealt,roll,events);
 // Nie nakłada się na siebie; liczy się od statystyk przeciwnika sprzed wchłonięć.
 if(fx?.absorb&&shotLanded&&d.hp>0&&!a.absorbed){a.absorbed=absorbStats(fx.absorb,{attack:d.attack,armor:d.armor,speed:d.speed,intelligence:d.intelligence,ki:d.kiStat});events.push({kind:'absorb'});}
 if(mine&&landed)hitEffects(a,d,mine,1,dealt,roll,events);
 return finish();
}
