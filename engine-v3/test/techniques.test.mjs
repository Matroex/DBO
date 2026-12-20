import test from 'node:test';
import assert from 'node:assert/strict';
import {validateTechniqueRules,techniqueReady,techniqueAttack,intelligenceReduction} from '../dist/domain/techniques.js';
const r=validateTechniqueRules({kiAttackFactor:1.25,intelligenceReductionFactor:1,maxIntelligenceReduction:.5,cooldownRounds:13});
test('KI cost and legacy cooldown boundary',()=>{assert.equal(techniqueReady(r,1,undefined,100,100),true);assert.equal(techniqueReady(r,1,undefined,99,100),false);assert.equal(techniqueReady(r,14,1,100,100),false);assert.equal(techniqueReady(r,15,1,100,100),true);});
test('technique damage and intelligence reduction',()=>{assert.equal(techniqueAttack(r,100,20,1000,0,0),1370);
 // Inteligencja vs inteligencja: 1% przewagi obrońcy = 1% redukcji, maks. 50%.
 assert.equal(intelligenceReduction(r,100,100),0);assert.equal(intelligenceReduction(r,100,200),0);
 assert.ok(Math.abs(intelligenceReduction(r,110,100)-.1)<1e-9);assert.ok(Math.abs(intelligenceReduction(r,130,100)-.3)<1e-9);
 assert.equal(intelligenceReduction(r,150,100),.5);assert.equal(intelligenceReduction(r,1e6,100),.5);
 assert.equal(intelligenceReduction(r,100,0),.5);assert.equal(intelligenceReduction(r,0,0),0);
});
