import test from 'node:test';
import assert from 'node:assert/strict';
import {guildBonuses} from '../src/character/guild-bonuses.mjs';
test('guild tier transition and building caps',()=>{
 assert.equal(guildBonuses(39).hp,770);
 assert.equal(guildBonuses(40).hp,0);
 assert.equal(guildBonuses(40).hpPct,1);
 assert.equal(guildBonuses(50,{arena:50}).statsPct,11);
 assert.equal(guildBonuses(50).mobLevel,120);
 assert.equal(guildBonuses(1,{wars:99}).warLimitBonus,5);
 assert.equal(guildBonuses(0,{education:50}).education,0);
});
