import {resolveHit,stunChance,type HitInput} from './hit.js';
import {type CombatRules,damageAfterArmor,effectiveArmor} from './combat.js';
import {type KiTree,kiSkillIds,kiSkillCost,kiSkillOrder,kiFury,kiWeak} from './ki-tree.js';
import {attackRules,strikeFactors,techniqueAttack,intelligenceReduction,type TechniqueRules} from './techniques.js';
import {stackedBonus} from './equipment-bonuses.js';
import {startBleed,legacyWorldStatusRules,type WorldStatusRules,type BleedingEnemy} from './world-effects.js';
import {beginTurn,heal,selfEffects,hitEffects,hurt,tick,absorbStats,tickAbsorbed,hpPrice,basicSeriesHits,type Absorbed,type EffectState,type Effects,type TurnEvent} from './turn.js';
import {ownValue} from './own.js';
const round=(n:number)=>Math.round(n*100000)/100000;
const roll=(pct:number,random:()=>number)=>{if(!Number.isFinite(pct))throw Error('Invalid chance');if(pct<=0)return false;const n=random();if(!Number.isFinite(n)||n<0||n>=1)throw Error('Invalid random sample');return n*100<Math.min(100,pct);};
// Pola efektów technik [40c] są te same co w walkach turowych (EffectState). Tury liczy ten, kto ma efekt.
export interface WorldAttackHero extends Omit<EffectState,'hp'|'ki'> {hp?:number;ki:number;nextWaveAt:number;waveEnabled:boolean;techniqueId?:string;waveDefinition?:{shots?:number;cost:number;baseDamage:number;cooldownMs?:number;singleTarget?:boolean;kiAttackFactor?:number;effects?:Effects;durationRounds?:number;divine?:boolean}|null;attack:number;attackMax?:number;strength?:number;techniquePvm:number;techniqueKi:number;techniqueIntelligence?:number;techniqueValuePct:number;techniqueDamagePct:number;stunPct:number;bleedPct:number;bossDamagePct:number;turn?:number;charge?:{turns:number;id:string}|undefined;gathered?:Record<string,number>;gatheredAt?:Record<string,number>;passiveId?:string;passiveStarted?:string[];kiTree?:KiTree|undefined;kiAwake?:boolean;kiUsed?:Record<string,number>;kiOverload?:number;windUsed?:boolean;backlash?:number;endCharge?:{turns:number;amount:number}|undefined;frenzy?:boolean;surge?:boolean;twin?:boolean;landed?:number;rage?:{turns:number;pct:number}|undefined;speed?:number;burst?:boolean;swings?:number;perfect?:{turns:number}|undefined;insight?:boolean;mirrored?:{left:number;pct:number}|undefined;stolen?:number|undefined}
// Efekty nałożone przez technikę; ogłuszenie i krwawienie z ekwipunku zostają w polach czasowych przeciwnika.
export interface EnemyEffects {stunTurns:number;bleedTurns:number;bleedDamage:number;weaken?:{pct:number;turns:number}|undefined;absorbed?:Absorbed|undefined;disintegrate?:number;quake?:number;crush?:number;wounds?:number[];held?:number}
export interface WorldAttackEnemy extends BleedingEnemy {intelligence:number;stunResistancePct:number;stunnedUntil:number;max:number;minHitPct?:number;halfStrikeTriggered?:boolean;halfStrikePending?:boolean;fx?:EnemyEffects|undefined;stats?:{ki?:number}}
export function heroWorldAttack(r:CombatRules,t:TechniqueRules,h:WorldAttackHero,targets:WorldAttackEnemy[],at:number,hitInput:(e:WorldAttackEnemy,technique:boolean)=>HitInput&{endurance?:number;enemyIntelligenceFactor?:number;techniqueBaseBonus?:number;heroIntelligenceBonus?:number;heroKiBonus?:number;foeKiFactor?:number;heroArmor?:number;heroEndurance?:number;mindPct?:number},random:()=>number,opts:{boss:boolean;storySoldier:boolean;guardian:boolean;noControl?:boolean;sharedHp?:boolean;splitBasic?:boolean|undefined;noSkills?:boolean;statusRules?:WorldStatusRules;enemyAttack?:(e:WorldAttackEnemy)=>number}){
 const status=opts.statusRules??legacyWorldStatusRules;
 const definition=h.waveDefinition,id=h.techniqueId??'fala_uderzeniowa';
 const me=h as WorldAttackHero&EffectState,events:TurnEvent[]=[];
 const half=(e:WorldAttackEnemy)=>{if(opts.guardian&&e.hp>0&&e.hp<=e.max/2&&!e.halfStrikeTriggered){e.halfStrikeTriggered=true;e.halfStrikePending=true;}};
 const turn=h.turn=(h.turn??0)+1;
 if(h.rage)h.rage=h.rage.turns>1?{...h.rage,turns:h.rage.turns-1}:undefined;
 if(h.perfect)h.perfect=h.perfect.turns>1?{turns:h.perfect.turns-1}:undefined;
 const released=beginTurn(me,events);
 // [41a] Wchłonięcie liczy tury postaci; po wygaśnięciu przeciwnik odzyskuje statystyki.
 if(h.absorbed){h.absorbed=tickAbsorbed(h.absorbed);if(!h.absorbed)for(const e of targets)delete e.fx?.absorbed;}
 let counter:{target:WorldAttackEnemy;damage:number}|null=null;
 if(released>0){
  const e=targets.find(x=>x.hp>0);
  if(e){const damage=Math.min(e.hp,released);e.hp=round(e.hp-damage);half(e);counter={target:e,damage};}
 }
 type Result=ReturnType<typeof resolveHit>&{actual:number;defeated:boolean;target:WorldAttackEnemy;wave:boolean};
 const flat=(e:WorldAttackEnemy,damage:number):Result=>{const actual=Math.min(e.hp,damage);e.hp=round(e.hp-actual);half(e);return {damage,critical:false,dodged:false,actual,defeated:e.hp<=0,target:e,wave:true};};
 // [T-009] Dezintegracja: jeden rzut na turę na pierwszego żywego; po trafieniu co turę % maks. HP. World Bossy (noControl) są odporne, chyba że kreator to wyłączy.
 const immune=!!opts.noControl&&(h.kiTree?.worldBossImmune??true),melted:Result[]=[],melt=immune?undefined:h.kiTree?.kiDisintegrate;
 if(melt){
  const e=targets.find(x=>x.hp>0);
  if(e&&!e.fx?.disintegrate&&roll(melt.extra,random))e.fx={...(e.fx??{stunTurns:0,bleedTurns:0,bleedDamage:0}),disintegrate:melt.value};
 }
 for(const e of targets)if(e.hp>0&&e.fx?.disintegrate&&!immune)melted.push(flat(e,e.max*e.fx.disintegrate/100));
 // [T-011] Fala Uderzeniowa bije co turę. Odbicie i Drugi Oddech: oddane obrażenia trafiają pierwszego żywego w turze postaci.
 for(const e of targets)if(e.hp>0&&e.fx?.quake)melted.push(flat(e,e.fx.quake));
 if(h.backlash){const e=targets.find(x=>x.hp>0);if(e)melted.push(flat(e,h.backlash));h.backlash=0;}
 if(h.endCharge)h.endCharge=h.endCharge.turns>0?{...h.endCharge,turns:h.endCharge.turns-1}:undefined;
 // [T-012] Dobicie po wszystkim, co postać zadała w tej turze; potem Wysysanie Sił.
 // [T-011] Wysysanie Sił: leczenie od wszystkiego, co postać zadała w tej turze.
 const drained_=(results:Result[])=>{const last=h.kiTree?.strFinish;if(last)for(const e of targets)if(e.hp>0&&e.hp<e.max*last.value/100)results.push(flat(e,e.hp));const n=h.kiTree?.endDrain;if(n&&h.hp!==undefined&&h.hp>0){heal(me,'hp',(results.reduce((sum,x)=>sum+x.actual,0)+(counter?.damage??0))*n.value/100,events);h.hp=round(h.hp);}return results;};
 // [T-014] Przechwycenie: przejęta technika bossa zastępuje ten atak (bez KI i odnowienia).
 if(h.stolen){const e=targets.find(x=>x.hp>0);if(e){
  const input=hitInput(e,true),hit=resolveHit(r,{...input,attack:h.stolen,armor:input.armor*(1-(e.fx?.held??0)/100)},random),actual=Math.min(e.hp,hit.damage);
  e.hp=round(e.hp-actual);half(e);h.stolen=undefined;
  return {wave:false,techniqueId:null,results:drained_([...melted,{...hit,actual,defeated:e.hp<=0,target:e,wave:true}]),action:null,counter};
 }}
 const usable=h.waveEnabled?definition:null;
 // Ładowanie należy do jednej techniki (KI i cooldown zapłacone): po jej zmianie przepada.
 if(h.charge)h.charge=h.charge.id===id&&usable?.effects?.charge?{turns:h.charge.turns-1,id}:undefined;
 // Naładowana technika strzela zamiast zwykłego ciosu.
 let wave=!!h.charge&&h.charge.turns<=0&&!!usable,action:'charge'|null=null;
 // [T-009] Umiejętności drzewka odpalają się same, gdy są odnowione i starcza KI; zabierają turę.
 if(!wave&&!opts.noSkills&&!h.kiTree?.manual)for(const skill of h.kiTree?.skillOrder??kiSkillOrder){
  const node=h.kiTree?.[kiSkillIds[skill]],last=h.kiUsed?.[skill],e=targets.find(x=>x.hp>0);
  const heals=(me.maxHp??0)*(node?.value??0)/100;
  // [T-014] Obrócona Siła: jeden atak wroga za każde `extra`% przewagi inteligencji.
  const attacks=skill==='mirror'&&node?.extra&&e?Math.min(h.kiTree?.mirrorMax??10,Math.floor((hitInput(e,true).mindPct??0)/node.extra+1e-9)):0;
  const busy=skill==='overload'&&h.kiOverload||skill==='wave'&&e?.fx?.quake||skill==='charge'&&h.endCharge||skill==='regen'&&!(h.hp!==undefined&&(me.maxHp??0)-h.hp>=heals)
   ||skill==='crush'&&e?.fx?.crush||skill==='mirror'&&(h.mirrored?.left||attacks<1)||skill==='paralyze'&&e?.fx?.held||(skill==='daze'||skill==='confuse')&&(immune||e?.fx?.stunTurns)||skill==='perfect'&&h.perfect
   ||skill==='rage'&&(h.rage||!(h.hp!==undefined&&h.hp<(me.maxHp??0)*(h.kiTree?.rageAutoPct??100)/100));
  if(!node||!e||busy||(last!==undefined&&turn-last<=node.cooldown))continue;
  const cost=kiSkillCost(kiSkillIds[skill],node,h.ki,me.maxKi??h.ki);
  if(h.ki<cost||cost<=0)continue;
  h.ki=round(h.ki-cost);h.kiUsed={...h.kiUsed,[skill]:turn};
  const hit=['regen','charge','rage','strike','mirror','stance','paralyze'].includes(skill)||roll(node.value,random),results=[...melted];
  const fx=()=>e.fx??={stunTurns:0,bleedTurns:0,bleedDamage:0};
  if(skill==='rage')h.rage={turns:Math.round(node.extra),pct:node.value};
  if(hit&&skill==='crush')fx().crush=node.extra;
  if(hit&&(skill==='daze'||skill==='confuse'))fx().stunTurns=Math.max(fx().stunTurns,Math.round(node.extra));
  if(hit&&skill==='perfect')h.perfect={turns:Math.round(node.extra)};
  if(skill==='strike')results.push(flat(e,node.value+(h.speed??0)*node.extra/100));
  if(skill==='mirror')h.mirrored={left:attacks,pct:node.value};
  if(skill==='stance'){
   results.push(flat(e,((h.techniqueIntelligence??0)+(h.absorbed?.intelligence??0)+(hitInput(e,true).heroIntelligenceBonus??0))*node.value/100));
   if(!immune)fx().stunTurns=Math.max(fx().stunTurns,Math.round(node.extra));
  }
  // [T-014] Paraliż: atak i obrona słabną do końca walki; HP spada tylko przeciwnikowi, którego nikt inny nie bije.
  if(skill==='paralyze'){fx().held=Math.min(99,node.value);if(!opts.sharedHp)results.push(flat(e,e.hp*fx().held!/100));}
  if(skill==='regen'){heal(me as EffectState,'hp',heals,events);h.hp=round(h.hp!);}
  if(skill==='charge')h.endCharge={turns:Math.round(node.extra),amount:(hitInput(e,true).heroArmor??0)*node.value/100};
  if(skill==='wave'){
   if(hit){const damage=(hitInput(e,true).heroEndurance??0)*node.extra/100;e.fx={...(e.fx??{stunTurns:0,bleedTurns:0,bleedDamage:0}),quake:damage};results.push(flat(e,damage));}
   else results.push({damage:0,critical:false,dodged:true,actual:0,defeated:false,target:e,wave:true});
  }
  if(hit&&skill==='overload')h.kiOverload=node.extra;
  // Mobki nie mają paska KI: jak przy technikach wyssanie liczy się od maks. KI postaci.
  if(hit&&skill==='drain')h.ki=round(Math.min(me.maxKi??h.ki,h.ki+((h.kiTree?.drainBase==='kiStat'?h.techniqueKi:me.maxKi)??0)*node.extra/100));
  if(skill==='zap')results.push(hit&&e.hp>0?flat(e,(h.techniqueKi+(h.absorbed?.ki??0)+(hitInput(e,true).heroKiBonus??0))*node.extra/100):{damage:0,critical:false,dodged:true,actual:0,defeated:false,target:e,wave:true});
  return {wave:false,techniqueId:null,results:drained_(results),action:null,counter};
 }
 if(h.charge&&h.charge.turns<=0)h.charge=undefined;
 else if(usable){
  const gather=usable.effects?.gather,last=ownValue(h.gatheredAt,id);
  // Zbieranie zabiera turę ataku, gdy tylko się odnowi.
  if(gather&&!h.charge&&(last===undefined||turn-last>Math.max(1,gather.cooldownRounds))){
   h.gatheredAt={...h.gatheredAt,[id]:turn};h.gathered={...h.gathered,[id]:(ownValue(h.gathered,id)??0)+gather.bonusPct};
   return {wave:false,techniqueId:null,results:drained_(melted),action:'gather' as const,counter};
  }
  if(at>=h.nextWaveAt&&h.ki>=usable.cost&&!(usable.effects?.charge&&h.charge)){
   h.ki=round(h.ki-usable.cost);h.nextWaveAt=at+(usable.cooldownMs??20000);
   if(usable.effects?.hpCost&&h.hp!==undefined)h.hp-=hpPrice(h.hp,usable.effects.hpCost.pct);
   // Ładowanie nie zabiera tury: w tej jeszcze zwykły atak.
   if(usable.effects?.charge){h.charge={turns:usable.effects.charge.turns,id};action='charge';}
   else wave=true;
  }
 }
 const fx=wave?definition?.effects:undefined,mine=h.passive,duration=definition?.durationRounds??1;
 selfEffects(me,fx,duration,events);
 // Obrażenia 0 i efekty: technika wspierająca, bez ciosu.
 const support=!!fx&&definition?.baseDamage===0;
 let shotPower=(_bonus:number,_ki=0)=>h.attack;
 if(wave&&definition){
  const scale=(1+(ownValue(h.gathered,id)??0)/100)*(1+(definition.divine?mine?.divineTechPct?.pct??0:0)/100)*(1+(h.kiOverload??0)/100),ki=h.techniqueKi+(h.absorbed?.ki??0);
  shotPower=(bonus,kiBonus=0)=>techniqueAttack(attackRules(t,h.techniqueId,definition.kiAttackFactor),definition.baseDamage+(definition.baseDamage>0?bonus:0),h.techniquePvm,ki+kiBonus,h.techniqueValuePct,h.techniqueDamagePct)*scale;
  if(ownValue(h.gathered,id))h.gathered={...h.gathered,[id]:0};
 }
 // World Bossa nie da się ogłuszyć, zamienić w cukierka ani zabrać mu statystyk.
 const allowed=(e:Effects|undefined)=>{if(!e||!opts.noControl)return e;const rest={...e};delete rest.stun;delete rest.candy;delete rest.absorb;return rest;};
 const own=allowed(fx),passive=allowed(mine);
 const results:Result[]=[...melted];
 const single=wave&&(definition?.singleTarget??h.techniqueId==='dzialo_ki');
 const volley=wave&&h.techniqueId==='dzialo_ki';
 // [42a] Cios tej tury i ewentualny dodatkowy zwykły atak; każdy zwykły może stać się serią pełnych ciosów.
 const extra=roll(mine?.extraAttack?.chancePct??0,random);
 // [T-013] Węzeł 9: co `extra`. tura ze zwykłym atakiem to seria pełnych ciosów. Węzeł 15: część szybkości w ataku i technikach.
 const combo=h.kiTree?.spdFlurry,combed=!!combo&&!wave&&!support&&(h.swings=(h.swings??0)+1)%Math.max(1,Math.round(combo.extra))===0;
 const blade=(h.speed??0)*(h.kiTree?.spdBlade?.value??0)/100;
 const strikes=[wave,...extra?[false]:[],...Array<boolean>(h.twin?Math.round(h.kiTree?.strTwin?.extra??0):0).fill(false)].map(shot=>({shot,flurry:!shot&&!!mine?.basicSeries&&roll(mine.basicSeries.chancePct,random),
  factors:strikeFactors(shot?definition?.shots:mine?.series?.shots,shot?fx?.seriesBonus?.pct:mine?.seriesBonus?.pct,shot&&volley)}));
 let drained=false;
 // Ogłuszenie i krwawienie z ekwipunku: raz na pocisk techniki, raz na serię zwykłych ciosów.
 const gearProcs=(e:WorldAttackEnemy)=>{
  if(opts.storySoldier||e.hp<=0)return;
  if(roll(stunChance(h.stunPct,e.stunResistancePct),random))e.stunnedUntil=at+status.stunDurationMs;
  if(e.nextBleedAt===null&&roll(h.bleedPct,random))startBleed(e,at,status);
 };
 // [55] Zwykły atak dzieli się przez liczbę żywych na początku tury; technika bije każdego w pełni.
 const crowd=opts.splitBasic?targets.filter(e=>e.hp>0).length:1;
 for(const e of targets){
  if(e.hp<=0)continue;
  // Jak w turn.ts: efekty techniki tylko po trafieniu techniką, przemiany po dowolnym ciosie.
  let landed=false,dealt=0,shotLanded=false,shotDealt=0;
  if(support)results.push({damage:0,critical:false,dodged:false,actual:0,defeated:false,target:e,wave});
  for(const current of strikes){
   const {shot,flurry,factors}=current;
   if(shot&&support)continue;
   const own=shot?fx:undefined;
   let bonus=1+((shot?mine?.damageBoost?.techniquePct:mine?.damageBoost?.attackPct)??0)/100;
   bonus*=kiFury(h.kiTree,h.hp,h.maxHp);
   bonus*=1+(own?.boost?.pct??0)/100;
   for(const x of [own?.execute,mine?.execute])if(x&&e.hp<e.max*x.belowHpPct/100)bonus*=1+x.bonusPct/100;
   const pierce=stackedBonus([own?.pierce??{},mine?.pierce??{}],'pct');
   const crit=own?.crit,pellets=shot&&volley;
   let full=flurry?Array<number>(basicSeriesHits(mine!.basicSeries!,h.strength??0,hitInput(e,false).endurance??0)).fill(1):factors;
   if(combed&&strikes[0]===current)full=Array<number>(Math.max(full.length,Math.round(combo!.value))).fill(1);
   let struck=false;
   for(const factor of full){
    if(e.hp<=0)break;
    const input=hitInput(e,shot),gain=h.absorbed,loss=e.fx?.absorbed;
    const base=(shot?shotPower(input.techniqueBaseBonus??0,input.heroKiBonus??0):(h.attackMax===undefined?h.attack:input.attack)+(gain?.attack??0))+(!shot||definition!.baseDamage>0?(h.endCharge?.amount??0)+blade:0);
    const hit=resolveHit(r,{...input,attack:base*factor*bonus,armor:Math.max(0,input.armor-(loss?.armor??0))*(1-(e.fx?.crush??0)/100)*(1-(e.fx?.held??0)/100)*(1-pierce/100)*(pellets?1:factor),attackerSpeed:input.attackerSpeed+(gain?.speed??0),defenderSpeed:Math.max(0,input.defenderSpeed-(loss?.speed??0)),technique:shot,noDodge:!!own?.unavoidable,
     ...(crit?{criticalChancePct:input.criticalChancePct+crit.chancePct,minCriticalMultiplier:crit.multiplier}:{}),
     intelligenceReduction:shot?intelligenceReduction(t,Math.max(0,e.intelligence*(input.enemyIntelligenceFactor??1)-(loss?.intelligence??0)),(h.techniqueIntelligence??0)+(gain?.intelligence??0)+(input.heroIntelligenceBonus??0)):0},random);
    const whole=hit.damage*(opts.boss?1+Math.max(0,h.bossDamagePct)/100:1);
    let part=!shot&&crowd>1?Math.min(whole,Math.max(1,whole/crowd)):whole;
    if(!hit.dodged&&h.kiTree?.strWeak)part+=kiWeak(h.kiTree,e.fx??={stunTurns:0,bleedTurns:0,bleedDamage:0},part,random).bonus;
    const actual=Math.min(e.hp,part);
    e.hp=round(Math.max(0,e.hp-actual));
    half(e);
    if(!hit.dodged){landed=true;struck=true;dealt+=actual;if(shot){shotLanded=true;shotDealt+=actual;gearProcs(e);}}
    results.push({...hit,actual,defeated:e.hp<=0,target:e,wave:shot});
   }
   if(!shot&&struck)gearProcs(e);
   // [T-012] Trzeci Cios: co `extra`. trafiony atak (na cel) dokłada % zdrowia, które mu zostało.
   const third=h.kiTree?.strThird;
   if(third&&struck&&e.hp>0&&(h.landed=(h.landed??0)+1)%Math.max(1,Math.round(third.extra))===0){const blow=flat(e,e.hp*third.value/100);dealt+=blow.actual;results.push(blow);}
  }
  // Jak w turn.ts: efekty techniki wspierającej bez ciosu, efekty przemiany tylko po trafieniu.
  const applies=[[support||shotLanded?own:undefined,duration,shotDealt],[landed?passive:undefined,1,dealt]] as const;
  if(applies.some(([effects])=>effects)){
   // Mobki nie mają paska KI: wyssanie liczy się od maks. KI postaci, raz na atak.
   const view={hp:e.hp,ki:me.maxKi??0,maxKi:me.maxKi??0,stunResistancePct:e.stunResistancePct,stunTurns:e.fx?.stunTurns??0,bleedTurns:e.fx?.bleedTurns??0,bleedDamage:e.fx?.bleedDamage??0,weaken:e.fx?.weaken};
   for(const [effects,rounds,total] of applies){
    if(!effects)continue;
    const applied={...effects};if(drained)delete applied.drainKi;
    hitEffects(me,view,applied,rounds,total,p=>roll(p,random),events);
    if(applied.drainKi)drained=true;
   }
   if(view.stunTurns||view.bleedTurns||view.weaken)e.fx={...e.fx,stunTurns:view.stunTurns,bleedTurns:view.bleedTurns,bleedDamage:view.bleedDamage,weaken:view.weaken};
  }
  // Tylko jeden przeciwnik naraz. KI mają przeciwnicy Wieży Mocy; mobki nie mają, więc nie ma z czego zabrać.
  if(own?.absorb&&(support||shotLanded)&&e.hp>0&&!h.absorbed){
   const stats=hitInput(e,true);
   h.absorbed=absorbStats(own.absorb,{attack:opts.enemyAttack?.(e)??0,armor:stats.armor,speed:stats.defenderSpeed,intelligence:e.intelligence,ki:(e.stats?.ki??0)*(stats.foeKiFactor??1)});
   e.fx={...(e.fx??{stunTurns:0,bleedTurns:0,bleedDamage:0}),absorbed:h.absorbed};
  }
  if(single)break;
 }
 if(h.hp!==undefined)h.hp=round(h.hp);
 h.ki=round(h.ki);
 return {wave,techniqueId:wave?id:null,results:drained_(results),action,counter};
}
// Tura przeciwnika: krwawienie, ogłuszenie i słabszy cios z cukierka.
export function enemyWorldTurn(e:{hp:number;fx?:EnemyEffects|undefined}){
 const f=e.fx;let bleed=0,stunned=false,weaken=0;
 if(f&&f.bleedTurns>0){f.bleedTurns--;bleed=Math.min(e.hp,f.bleedDamage);e.hp=round(e.hp-bleed);}
 if(f&&e.hp>0){
  if(f.stunTurns>0){f.stunTurns--;stunned=true;}
  else{weaken=weakenPct(f);f.weaken=tick(f.weaken);}
 }
 return {bleed,stunned,weaken};
}
// Cios wroga słabnie od cukierka i od Paraliżu (ten do końca walki).
export const weakenPct=(f:EnemyEffects|undefined)=>{const candy=f?.weaken&&f.weaken.turns>0?f.weaken.pct:0;return f?.held?100-(100-candy)*(1-f.held/100):candy;};
export function enemyWorldAttack(r:CombatRules,h:Partial<EffectState>&{hp:number},input:HitInput&{tough?:number;extraHp?:number;foeArmor?:number},random:()=>number,opts:{boss:boolean;monsterReductionPct:number;bossReductionPct:number;special:boolean;specialMultiplier?:number;technique?:boolean;lost?:Absorbed|undefined;minHitPct?:number|undefined}){
 // [T-013] Po uniku kontra i cios za część ataku trafiają wroga w turze postaci (jak odbicie). Perfekcyjny unik omija wszystko.
 const dodged=()=>{
  const me=h as Partial<WorldAttackHero>,tree=h.kiTree,speed=me.speed??0;
  const attack=(me.attack??0)+speed*(tree?.spdBlade?.value??0)/100;
  const through=(raw:number)=>damageAfterArmor(r,raw,effectiveArmor(r,input.foeArmor??0,0,false));
  const back=through(speed*(tree?.spdCounter?.value??0)/100)+through(attack*(tree?.spdReply?.value??0)/100);
  if(back>0)h.backlash=(h.backlash??0)+back;
  return {damage:0,critical:false,dodged:true,defeated:false};
 };
 // [T-014] Obrócona Siła liczy każdy atak wroga, także chybiony; Czytanie Ruchów dodaje się do uniku.
 const hero=h as Partial<WorldAttackHero>,turned=hero.mirrored?.left?hero.mirrored:null,before=h.hp;
 if(turned)hero.mirrored={...turned,left:turned.left-1};
 const agile=Math.max(h.evade&&h.evade.turns>0?h.evade.pct:0,h.passive?.dodge?.chancePct??0),read=h.kiTree?.intRead?.value??0;
 if(h.perfect||roll(read?100-(100-agile)*(1-read/100):agile,random))return dodged();
 // [41a] Wchłonięcie. Przy rzucie bossa zabraną siłę, KI i inteligencję liczy już towerCast.
 const gain=h.absorbed,loss=opts.lost;
 const changed={...input,attack:opts.technique?input.attack:Math.max(0,input.attack-(loss?.attack??0)),armor:h.endCharge?0:input.armor+(gain?.armor??0),attackerSpeed:Math.max(0,input.attackerSpeed-(loss?.speed??0)),defenderSpeed:input.defenderSpeed+(gain?.speed??0)};
 const last=h.kiTree?.spdLastDodge,second=last?{secondDodgeFromPct:last.extra-last.value}:null;
 const hit=resolveHit(r,opts.technique?{...changed,...second}:{...changed,...second,technique:false,intelligenceReduction:0},random);
 if(hit.dodged)return dodged();
 const reduction=Math.max(0,opts.monsterReductionPct);
 const multiplier=opts.boss?Math.max(.5,(1-Math.min(100,reduction)/100)*(1-Math.min(50,opts.bossReductionPct)/100)):Math.max(0,1-reduction/100);
 // [T-011] Węzeł 9: „+% życia” na mapie to tyle samo mniej obrażeń (pula HP postaci nie zależy od przeciwnika).
 const damage=hit.damage*multiplier*(opts.special?(opts.specialMultiplier??3):1)/(1+(input.tough??0)/100)
  // [T-012] Węzeł 5: dodatkowe HP na mapie to tyle samo mniej obrażeń.
  /(1+(h.maxHp?(input.extraHp??0)/h.maxHp:0));
 // Redukcja i tarcza z technik, potem HP.
 // [55] Trafienie zabiera co najmniej procent maks. HP; tarcze nadal pochłaniają.
 hurt(h as EffectState,damage,hit.dodged?0:(h.maxHp??0)*(opts.minHitPct??0)/100);h.hp=round(Math.max(0,h.hp));
 if(turned)h.backlash=(h.backlash??0)+(before-h.hp)*turned.pct/100;
 return {...hit,damage,defeated:h.hp<=0};
}
