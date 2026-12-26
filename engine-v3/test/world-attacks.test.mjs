import test from 'node:test';
import assert from 'node:assert/strict';
import {heroWorldAttack,enemyWorldAttack} from '../dist/domain/world-attacks.js';
const r={normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:.01,intelligenceReductionFactor:.00001,maxIntelligenceReduction:.5,cooldownRounds:13};
const hit={attack:100,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const enemy=()=>({hp:1000,max:1000,intelligence:0,stunResistancePct:0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null});
test('wave consumes KI once and strikes every living target',()=>{const h={ki:100,nextWaveAt:0,waveEnabled:true,waveDefinition:{cost:100,baseDamage:50},attack:100,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:100,bleedPct:100,bossDamagePct:0};const a=enemy(),b=enemy();const result=heroWorldAttack(r,t,h,[a,b],0,()=>hit,()=>0,{boss:false,storySoldier:false,guardian:false});assert.equal(result.wave,true);assert.equal(h.ki,0);assert.equal(h.nextWaveAt,20000);assert.equal(a.hp,950);assert.equal(b.hp,950);assert.equal(a.stunnedUntil,3000);assert.equal(a.bleedDamage,9.5);});
test('boss reduction floor and special attack multiplier',()=>{const h={hp:1000};const result=enemyWorldAttack(r,h,hit,()=>.5,{boss:true,monsterReductionPct:100,bossReductionPct:50,special:true});assert.equal(result.damage,150);assert.equal(h.hp,850);});

test('locked technique falls back to normal attack and spends no KI',()=>{const h={ki:100,nextWaveAt:0,waveEnabled:true,waveDefinition:null,attack:100,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0};const e=enemy();const result=heroWorldAttack(r,t,h,[e],0,()=>hit,()=>.5,{boss:false,storySoldier:false,guardian:false});assert.equal(result.wave,false);assert.equal(h.ki,100);assert.equal(e.hp,900);});
test('catalog controls technique damage and KI cost',()=>{const h={ki:80,nextWaveAt:0,waveEnabled:true,waveDefinition:{cost:80,baseDamage:70},attack:100,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0};const e=enemy();const result=heroWorldAttack(r,t,h,[e],0,()=>hit,()=>.5,{boss:false,storySoldier:false,guardian:false});assert.equal(result.wave,true);assert.equal(h.ki,0);assert.equal(e.hp,930);});

test('seven day streak damage multiplier affects bosses only',()=>{
 for(const boss of [true,false]){
  const target=enemy();
  heroWorldAttack(r,t,{attack:100,bossDamagePct:10,stunPct:0,bleedPct:0},[target],0,()=>hit,()=>.5,{boss,guardian:false,storySoldier:false});
  assert.equal(1000-target.hp,boss?110:100);
 }
});
test('wave damage is reduced 1% per 1% more intelligence of the target than the hero, max 50%',()=>{
 const run=(heroInt,enemyInt)=>{const h={ki:100,nextWaveAt:0,waveEnabled:true,waveDefinition:{cost:100,baseDamage:50},attack:100,techniquePvm:0,techniqueKi:0,techniqueIntelligence:heroInt,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0};const e={...enemy(),intelligence:enemyInt};heroWorldAttack(r,{...t,intelligenceReductionFactor:1},h,[e],0,()=>hit,()=>0.99,{boss:false,storySoldier:false,guardian:false});return 1000-e.hp;};
 assert.equal(run(100,100),50);assert.equal(run(100,50),50);
 assert.ok(Math.abs(run(100,120)-40)<1e-3);assert.ok(Math.abs(run(100,500)-25)<1e-3);
});

test('Działo KI: one target, 7 lasers, 15 seconds, no spillover',()=>{
 const h={ki:10000,techniqueId:'dzialo_ki',nextWaveAt:0,waveEnabled:true,waveDefinition:{cost:5000,baseDamage:1500,cooldownMs:15000,shots:7},attack:10,techniquePvm:0,techniqueKi:200,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0};
 const a={...enemy(),hp:50000},b=enemy();
 const fire=at=>heroWorldAttack(r,t,h,[a,b],at,()=>hit,()=>0.5,{boss:false,storySoldier:false,guardian:false});
 const x=fire(100);
 assert.equal(x.results.length,7);
 x.results.forEach((e,j)=>assert.ok(Math.abs(e.actual-1600*0.9**j)<1e-6));
 assert.equal(b.hp,1000);
 assert.equal(h.ki,5000);
 assert.equal(h.nextWaveAt,15100);
 a.hp=1;assert.equal(fire(15100).results.length,1);assert.equal(b.hp,1000);
});
