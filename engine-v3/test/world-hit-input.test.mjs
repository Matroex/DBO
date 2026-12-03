import test from 'node:test';
import assert from 'node:assert/strict';
import {worldHitInputs,sampleAttack} from '../src/battle/world-hit-input.mjs';
test('server hit inputs select correct crit and attack range',()=>{
 const p={attack:{min:100,max:200},armor:30,attributes:{speed:10000},equipment:[{averageDamagePct:5,averageTechniqueDamagePct:-3}],bonuses:{armorPenetration:10,critChance:20,critDamage:4,techniqueCritChance:30,techniqueCritDamage:8,criticalDamageReduction:2}};
 const e={stats:{attack:50,defense:20,speed:20000}};
 const h=worldHitInputs(p,e,()=>.5);
 assert.equal(h.outgoing(false).attack,150);
 assert.equal(h.outgoing(false).criticalBonusPct,4);
 assert.equal(h.outgoing(true).criticalBonusPct,8);
 assert.equal(h.outgoing(true).averageDamagePct,-3);
 assert.equal(h.incoming().armor,30);
 assert.equal(h.incoming().criticalReductionPct,2);
 assert.throws(()=>sampleAttack({min:2,max:1},()=>.5));
});
