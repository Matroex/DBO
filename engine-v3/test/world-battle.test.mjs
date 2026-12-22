import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceWorldBattle} from '../dist/domain/world-battle.js';
import {WORLD_CLOCK} from '../dist/domain/world-clock.js';
const hit={attack:100,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const enemy=(id,hp)=>({id,hp,max:hp,speed:0,nextAttack:3000,rewarded:false,intelligence:0,stunResistancePct:0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null});
const battle=()=>({started:0,processedThrough:0,nextHeroAttack:3000,nextRegen:5000,nextZenUse:1000,status:'running',mode:'mob',guardian:false,generation:0,kills:0,enemies:[enemy('a',50),enemy('b',150)],hero:{hp:1000,maxHp:1000,ki:0,maxKi:100,nextGreenAt:0,greenUntil:0,nextWaveAt:0,waveEnabled:false,attack:100,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0,speed:0,attackSpeedPct:0}});
const context=(onKill)=>({combat:{normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2},techniques:{kiAttackFactor:.01,intelligenceReductionFactor:.00001,maxIntelligenceReduction:.5,cooldownRounds:13},beans:{red:false,blue:false},regen:{hp:0,ki:0},monsterReductionPct:0,bossReductionPct:0,outgoing:()=>hit,incoming:()=>({...hit,attack:0}),consume:()=>false,onKill,random:()=>.5});
test('group respawns only after all members die and each kill rewards once',()=>{const s=battle(),kills=[];const c=context(e=>kills.push(e.id));advanceWorldBattle(s,3000,c);assert.deepEqual(s.enemies.map(e=>e.hp),[0,50]);advanceWorldBattle(s,6000,c);assert.deepEqual(kills,['a','b']);assert.equal(s.generation,0);advanceWorldBattle(s,9000,c);assert.deepEqual(s.enemies.map(e=>e.hp),[50,150]);assert.equal(s.generation,1);});
test('boss victory stops battle without respawn',()=>{const s=battle();s.mode='boss';s.enemies=[enemy('boss',50)];advanceWorldBattle(s,3000,context(()=>{}));assert.equal(s.outcome,'win');assert.equal(s.kills,1);assert.equal(s.generation,0);});

test('mob, boss and dungeon opening attacks land at 500 ms and keep the normal interval afterward',()=>{
 for(const mode of ['mob','boss','dungeon']){
  const state={...battle(),mode,nextHeroAttack:WORLD_CLOCK.firstHeroAttackMs,enemies:[enemy('target',1000)]};
  const rules=context(()=>{});
  advanceWorldBattle(state,499,rules);
  assert.equal(state.log,undefined,mode);
  advanceWorldBattle(state,500,rules);
  assert.equal(state.log[0].at,500,mode);
  assert.equal(state.log[0].side,'hero',mode);
  assert.equal(state.nextHeroAttack,3500,mode);
 }
});
test('boss special healing and half-health attack use pinned encounter parameters',()=>{
 const s=battle();s.mode='boss';s.enemies=[enemy('boss',400)];s.enemies[0].hp=200;
 s.bossSpecial={healAmount:50,healIntervalMs:1000,firstHalfHpAttackMultiplier:2};
 s.nextBossRegen=1000;
 const c={...context(()=>{}),incoming:()=>({...hit,attack:10})};
 advanceWorldBattle(s,1000,c);
 assert.equal(s.enemies[0].hp,250);
 assert.equal(s.nextBossRegen,2000);
 // Start a fresh encounter at half health with no healing.
 const q=battle();q.mode='boss';q.enemies=[enemy('boss',400)];q.enemies[0].hp=200;
 q.bossSpecial={healAmount:0,healIntervalMs:1000,firstHalfHpAttackMultiplier:2};
 advanceWorldBattle(q,1000,c);
 assert.equal(q.hero.hp,980);
 assert.equal(q.enemies[0].halfStrikeTriggered,true);
 advanceWorldBattle(q,2000,c);
 assert.equal(q.hero.hp,980);
});

test('dungeon advances to a new wave and wins only after clearing the last commander',()=>{
 const s=battle(),kills=[],c=context(e=>kills.push(e.id));
 s.mode='dungeon';s.dungeonStage=0;
 c.nextDungeonWave=(stage,at)=>stage===1?[{...enemy('commander',50),nextAttack:at+3000}]:null;
 advanceWorldBattle(s,6000,c);
 assert.equal(s.status,'running');
 assert.equal(s.dungeonStage,1);
 assert.deepEqual(s.enemies.map(e=>e.id),['commander']);
 assert.deepEqual(kills,['a','b']);
 advanceWorldBattle(s,9000,c);
 assert.equal(s.outcome,'win');
 assert.equal(s.kills,3);
 assert.deepEqual(kills,['a','b','commander']);
});

test('world fights retain a bounded log of damage and post authoritative totals',()=>{
 const s=battle();s.enemies=[enemy('boss',50000)];
 advanceWorldBattle(s,60000,context(()=>{}),5000);
 assert.ok(s.log.length>0&&s.log.length<=60);
 const hit=s.log.find(event=>event.side==='hero'&&event.kind==='attack');
 assert.ok(hit&&hit.damage>0);
 assert.ok(s.totalDamage>=hit.damage);
});

test('hero log entries name the enemy they hit, per wave, including a technique striking several',()=>{
 const s=battle();s.enemies=[enemy('a',150),enemy('a',150)];
 s.hero={...s.hero,ki:100,waveEnabled:true,waveDefinition:{cost:100,baseDamage:50}};
 const c=context(()=>{});
 advanceWorldBattle(s,3000,c);
 assert.deepEqual(s.log.filter(e=>e.side==='hero').map(e=>[e.kind,e.enemy]),[['technique','0:0'],['technique','0:1']]);
 assert.ok(s.log.filter(e=>e.side==='enemy').every(e=>e.enemy===undefined));
 advanceWorldBattle(s,30000,c);
 assert.ok(s.generation>0,'group respawned');
 assert.ok(s.log.some(e=>e.enemy?.startsWith('1:')),'the next group gets new keys');
});

test('a bleed entry names the bleeding enemy',()=>{
 const s=battle();Object.assign(s.enemies[1],{bleedTicks:1,bleedDamage:5,nextBleedAt:1000});
 advanceWorldBattle(s,1000,context(()=>{}));
 assert.deepEqual(s.log.map(e=>[e.kind,e.enemy]),[['bleed','0:1']]);
});

test('Wieża liczy osobno każdy trafiony pocisk i nie powiela ich po synchronizacji',async()=>{
 const {publicWorldStatus}=await import('../src/battle/world-status-http.mjs');
 const s={...battle(),mode:'tower',tower:{floor:2,group:0,groups:3},enemies:[enemy('guard',100000)]};
 Object.assign(s.hero,{waveEnabled:true,techniqueId:'dzialo_ki',ki:100,waveDefinition:{cost:10,baseDamage:100,shots:7}});
 const c=context(()=>{});
 advanceWorldBattle(s,3000,c);
 const count=()=>publicWorldStatus({id:'battle',version:1,state:s,status:s.status},3000).tower.hits.hero;
 assert.equal(count(),7);
 advanceWorldBattle(s,3000,c);
 assert.equal(count(),7);
 advanceWorldBattle(s,6000,c);
 assert.equal(count(),8);
 assert.equal(s.log.filter(e=>e.side==='hero'&&e.damage>0).length,8);
});
