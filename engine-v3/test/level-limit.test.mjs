import test from 'node:test';
import assert from 'node:assert/strict';
import {requiredExperience,validateExperienceRules,gainExperience,mobPenaltyExperience,legacyExperienceRules} from '../dist/domain/progression.js';
import {compactNumber,displayNumber} from '../src/client/display-number.mjs';

const r=validateExperienceRules({...legacyExperienceRules,maxLevel:1000000,exponentialGrowth:1.001,mobPenaltyLevel:200,mobPenaltyMultiplier:0.5});

test('curve around level 200 and 0.1% growth above it',()=>{
 for(const [level,xp] of [[199,645000],[200,650000],[201,650650],[202,651301]])assert.equal(requiredExperience(r,level),BigInt(xp));
});
test('level near 1 000 000 counts and levels up',()=>{
 const need=requiredExperience(r,999999);
 assert.equal(need.toString().length,440);
 assert.ok(need>requiredExperience(r,999998));
 assert.deepEqual(gainExperience(r,999999,need-1n,5n),{level:1000000,experience:0n,accepted:1n});
 assert.equal(requiredExperience(r,1000000),0n);
});
test('the curve has no jumps where it stops fitting in a number',()=>{
 let previous=requiredExperience(r,22000);
 for(let l=22001;l<23600;l++){const next=requiredExperience(r,l),ratio=Number(next*1000000n/previous);assert.ok(ratio>=1000999&&ratio<=1001001,'level '+l);previous=next;}
});
test('publishing 1 000 000 levels does not walk every level',()=>{
 const started=performance.now();
 validateExperienceRules(r);
 assert.ok(performance.now()-started<50);
});
test('curve that does not fit the columns or the level limit is refused',()=>{
 assert.throws(()=>validateExperienceRules({...r,exponentialGrowth:1.05}),/threshold/);
 assert.throws(()=>validateExperienceRules({...r,maxLevel:1000001}));
 assert.throws(()=>validateExperienceRules({...r,thirdStep:Number.MAX_SAFE_INTEGER}));
});
test('mob and boss EXP is halved from level 200',()=>{
 assert.equal(mobPenaltyExperience(r,199,1000n),1000n);
 assert.equal(mobPenaltyExperience(r,200,1000n),500n);
 assert.equal(mobPenaltyExperience(r,500,1n),1n);
 assert.equal(mobPenaltyExperience(legacyExperienceRules,300,1000n),1000n);
 assert.equal(mobPenaltyExperience(r,300,0n),0n);
});
test('huge EXP is shortened',()=>{
 const need=requiredExperience(r,999999),text=need.toString();
 assert.equal(compactNumber(need),text[0]+','+text.slice(1,3).replace(/0+$/,'')+'e439');
 assert.equal(compactNumber(text),compactNumber(need));
 assert.equal(displayNumber(text),compactNumber(need));
 assert.equal(displayNumber('1'+'0'.repeat(30)),'1e30');
});
