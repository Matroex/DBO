import test from 'node:test';
import assert from 'node:assert/strict';
import {passiveSkillBonuses,legacyPassiveRules,validatePassiveRules} from '../src/battle/passive-skills.mjs';
test('passive thresholds match legacy',()=>{
 assert.equal(passiveSkillBonuses({medytacja:5}).attack,0);
 const b=passiveSkillBonuses({medytacja:6,mistrz:6,ki:6,postawa:6,wszystko:6,pogromca:6});
 assert.deepEqual([b.stats,b.attack,b.critDamage,b.techCritDamage,b.techniqueAttack,b.techCritChance,b.hp,b.defense,b.doubleBossDrop,b.mobGold,b.mobExp,b.doublePvmExp],[300,5,.6,.5,60,.5,600,20,3,10,60,1]);
 assert.equal(passiveSkillBonuses({medytacja:99}).stats,500);
});

test('editable passive bonuses keep rank gates and smith rules intact',()=>{
 const b=passiveSkillBonuses({medytacja:6,trening:6,kowalstwo:6},{...legacyPassiveRules,stats:100,attack:8,trainingBase:2});
 assert.equal(b.stats,600);assert.equal(b.attack,8);assert.equal(b.trainingBase,12);assert.equal(b.upgrade,6);assert.equal(b.materialDiscount,1);
 assert.throws(()=>validatePassiveRules({...legacyPassiveRules,hp:-1}),/invalid_content_definition/);
});

test('smith skill coefficients are separate from ranks and old content remains compatible',()=>{
 const old={...legacyPassiveRules};for(const k of ['upgrade','quality','materialDiscount','addBonus'])delete old[k];
 assert.equal(passiveSkillBonuses({kowalstwo:6},old).upgrade,6);
 const b=passiveSkillBonuses({kowalstwo:6,kowalstwo2:7},{...legacyPassiveRules,upgrade:2,quality:3,materialDiscount:2});
 assert.equal(b.upgrade,12);assert.equal(b.quality,21);assert.equal(b.materialDiscount,2);
 assert.throws(()=>validatePassiveRules({...legacyPassiveRules,materialDiscount:.5}),/invalid_content_definition/);
});