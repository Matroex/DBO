import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyExperienceRules,reconcileExperience,gainExperience} from '../dist/domain/progression.js';
test('unchanged curve preserves ordinary progression',()=>{
 assert.deepEqual(reconcileExperience(legacyExperienceRules,1,900n,200n),gainExperience(legacyExperienceRules,1,900n,200n));
});
test('lower threshold consumes existing XP before new XP',()=>{
 const r={...legacyExperienceRules,firstStep:100};
 assert.deepEqual(reconcileExperience(r,1,250n,10n),{level:2,experience:160n,accepted:10n});
});
test('new lower cap preserves stored level and XP',()=>{
 assert.deepEqual(reconcileExperience({...legacyExperienceRules,maxLevel:2},3,50n,100n),{level:3,experience:50n,accepted:0n});
});
