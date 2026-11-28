import test from 'node:test';
import assert from 'node:assert/strict';
import {worldHitInputs} from '../src/battle/world-hit-input.mjs';
test('known race bonuses apply in both directions, unknown race is neutral',()=>{
 const p={character:{race_id:'saiyan'},attack:{min:100,max:100},armor:30,attributes:{speed:10000},equipment:[{raceDamage_earthling:12,raceReduction_earthling:7}],bonuses:{armorPenetration:0,critChance:0,critDamage:0,techniqueCritChance:0,techniqueCritDamage:0,criticalDamageReduction:0}};
 const e={stats:{race:'Ziemianin',attack:50,defense:20,speed:20000,raceDamage_saiyan:4,raceReduction_saiyan:3}};
 const h=worldHitInputs(p,e,()=>.5);
 assert.equal(h.outgoing(false).outgoingRacePct,12);
 assert.equal(h.outgoing(false).incomingRacePct,3);
 assert.equal(h.incoming().outgoingRacePct,4);
 assert.equal(h.incoming().incomingRacePct,7);
 assert.equal(worldHitInputs(p,{stats:{...e.stats,race:undefined}},()=>.5).outgoing(false).outgoingRacePct,0);
});
