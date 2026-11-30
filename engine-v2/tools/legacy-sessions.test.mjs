import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyTraining,legacyUpgradeSlot,reviewLegacyZen,sessionKeys as k} from '../tools/legacy-sessions.mjs';
const now=Date.parse('2026-11-30T12:00:00Z'),hour=3600000;
const t={attribute:'Siła',hours:2,levelAtStart:15,reward:26,startedAt:now-hour,endsAt:now+hour};
test('running and finished training retains reward and absolute timestamps',()=>{
 for(const shift of [0,-2*hour]){
  const session={...t,startedAt:t.startedAt+shift,endsAt:t.endsAt+shift};
  assert.deepEqual(legacyTraining({[k.training]:JSON.stringify({body:session})},15,{now}),{startsAt:new Date(session.startedAt).toISOString(),endsAt:new Date(session.endsAt).toISOString(),parameters:{attribute:'strength',hours:2,reward:26,levelAtStart:15}});
 }
 assert.equal(legacyTraining({[k.training]:'{}'},15,{now}),null);
});
test('ambiguous pending training or malformed data requires review',()=>{
 for(const body of [{...t,reward:0},{...t,endsAt:now},{...t,attribute:'KI'},{...t,startedAt:now+hour,endsAt:now+3*hour}])assert.throws(()=>legacyTraining({[k.training]:JSON.stringify({body})},15,{now}),/legacy_training_mapping_invalid/);
 assert.throws(()=>legacyTraining({[k.training]:JSON.stringify({body:t,soul:{...t,attribute:'KI'}})},15,{now}),/legacy_training_multiple_unclaimed/);
});
test('upgrade slot validates position and expired effects are safe to ignore',()=>{
 assert.deepEqual(legacyUpgradeSlot({[k.upgradeSlot]:'{"ref":"sword~3","position":{"page":2,"cell":4}}'}),{ref:'sword~3',position:{page:2,cell:4}});
 assert.throws(()=>legacyUpgradeSlot({[k.upgradeSlot]:'{"ref":"sword","position":{"page":-1,"cell":4}}'}),/legacy_upgrade_slot_invalid/);
 assert.doesNotThrow(()=>reviewLegacyZen({[k.zenEffects]:JSON.stringify({green:now-1,purple:now})},{now}));
 assert.deepEqual(reviewLegacyZen({[k.zenEffects]:JSON.stringify({green:now+1,purple:now+3600000})},{now}),{green:now+1,purple:now+3600000});
 assert.throws(()=>reviewLegacyZen({[k.zenEffects]:JSON.stringify({green:now+600001})},{now}),/legacy_zen_effect_invalid/);
});
