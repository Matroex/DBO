import test from 'node:test';
import assert from 'node:assert/strict';
import {scaleItem,reforgeInheritance,validateItemScalingRules,validateGrowth} from '../dist/domain/item-scaling.js';
const rules=validateItemScalingRules({flatGrowth:1.5,maxUpgrade:10,percentTarget:5,percentTargetLevel:9,qualityMultipliers:[1,1.1,1.25,1.5,2]});
test('percent bonuses grow to their own target on +9 and keep the global 5% default',()=>{
 const g={keys:{critChance:{target:10}}};
 assert.equal(scaleItem(rules,{critChance:1},0,9,true,true,{},false,g).critChance,10);
 assert.equal(scaleItem(rules,{critChance:1},0,4,true,true,{},false,g).critChance,5);
 assert.equal(scaleItem(rules,{critChance:1},0,9,true,true,{},false).critChance,5);
 assert.equal(scaleItem(rules,{allStatsPct:1},0,9,true,true,{},false,{default:{target:10}}).allStatsPct,10);
 // wartość odziedziczona jest skalowana razem z bazą do celu
 assert.equal(scaleItem(rules,{},0,9,true,true,{moveSpeedPct:5},false,{keys:{moveSpeedPct:{target:20}}}).moveSpeedPct,20);
});
test('perLevel grows without limit and from negative values, negative values without a rule stay fixed',()=>{
 const g={default:{perLevel:1}};
 assert.equal(scaleItem(rules,{expBonusPct:10},0,15,true,true,{},true,g).expBonusPct,25);
 assert.equal(scaleItem(rules,{moveSpeedPct:-10},0,4,true,true,{},true,g).moveSpeedPct,-6);
 assert.equal(scaleItem(rules,{moveSpeedPct:-10},0,10,true,true,{},true,g).moveSpeedPct,0);
 assert.equal(scaleItem(rules,{moveSpeedPct:-10},0,9,true,true,{},false).moveSpeedPct,-10);
});
test('from the 250 set on only percent bonuses are inherited, halved',()=>{
 const resolved={attack:100,defense:50,attackSpeedPct:20,critChance:10};
 assert.deepEqual(reforgeInheritance(resolved,.5,true),{attackSpeedPct:10,critChance:5});
 assert.deepEqual(reforgeInheritance(resolved,.5,false),{attack:50,defense:25,attackSpeedPct:10,critChance:5});
});
test('growth rules are validated',()=>{
 assert.deepEqual(validateGrowth({default:{target:10},keys:{critChance:{target:15}}}),{default:{target:10},keys:{critChance:{target:15}}});
 for(const bad of [{keys:{x:{target:1,perLevel:1}}},{default:{target:-1}},{nope:1},{keys:{'1x':{target:5}}},[]])assert.throws(()=>validateGrowth(bad),/invalid_content_definition/);
});
