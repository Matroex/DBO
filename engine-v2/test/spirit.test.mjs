import test from 'node:test';
import assert from 'node:assert/strict';
import {spiritBonuses,spiritRewardModifiers} from '../src/character/spirit.mjs';
test('spirit ranks and legacy multipliers',()=>{
 assert.equal(spiritBonuses({stats:9}).stats,5);
 assert.equal(spiritBonuses({stats:-1}).stats,0);
 assert.deepEqual(spiritRewardModifiers({exp:2,gold:3,attack:5,stats:1}),{expPct:40,goldPct:60,dropPct:0,bossRespawnMinutes:0,trainingPct:0,upgradePct:0,attackPct:2.5,statPct:1});
});
