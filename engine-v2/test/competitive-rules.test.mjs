import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyCompetitiveRules,validateCompetitiveRules,competitiveReferenceIssues,arenaFameCost} from '../src/content/competitive-rules.mjs';
import {arenaFameChange} from '../src/battle/arena-fame.mjs';
test('legacy competitive defaults and configurable fame transfer',()=>{
 const d=legacyCompetitiveRules();assert.equal(d.arena.fightLimit,10);assert.equal(d.tournament.fee,10000);assert.deepEqual(validateCompetitiveRules(d),d);
 d.arena.fameBand=50;d.arena.fameTransfer=3;assert.equal(arenaFameCost(701n,500n,d.arena),12n);assert.deepEqual(arenaFameChange(701n,500n,'win',0n,d.arena),{player:-12n,opponent:12n});
 assert.equal(competitiveReferenceIssues(d,new Map()).length,3);
});
test('invalid economic and admission parameters are rejected',()=>{
 for(const mutate of [d=>d.arena.refreshLimit=101,d=>d.arena.fameBand=0,d=>d.arena.cooldownMinutes=-1,d=>d.tournament.fee=-1,d=>delete d.tournament.categories['1-20'],d=>d.tournament.categories['1-20'].premium=1.5]){
  const d=legacyCompetitiveRules();mutate(d);assert.throws(()=>validateCompetitiveRules(d),/invalid_content_definition/);
 }
});
