import test from 'node:test';
import assert from 'node:assert/strict';
import {experienceProgress,requiredExperience,legacyExperienceRules as r} from '../dist/domain/progression.js';
test('legacy level thresholds',()=>{for(const [level,xp] of [[1,1000],[50,50000],[51,52000],[100,150000],[101,155000],[200,650000],[201,682500],[500,0]])assert.equal(requiredExperience(r,level),BigInt(xp));});
test('invalid level rejected',()=>assert.throws(()=>requiredExperience(r,0)));

test('progress view uses exact integer XP and preserves banked XP after curve changes',()=>{
 assert.deepEqual(experienceProgress(r,1,750n),{required:'1000',remaining:'250',maxLevel:500,capped:false,pendingLevelUp:false});
 assert.equal(experienceProgress(r,1,1200n).pendingLevelUp,true);
 assert.equal(experienceProgress(r,1,1200n).remaining,'0');
 assert.equal(experienceProgress(r,501,100n).capped,true);
 assert.throws(()=>experienceProgress(r,1,-1n));
 const custom={...r,firstStep:2000};
 assert.equal(experienceProgress(custom,1,750n).remaining,'1250');
});
