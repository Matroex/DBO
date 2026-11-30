import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyActivities,activityKeys as k} from '../tools/legacy-activities.mjs';
const defs=[{kind:'combat_rules',id:'boss_daily',data:{maxWins:3,timeZone:'Europe/Warsaw'}},{kind:'enemy',id:'centralforest:boss',data:{mode:'boss',mapId:'centralForest'}}];
test('dashboard totals, signed fame and historical daily usage are independent',()=>{
 const save={[k.dashboard]:'{"battlePoints":100,"fame":-50,"bosses":8,"pvpWins":9}',[k.bossDaily]:JSON.stringify({byBoss:{centralForest:{day:'2026-11-30',used:3,lastWin:Date.parse('2026-11-30T12:00:00Z')}}})};
 const a=legacyActivities(save,defs);
 assert.equal(a.metrics.fame,'-50');assert.deepEqual(a.victories,{boss:'8',pvp:'9'});
 assert.deepEqual(a.daily,[{bossId:'centralforest:boss',day:'2026-11-30',used:3,lastWin:'2026-11-30T12:00:00.000Z'}]);
});
test('legacy single-boss timestamp and old unpadded date map to original forest boss',()=>{
 const a=legacyActivities({[k.bossLast]:String(Date.parse('2026-01-02T12:00:00Z')),[k.bossDaily]:'{"day":"2026-1-2","used":2}'},defs);
 assert.equal(a.victories.boss,'2');assert.equal(a.daily[0].day,'2026-01-02');
});
test('invalid historical data cannot silently reset the daily allowance',()=>{
 for(const save of [{[k.dashboard]:'{"bosses":-1}'},{[k.dashboard]:'{"title":"Champion"}'},{[k.bossDaily]:'{"day":"2026-2-30","used":2}'},{[k.bossDaily]:'{"day":"2026-1-2","used":4}'},{[k.dashboard]:'{"bosses":1}',[k.bossDaily]:'{"day":"2026-1-2","used":2}'}])assert.throws(()=>legacyActivities(save,defs),/legacy_activity_mapping_invalid/);
});
