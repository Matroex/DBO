export const WORLD_CLOCK={firstHeroAttackMs:500,maxDurationMs:43200000,regenMs:5000,beanCheckMs:1000,normalBaseMs:3000,bossBaseMs:2000,minEnemyMs:1500,speedFactor:.01,minHeroMs:100,maxEventsPerBatch:150000} as const;
export const legacyWorldClockRules=Object.freeze({"maxDurationMs":43200000,"regenMs":5000,"beanCheckMs":1000,"normalBaseMs":3000,"bossBaseMs":2000,"minEnemyMs":1500,"speedFactor":0.01,"minHeroMs":100,"greenAttackSpeedPct":100});
export type WorldClockRules={maxDurationMs:number;regenMs:number;beanCheckMs:number;normalBaseMs:number;bossBaseMs:number;minEnemyMs:number;speedFactor:number;minHeroMs:number;greenAttackSpeedPct:number};
export function validateWorldClockRules(input:unknown):WorldClockRules{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('invalid_content_definition');
 const d=input as Record<string,unknown>,keys=Object.keys(legacyWorldClockRules);
 if(Object.keys(d).length!==keys.length||!keys.every(k=>{const n=d[k];return typeof n==='number'&&Number.isFinite(n)&&(k.endsWith('Ms')?Number.isSafeInteger(n)&&n>=100&&n<=86400000:n>=0&&n<=1000000);}))throw Error('invalid_content_definition');
 const r={...d} as unknown as WorldClockRules;
 if(r.minEnemyMs>Math.min(r.normalBaseMs,r.bossBaseMs)||r.minHeroMs>r.normalBaseMs)throw Error('invalid_content_definition');
 return r;
}
export function enemyInterval(speed:number,boss=false,r:WorldClockRules=legacyWorldClockRules){
 if(!Number.isFinite(speed))throw Error('Invalid speed');
 return Math.max(r.minEnemyMs,(boss?r.bossBaseMs:r.normalBaseMs)-Math.max(0,speed)*r.speedFactor);
}
export function heroInterval(speed:number,attackSpeedPct:number,greenActive:boolean,r:WorldClockRules=legacyWorldClockRules){
 if(!Number.isFinite(attackSpeedPct))throw Error('Invalid attack speed bonus');
 return Math.max(r.minHeroMs,enemyInterval(speed,false,r)/(1+Math.max(0,attackSpeedPct+(greenActive?r.greenAttackSpeedPct:0))/100));
}
export interface EnemyClock {hp:number;nextAttack:number;nextBleedAt?:number|null;nextHealAt?:number;nextCastAt?:number}
export interface WorldClock {clockRules?:WorldClockRules;started:number;processedThrough:number;nextHeroAttack:number;nextRegen:number;nextZenUse:number;nextBossRegen?:number|null;enemies:EnemyClock[];status:'running'|'finished'}
export function nextWorldEvent(s:WorldClock){
 return Math.min(s.nextHeroAttack,s.nextRegen,s.nextZenUse,s.nextBossRegen??Infinity,...s.enemies.filter(e=>e.hp>0).map(e=>Math.min(e.nextAttack,e.nextBleedAt??Infinity,e.nextHealAt??Infinity,e.nextCastAt??Infinity)));
}
// The caller processes all events at the selected instant in legacy order and advances their clocks.
// A bounded batch must not mark unprocessed time as processed or expire a fight prematurely.
export function advanceWorldClock(s:WorldClock,now:number,process:(s:WorldClock,at:number)=>void,maxEvents:number=WORLD_CLOCK.maxEventsPerBatch){
 if(!Number.isFinite(now)||!Number.isSafeInteger(maxEvents)||maxEvents<1||now<s.processedThrough)throw Error('Invalid clock advance');
 const end=s.started+(s.clockRules??legacyWorldClockRules).maxDurationMs,until=Math.min(now,end);
 let events=0;
 while(s.status==='running'&&events<maxEvents){
  const next=nextWorldEvent(s);
  if(next>until)break;
  if(!Number.isFinite(next)||next<s.processedThrough)throw Error('Invalid event time');
  process(s,next);events++;s.processedThrough=next;
  if(s.status==='running'&&nextWorldEvent(s)<=next)throw Error('Event clock did not advance');
 }
 const pending=s.status==='running'&&nextWorldEvent(s)<=until;
 if(!pending&&s.status==='running'){s.processedThrough=until;if(until===end)s.status='finished';}
 return {events,pending,processedThrough:s.processedThrough,status:s.status};
}
