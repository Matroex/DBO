import test from 'node:test';
import assert from 'node:assert/strict';
import {passiveSkillBonuses} from '../src/battle/passive-skills.mjs';
test('passive thresholds match legacy',()=>{
 assert.equal(passiveSkillBonuses({medytacja:5}).attack,0);
 const b=passiveSkillBonuses({medytacja:6,mistrz:6,ki:6,postawa:6,wszystko:6,pogromca:6});
 assert.deepEqual([b.stats,b.attack,b.critDamage,b.techCritDamage,b.techniqueAttack,b.techCritChance,b.hp,b.defense,b.doubleBossDrop,b.mobGold,b.mobExp,b.doublePvmExp],[300,5,.6,.5,60,.5,600,20,3,10,60,1]);
 assert.equal(passiveSkillBonuses({medytacja:99}).stats,500);
});
