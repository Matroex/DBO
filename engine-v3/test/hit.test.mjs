import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCombatRules} from '../dist/domain/combat.js';
import {resolveHit,stunChance} from '../dist/domain/hit.js';
const r=validateCombatRules({normalCritPct:120,techniqueCritPct:200,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2});
const input={attack:100,armor:0,attackerSpeed:1000000,defenderSpeed:1000000,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const hit=(patch={},sample=.5)=>resolveHit(r,{...input,...patch},()=>sample);
test('normal and technique criticals preserve additive bonus',()=>{assert.equal(hit({criticalChancePct:100,criticalBonusPct:1}).damage,121);assert.ok(Math.abs(hit({technique:true,criticalChancePct:100,criticalBonusPct:1}).damage-201)<1e-9);});
test('dodge precedes damage and critical',()=>{assert.deepEqual(hit({defenderSpeed:2000000,criticalChancePct:100},.49),{damage:0,critical:false,dodged:true});});
test('armor penetration and technique armor',()=>{assert.equal(hit({armor:100,penetrationPct:100}).damage,75);assert.equal(hit({armor:100,technique:true}).damage,90);});
test('guard, critical reduction and race modifiers',()=>{assert.ok(Math.abs(hit({criticalChancePct:100,criticalReductionPct:100,guardReduction:.5}).damage-30)<1e-9);assert.ok(Math.abs(hit({outgoingRacePct:20,incomingRacePct:100}).damage-60)<1e-9);});
test('forced critical, zero damage and stun resistance',()=>{assert.ok(Math.abs(hit({forcedCriticalMultiplier:1.1}).damage-110)<1e-9);assert.equal(hit({attack:0,criticalChancePct:100}).critical,false);assert.equal(stunChance(50,20),40);});

test('Whisper boots add one point past the intelligence cap for techniques only',()=>{
 assert.equal(hit({technique:true,intelligenceReduction:.5,extraTechniqueReductionPct:100/99}).damage,49);
 assert.equal(hit({extraTechniqueReductionPct:100}).damage,100);
});
test('technique reduction from intelligence and external bonuses together stops at 80%',()=>{
 assert.ok(Math.abs(hit({technique:true,intelligenceReduction:.5,extraTechniqueReductionPct:25}).damage-30)<1e-9);
 assert.ok(Math.abs(hit({technique:true,intelligenceReduction:.5,extraTechniqueReductionPct:100*.3/.7}).damage-20)<1e-9);
 assert.ok(Math.abs(hit({technique:true,intelligenceReduction:.5,extraTechniqueReductionPct:900}).damage-20)<1e-9);
});

test('[46b] malejące redukcje: suma/(suma+K), K z reguł, nigdy 100%',()=>{
 const race=(incomingRacePct,rules=r)=>resolveHit(rules,{...input,incomingRacePct},()=>.5).damage;
 assert.equal(race(100),50);
 assert.ok(race(1e6)>0);
 assert.equal(race(300,validateCombatRules({...r,reductionCurveK:300})),50);
 // Premia +200% i redukcja 200% znoszą się dokładnie (×3 i ×100/300).
 assert.ok(Math.abs(3*race(200)-100)<1e-9);
});
