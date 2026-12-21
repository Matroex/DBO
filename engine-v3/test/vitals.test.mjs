import test from 'node:test';
import assert from 'node:assert/strict';
import {baseVitals,validateVitalRules} from '../dist/domain/vitals.js';
test('configured base HP and KI preserve legacy stat coefficients',()=>{
 const rules=validateVitalRules({baseHp:300,baseKi:500,hpPerEndurance:.1,kiPerKi:.01});
 assert.deepEqual(baseVitals(rules,6,2),{maxHp:300.6,maxKi:500.02});
 assert.deepEqual(baseVitals({...rules,baseHp:400},0,0),{maxHp:400,maxKi:500});
 assert.throws(()=>validateVitalRules({...rules,baseHp:0}));
});
test('walka ze starej wersji zawartości (bez kiPerKi) nadal się liczy',()=>{
 assert.equal(validateVitalRules({baseHp:300,baseKi:500,hpPerEndurance:5,kiPerIntelligence:2}).kiPerKi,0.75);
 assert.throws(()=>validateVitalRules({baseHp:300,baseKi:500,hpPerEndurance:5,kiPerKi:-1}));
});
