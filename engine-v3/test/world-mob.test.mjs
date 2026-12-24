import test from 'node:test';
import assert from 'node:assert/strict';
import {validateWorldMobRules} from '../dist/domain/world-mob.js';
import {resolveHit} from '../dist/domain/hit.js';
import {heroWorldAttack,enemyWorldAttack} from '../dist/domain/world-attacks.js';
import {referenceStats,enemyStats,minHitPct} from '../src/battle/enemy-stats.mjs';

// Opublikowane reguły po migracjach 177 i 185.
const hit={normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2};
const rules={mob:validateWorldMobRules({strengthPerLevel:4,lagunaStrengthPerLevel:0,speedPerLevel:2,endurancePerLevel:3,attackPerStrength:.5,defensePerEndurance:.1,hpPerLevel:5,hpBonusThreshold:100,hpBonus:5000,goldPerLevel:5,trainingsPerLevel:1,mobHits:3,mobStatPct:50,bossStatPct:100,mobMinDamagePct:1,bossMinDamagePct:3}),training:{bodyBase:0,soulBase:0,levelFactor:5,hourMultiplier:1.1},
 attributes:{attackPerStrength:.25,defensePerEndurance:.5,spiritAttackFactor:.5},hit,starter:{strength:4,speed:5,endurance:6,intelligence:2,ki:2}};
const input=(attack,armor)=>({attack,armor,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0});

test('reference character: one 6h training per level split over five stats',()=>{
 for(const [level,expected] of [[100,43000],[200,177000],[500,1100000]]){
  const ref=referenceStats(rules,level);
  assert.ok(Math.abs(ref.strength/expected-1)<.05,level+': '+ref.strength);
  assert.equal(ref.attack,Math.ceil(ref.strength*.25));
  assert.equal(ref.defense,ref.endurance*.5);
 }
 const twice=referenceStats({...rules,mob:{...rules.mob,trainingsPerLevel:2}},100);
 assert.equal(twice.speed-5,2*(referenceStats(rules,100).speed-5));
});

test('reference character kills a mob of its level in exactly 3 hits, up to level 1 000 000',()=>{
 for(const level of [1,50,500,10000,1000000]){
  const ref=referenceStats(rules,level),mob=enemyStats(rules,'mob',level);
  assert.equal(mob.attack,ref.attack/2);assert.equal(mob.speed,ref.speed/2);assert.equal(mob.defense,ref.defense/2);
  const {damage}=resolveHit(hit,input(ref.attack,mob.defense),()=>.99);
  assert.ok(mob.hp<=3*damage&&mob.hp>2*damage,level+': '+mob.hp+' / '+damage);
  const hero={ki:0,nextWaveAt:0,waveEnabled:false,attack:ref.attack,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0};
  const enemy={hp:mob.hp,max:mob.hp,intelligence:0,stunResistancePct:0,stunnedUntil:0,nextBleedAt:null,bleedTicks:0,bleedDamage:0};
  for(let turn=1;turn<=3;turn++){
   heroWorldAttack(hit,{},hero,[enemy],turn,()=>input(ref.attack,mob.defense),()=>.99,{boss:false,storySoldier:true,guardian:false});
   assert.equal(enemy.hp>0,turn<3,level+' tura '+turn+' hp '+enemy.hp);
  }
 }
});

test('boss keeps its manual HP, takes 100% reference stats and keeps explicit exceptions',()=>{
 const ref=referenceStats(rules,120);
 const boss=enemyStats(rules,'boss',120,{hp:6000,attack:7,stunResistancePct:30});
 assert.equal(boss.hp,6000);assert.equal(boss.attack,7);assert.equal(boss.stunResistancePct,30);
 for(const key of ['strength','speed','endurance','intelligence','ki','defense'])assert.equal(boss[key],ref[key]);
});

test('every hit takes at least the minimum share of max HP',()=>{
 const take=(minHitPct,hero={hp:1000,maxHp:1000})=>{enemyWorldAttack(hit,hero,input(1,1e9),()=>.99,{boss:minHitPct===3,monsterReductionPct:90,bossReductionPct:0,special:false,minHitPct});return hero;};
 assert.equal(take(1).hp,990);
 assert.equal(take(3).hp,970);
 assert.equal(take(undefined).hp>999,true);
 // Tarcza nadal pochłania.
 assert.equal(take(3,{hp:1000,maxHp:1000,shield:100}).hp,1000);
});

function swing(count,{wave=false,splitBasic=true}={}){
 const hero={ki:10,nextWaveAt:0,waveEnabled:wave,attack:120,techniquePvm:120,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0,waveDefinition:{cost:0,baseDamage:100}};
 const enemies=Array.from({length:count},()=>({hp:1000,max:1000,intelligence:0,stunResistancePct:0,stunnedUntil:0,nextBleedAt:null,bleedTicks:0,bleedDamage:0}));
 const technique={kiAttackFactor:1.25,intelligenceReductionFactor:1,maxIntelligenceReduction:.5,cannonKiAttackFactor:1.25};
 heroWorldAttack(hit,technique,hero,enemies,0,(_e,shot)=>({...input(120,0),technique:shot}),()=>.99,{boss:false,storySoldier:true,guardian:false,splitBasic});
 return enemies.map(e=>1000-e.hp);
}
test('a normal attack is split over living enemies, a technique is not',()=>{
 assert.deepEqual(swing(3),[40,40,40]);
 assert.deepEqual(swing(2),[60,60]);
 assert.deepEqual(swing(3,{splitBasic:false}),[120,120,120]);
 const shot=swing(3,{wave:true}),alone=swing(1,{wave:true});
 assert.ok(alone[0]>0);assert.deepEqual(shot,[alone[0],alone[0],alone[0]]);
});

