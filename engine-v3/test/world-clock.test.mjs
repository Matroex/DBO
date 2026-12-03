import test from 'node:test';
import assert from 'node:assert/strict';
import {enemyInterval,heroInterval,advanceWorldClock,WORLD_CLOCK,legacyWorldClockRules,validateWorldClockRules} from '../dist/domain/world-clock.js';
const state=()=>({started:0,processedThrough:0,nextHeroAttack:3000,nextRegen:5000,nextZenUse:1000,enemies:[],status:'running'});
const tick=(s,at)=>{if(s.nextHeroAttack===at)s.nextHeroAttack+=3000;if(s.nextRegen===at)s.nextRegen+=5000;if(s.nextZenUse===at)s.nextZenUse+=1000;};
test('legacy attack timing and green bean bonus',()=>{assert.equal(enemyInterval(0),3000);assert.equal(enemyInterval(50000,true),1500);assert.equal(heroInterval(0,0,true),1500);assert.equal(heroInterval(0,100000,false),100);});
test('bounded catch-up never skips pending events',()=>{const s=state();const a=advanceWorldClock(s,10000,tick,2);assert.equal(a.pending,true);assert.equal(a.processedThrough,2000);const b=advanceWorldClock(s,10000,tick);assert.equal(b.pending,false);assert.equal(b.processedThrough,10000);});
test('offline expiration occurs only after backlog is processed',()=>{const s=state();assert.equal(advanceWorldClock(s,WORLD_CLOCK.maxDurationMs,tick,1).status,'running');assert.equal(advanceWorldClock(s,WORLD_CLOCK.maxDurationMs,tick).status,'finished');});

test('published clock rules change attack cadence and preserve pinned expiration',()=>{
 const r=validateWorldClockRules({...legacyWorldClockRules,maxDurationMs:6000,normalBaseMs:4000,greenAttackSpeedPct:50});
 assert.equal(enemyInterval(0,false,r),4000);assert.equal(heroInterval(0,0,true,r),4000/1.5);
 const s={...state(),clockRules:r};assert.equal(advanceWorldClock(s,10000,tick).processedThrough,6000);assert.equal(s.status,'finished');
 assert.throws(()=>validateWorldClockRules({...r,regenMs:0}),/invalid_content_definition/);
});
