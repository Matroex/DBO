import {advanceWorldClock,enemyInterval,heroInterval,WORLD_CLOCK,legacyWorldClockRules,type WorldClock} from './world-clock.js';
import {applyRegeneration,autoBeans,tickBleed,type BeanState,type BeanOptions,type BeanRules,type WorldStatusRules} from './world-effects.js';
import {heroWorldAttack,enemyWorldAttack,enemyWorldTurn,weakenPct,type WorldAttackHero,type WorldAttackEnemy} from './world-attacks.js';
import {type CombatRules} from './combat.js';
import {type TechniqueRules} from './techniques.js';
import {type HitInput} from './hit.js';
export interface EnemyCast {id:string;level:number;powerPct:number}
// Pola leczenia i techniki mają tylko bossowie Wieży Mocy.
export interface Enemy extends WorldAttackEnemy {id:string;speed:number;intervalMs?:number;nextAttack:number;rewarded:boolean;healAmount?:number;healEveryMs?:number;nextHealAt?:number;casts?:EnemyCast[];castIndex?:number;castEveryMs?:number;nextCastAt?:number}
export interface Hero extends BeanState,Omit<WorldAttackHero,'hp'|'ki'|'maxHp'|'maxKi'> {speed:number;attackSpeedPct:number}
export interface BossSpecial {healAmount:number;healIntervalMs:number;firstHalfHpAttackMultiplier:number}
export interface WorldBattleEvent {at:number;side:'hero'|'enemy';kind:'attack'|'technique'|'bleed'|'dodge'|'gather'|'charge'|'intercept';damage:number;critical?:boolean;enemy?:string}
export interface Battle extends WorldClock {splitBasic?:boolean;towerHits?:{hero:number;enemy:number};log?:WorldBattleEvent[];totalDamage?:number;damageTaken?:number;hero:Hero;enemies:Enemy[];mode:'mob'|'boss'|'dungeon'|'tower';guardian:boolean;worldBoss?:unknown;dungeonStage?:number;bossSpecial?:BossSpecial;generation:number;kills:number;outcome?:'win'|'loss'|'expired'|'stopped'}
export interface BattleContext {
 combat:CombatRules;techniques:TechniqueRules;beans:BeanOptions;beanRules?:BeanRules;statusRules?:WorldStatusRules;regen:{hp:number;ki:number};monsterReductionPct:number;bossReductionPct:number;
 outgoing:(enemy:Enemy,wave:boolean)=>HitInput;incoming:(enemy:Enemy)=>HitInput;consume:(color:'green'|'red'|'blue')=>boolean;
 nextDungeonWave?:(stage:number,at:number)=>Enemy[]|null;
 enemyCast?:(enemy:Enemy,cast:EnemyCast)=>{input:HitInput;shots:readonly number[]};
 onKill:(enemy:Enemy,at:number)=>void;random:()=>number;
}
export function advanceWorldBattle(s:Battle,now:number,c:BattleContext,maxEvents:number=WORLD_CLOCK.maxEventsPerBatch){
 const boss=s.mode==='boss',clock=s.clockRules??legacyWorldClockRules;
 const specialRules=s.bossSpecial??{healAmount:s.guardian?2000:0,healIntervalMs:3000,firstHalfHpAttackMultiplier:s.guardian?3:1};
 const record=(event:WorldBattleEvent)=>{
  const log=s.log??(s.log=[]);
  if(log.length>=60)log.splice(0,log.length-59);
  log.push(event);
  // Jeden wpis na trafienie, również dla pocisków tej samej techniki.
  if(s.mode==='tower'&&event.damage>0&&(event.kind==='attack'||event.kind==='technique')){
   const hits=s.towerHits??={hero:0,enemy:0};
   hits[event.side]++;
  }
  if(event.side==='hero')s.totalDamage=(s.totalDamage??0)+event.damage;
 };
 // Klucz trafionego przeciwnika; numer fali sprawia, że cios w poprzednią grupę nie trafi na nową.
 const keyOf=(e:object)=>s.generation+':'+s.enemies.indexOf(e as Enemy);
 const halfStrike=s.guardian||specialRules.firstHalfHpAttackMultiplier>1;
 const finish=(outcome:'win'|'loss')=>{s.status='finished';s.outcome=outcome;};
 const threshold=(e:Enemy)=>{if(halfStrike&&specialRules.firstHalfHpAttackMultiplier>1&&e.hp>0&&e.hp<=e.max/2&&!e.halfStrikeTriggered){e.halfStrikeTriggered=true;e.halfStrikePending=true;}};
 const reward=(e:Enemy,at:number)=>{
  if(e.hp>0||e.rewarded)return;
  e.rewarded=true;s.kills++;c.onKill(e,at);
  if(boss){finish('win');return;}
  if((s.mode!=='dungeon'&&s.mode!=='tower')||s.enemies.some(enemy=>!enemy.rewarded))return;
  if(s.dungeonStage===undefined||!c.nextDungeonWave)throw Error('Invalid dungeon battle');
  const next=c.nextDungeonWave(s.dungeonStage+1,at);
  if(next===null){finish('win');return;}
  s.dungeonStage++;s.generation++;s.enemies=next;
 };
 const result=advanceWorldClock(s,now,(_clock,at)=>{
  if(s.nextBossRegen!=null&&s.nextBossRegen<=at){const e=s.enemies[0];if(e&&e.hp>0)e.hp=Math.min(e.max,e.hp+specialRules.healAmount);s.nextBossRegen+=Math.max(100,specialRules.healIntervalMs);}
  if(s.nextRegen<=at){applyRegeneration(s.hero,c.regen);s.nextRegen+=clock.regenMs;}
  for(const e of s.enemies){
   const before=e.hp;
   tickBleed(e,at,c.statusRules);
   if(before>e.hp)record({at,side:'hero',kind:'bleed',damage:before-e.hp,enemy:keyOf(e)});
   threshold(e);reward(e,at);if(s.status!=='running')return;
  }
  if(s.nextHeroAttack<=at){
   const living=s.enemies.filter(e=>e.hp>0);
   if(!living.length){
    if(boss){finish('win');return;}
    for(const e of s.enemies){e.hp=e.max;e.rewarded=false;e.stunnedUntil=0;e.nextBleedAt=null;e.bleedTicks=0;delete e.fx;e.nextAttack=at+enemyInterval(e.speed,false,clock);}
    s.generation++;
   }else{
    const attack=heroWorldAttack(c.combat,c.techniques,s.hero,living,at,(e,w)=>c.outgoing(e as Enemy,w),c.random,{boss,storySoldier:false,guardian:halfStrike&&specialRules.firstHalfHpAttackMultiplier>1,noControl:!!s.worldBoss,splitBasic:s.splitBasic,enemyAttack:e=>c.incoming(e as Enemy).attack,...(c.statusRules===undefined?{}:{statusRules:c.statusRules})});
    if(attack.counter)record({at,side:'hero',kind:'technique',damage:attack.counter.damage,enemy:keyOf(attack.counter.target)});
    if(attack.action)record({at,side:'hero',kind:attack.action,damage:0});
    for(const hit of attack.results)record({at,side:'hero',kind:hit.dodged?'dodge':hit.wave?'technique':'attack',damage:hit.actual,critical:hit.critical,enemy:keyOf(hit.target)});
    for(const e of living){reward(e,at);if(s.status!=='running')return;}
   }
   s.nextHeroAttack+=heroInterval(s.hero.speed+(s.hero.absorbed?.speed??0),s.hero.attackSpeedPct,at<s.hero.greenUntil,clock);
  }
  for(const e of s.enemies){
   if(e.hp<=0)continue;
   const special=!!e.halfStrikePending&&e.stunnedUntil<=at&&!e.fx?.stunTurns;
   if(!special&&e.nextAttack>at)continue;
   const interval=e.intervalMs??enemyInterval(Math.max(0,e.speed-(e.fx?.absorbed?.speed??0)),boss,clock);
   if(special){e.halfStrikePending=false;}else e.nextAttack+=interval;
   // A special strike does not consume the ordinary attack; advance a coincident ordinary clock on the next event.
   if(special&&e.nextAttack<=at)e.nextAttack=at+enemyInterval(e.speed,boss,clock);
   // Cios specjalny jest dodatkowy, więc nie zużywa tur efektów.
   const turn=special?{bleed:0,stunned:false,weaken:weakenPct(e.fx)}:enemyWorldTurn(e);
   if(turn.bleed>0){record({at,side:'hero',kind:'bleed',damage:turn.bleed,enemy:keyOf(e)});threshold(e);reward(e,at);if(s.status!=='running')return;}
   if(e.hp<=0||turn.stunned||e.stunnedUntil>at)continue;
   const before=s.hero.hp;
   const input=c.incoming(e);
   const hit=enemyWorldAttack(c.combat,s.hero,{...input,attack:input.attack*(1-turn.weaken/100)},c.random,{boss,monsterReductionPct:c.monsterReductionPct,bossReductionPct:c.bossReductionPct,special,specialMultiplier:specialRules.firstHalfHpAttackMultiplier,lost:e.fx?.absorbed,minHitPct:e.minHitPct});
   record({at,side:'enemy',kind:hit.dodged?'dodge':'attack',damage:Math.max(0,before-s.hero.hp),critical:hit.critical});
   s.damageTaken=(s.damageTaken??0)+Math.max(0,before-s.hero.hp);
   if(s.hero.hp<=0){finish('loss');return;}
  }
  for(const e of s.enemies){
   if(e.hp<=0)continue;
   if(e.nextHealAt!=null&&e.nextHealAt<=at){e.hp=Math.min(e.max,e.hp+(e.healAmount??0));e.nextHealAt+=e.healEveryMs??20000;}
   if(e.nextCastAt==null||e.nextCastAt>at)continue;
   e.nextCastAt+=e.castEveryMs??30000;
   if(e.stunnedUntil>at||e.fx?.stunTurns||!e.casts?.length||!c.enemyCast)continue;
   const cast=e.casts[(e.castIndex??0)%e.casts.length]!;
   e.castIndex=(e.castIndex??0)+1;
   const {input,shots}=c.enemyCast(e,cast);
   // [T-014] Przechwycenie: technika bossa nie trafia i wraca w następnym ataku postaci.
   const steal=s.hero.kiTree?.intSteal;
   if(steal&&!s.hero.stolen&&c.random()*100<steal.value){
    s.hero.stolen=input.attack*(1-weakenPct(e.fx)/100)*shots.reduce((a,b)=>a+b,0);record({at,side:'enemy',kind:'intercept',damage:0,enemy:keyOf(e)});continue;
   }
   for(const factor of shots){
    const before=s.hero.hp;
    const hit=enemyWorldAttack(c.combat,s.hero,{...input,attack:input.attack*factor*(1-weakenPct(e.fx)/100)},c.random,{boss:true,monsterReductionPct:c.monsterReductionPct,bossReductionPct:c.bossReductionPct,special:false,technique:true,lost:e.fx?.absorbed});
    record({at,side:'enemy',kind:hit.dodged?'dodge':'technique',damage:Math.max(0,before-s.hero.hp),critical:hit.critical});
    s.damageTaken=(s.damageTaken??0)+Math.max(0,before-s.hero.hp);
    if(s.hero.hp<=0){finish('loss');return;}
   }
  }
  if(s.nextZenUse<=at){autoBeans(s.hero,at,c.beans,c.consume,c.beanRules);s.nextZenUse+=clock.beanCheckMs;}
 },maxEvents);
 if(s.status==='finished'&&!s.outcome)s.outcome='expired';
 return {...result,outcome:s.outcome};
}