test('mob rules: every [55] field is required and bounded',()=>{
 const legacy={strengthPerLevel:4,lagunaStrengthPerLevel:0,speedPerLevel:2,endurancePerLevel:3,attackPerStrength:.5,defensePerEndurance:.1,hpPerLevel:5,hpBonusThreshold:100,hpBonus:5000};
 const full={goldPerLevel:5,trainingsPerLevel:1,mobHits:3,mobStatPct:50,bossStatPct:100,mobMinDamagePct:1,bossMinDamagePct:3};
 assert.deepEqual(validateWorldMobRules({...legacy,...full}),full);
 assert.throws(()=>validateWorldMobRules({goldPerLevel:5}),/invalid_content_definition/);
 assert.throws(()=>validateWorldMobRules({...legacy,...full,mobHits:0}),/invalid_content_definition/);
 // Pola starego wzoru: brak, ujemne, zerowe HP i ułamkowy próg są odrzucane.
 for(const key of Object.keys(legacy))assert.throws(()=>validateWorldMobRules({...full,...legacy,[key]:undefined}),/invalid_content_definition/,key);
 for(const bad of [{speedPerLevel:-1},{hpPerLevel:0},{hpBonus:2e12},{hpBonusThreshold:1.5}])assert.throws(()=>validateWorldMobRules({...full,...legacy,...bad}),/invalid_content_definition/);
});

test('a dodged hit takes nothing even with a minimum damage',()=>{
 const hero={hp:1000,maxHp:1000};
 // Przewaga szybkości równa progowi: 100% uniku.
 const result=enemyWorldAttack(hit,hero,{...input(1,0),attackerSpeed:1000000,defenderSpeed:2000000},()=>.5,{boss:true,monsterReductionPct:0,bossReductionPct:0,special:false,minHitPct:3});
 assert.equal(result.dodged,true);assert.equal(hero.hp,1000);
});

test('splitting never raises damage above the unsplit hit',()=>{
 const hero={ki:0,nextWaveAt:0,waveEnabled:false,attack:.5,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0};
 const enemies=[0,1,2].map(()=>({hp:10,max:10,intelligence:0,stunResistancePct:0,stunnedUntil:0,nextBleedAt:null,bleedTicks:0,bleedDamage:0}));
 heroWorldAttack(hit,{},hero,enemies,0,()=>input(.5,0),()=>.99,{boss:false,storySoldier:true,guardian:false,splitBasic:true});
 assert.deepEqual(enemies.map(e=>e.hp),[9.5,9.5,9.5]);
});

test('content from before [55] keeps the old formulas and stored boss stats',()=>{
 const old={legacy:{strengthPerLevel:4,lagunaStrengthPerLevel:0,speedPerLevel:2,endurancePerLevel:3,attackPerStrength:.5,defensePerEndurance:.1,hpPerLevel:5,hpBonusThreshold:100,hpBonus:5000,goldPerLevel:5},mob:null};
 assert.equal(enemyStats(old,'mob',100,{},'forest').hp,5500);
 assert.equal(enemyStats(old,'mob',100,{},'laguna').attack,0);
 assert.deepEqual(enemyStats(old,'boss',100,{hp:5,attack:7},'forest'),{hp:5,attack:7});
 assert.equal(minHitPct(old,'mob'),0);
});

test('mobs on the starter maps keep the old stats, HP and no minimum damage',()=>{
 const legacy={strengthPerLevel:4,lagunaStrengthPerLevel:0,speedPerLevel:2,endurancePerLevel:3,attackPerStrength:.5,defensePerEndurance:.1,hpPerLevel:5,hpBonusThreshold:100,hpBonus:5000,goldPerLevel:5};
 const now={...rules,legacy};
 for(const mapId of ['laguna','island']){
  assert.deepEqual(enemyStats(now,'mob',3,{},mapId),enemyStats({legacy,mob:null},'mob',3,{},mapId));
  assert.equal(enemyStats(now,'mob',3,{},mapId).hp,15);
  assert.equal(enemyStats(now,'mob',3,{hp:40},mapId).hp,40);
  assert.equal(minHitPct(now,'mob',mapId),0);
  assert.equal(minHitPct(now,'boss',mapId),3);
 }
 assert.notEqual(enemyStats(now,'mob',3,{},'forest').hp,15);
 assert.equal(minHitPct(now,'mob','forest'),1);
});

test('stats of a level above the creator limit are those of the limit',()=>{
 assert.deepEqual(enemyStats(rules,'mob',5e9,{},'forest'),enemyStats(rules,'mob',1000000,{},'forest'));
});

test('creator accepts a boss with only manual HP and rejects one without it',async()=>{
 const {validateStudioDefinition}=await import('../src/content/studio-validators.mjs');
 const boss=stats=>({mode:'boss',name:'Boss',mapId:'forest',level:10,gold:0,exp:0,drops:[],stats});
 assert.doesNotThrow(()=>validateStudioDefinition('enemy',boss({hp:100})));
 assert.throws(()=>validateStudioDefinition('enemy',boss({attack:5})),/invalid_content_definition/);
 assert.throws(()=>validateStudioDefinition('enemy',{...boss({hp:1}),level:1000001}),/invalid_content_definition/);
 const mob={mode:'mob',name:'M',mapId:'forest',variant:1,level:1000001};
 assert.throws(()=>validateStudioDefinition('enemy',mob),/invalid_content_definition/);
 assert.doesNotThrow(()=>validateStudioDefinition('enemy',{...mob,level:1000000}));
});
