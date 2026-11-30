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

import {legacyGuildRules,validateGuildRules,guildCapacity} from '../src/content/guild-rules.mjs';
test('editable building rates and limits do not remove acquired levels',()=>{
 const rules=legacyGuildRules();rules.buildings.hq.bonus=3;rules.buildings.training.bonus=2;rules.buildings.training.maxLevel=1;rules.buildings.command.bonus=4;
 assert.deepEqual(validateGuildRules(rules),rules);assert.equal(guildCapacity({hq:3},rules),59);
 const bonuses=guildBonuses(1,{training:5,command:2},rules);assert.equal(bonuses.training,10);assert.equal(bonuses.depositExpPct,8);
 for(const mutate of [r=>r.planetCost=-1,r=>r.buildings.wars.maxLevel=6,r=>r.buildings.command.bonus=.5,r=>delete r.buildings.hq]){const r=legacyGuildRules();mutate(r);assert.throws(()=>validateGuildRules(r),/invalid_content_definition/);}
});

test('guild level thresholds are editable while old catalogs retain original bonuses',()=>{
 const rules=legacyGuildRules();rules.levelBonuses.percentFrom=35;rules.levelBonuses.hpPctStart=2;rules.levelBonuses.hpPctPerLevel=3;rules.levelBonuses.mobLevelAt50=200;
 assert.equal(guildBonuses(36,{},validateGuildRules(rules)).hpPct,5);assert.equal(guildBonuses(50,{},rules).mobLevel,200);
 delete rules.levelBonuses;assert.equal(guildBonuses(39,{},validateGuildRules(rules)).hp,770);
 const invalid=legacyGuildRules();invalid.levelBonuses.percentFrom=0;assert.throws(()=>validateGuildRules(invalid),/invalid_content_definition/);
});
