import test from 'node:test';
import assert from 'node:assert/strict';
import {scaleItem,reforgeInheritance} from '../dist/domain/item-scaling.js';
import {resolveStoredPlans,planBonusCatalog} from '../src/battle/stored-plans.mjs';
const rules={qualityMultipliers:[1,1.1,1.25,1.5,2],flatGrowth:1.5,percentTarget:5,percentTargetLevel:9,maxUpgrade:10};
test('plans and reinforcement are added after inherited base and quality scaling',()=>{
 const base=scaleItem(rules,{attack:100,critChance:1},4,1,true,true,{attack:20});
 assert.equal(base.attack,360);
 const item=resolveStoredPlans(base,'bron',{reinforced:true,plans:[['critChance',5],['attackPair',20,10]]});
 assert.equal(item.attack,360);assert.equal(item.critChance,7);assert.equal(item.allStats,5);
 assert.equal(item.planAttackPvm,20);assert.equal(item.planAttackPvp,10);
 assert.deepEqual(reforgeInheritance(base),{attack:180,critChance:1});
});
test('reinforcement consumes one of four bonus slots and duplicates are ignored',()=>{
 const item=resolveStoredPlans({},'bron',{reinforced:true,plans:[['critChance',2],['critChance',3],['critDamage',4],['attackSpeedPct',5],['allStatsPct',6]]});
 assert.equal(item.planBonuses.length,3);assert.equal(item.critChance,2);assert.equal(item.allStatsPct,undefined);
});
test('legacy race bonus rolls exclude Saiyan and retain earthling',()=>{
 const item=resolveStoredPlans({},'bron',{plans:[['raceDamage_saiyan',5],['raceDamage_earthling',5]]});
 assert.equal(item.raceDamage_saiyan,undefined);assert.equal(item.raceDamage_earthling,5);
});
test('essence signed average pair retains both values and rejects invalid combinations',()=>{
 const item=resolveStoredPlans({},'esencja',{plans:[['averageDamagePct',-30],['averageTechniqueDamagePct',60]]});
 assert.equal(item.averageDamagePct,-30);assert.equal(item.averageTechniqueDamagePct,60);
 assert.equal(resolveStoredPlans({},'esencja',{plans:[['averageDamagePct',60],['averageTechniqueDamagePct',60]]}).planBonuses.length,0);
});

test('editor catalog exposes Polish labels for attributes and race bonuses without changing ranges',()=>{
 const c=planBonusCatalog();
 assert.deepEqual(c.strengthPct,{label:'Siła',min:1,max:10,scale:1});
 assert.equal(c.raceReduction_frostDemon.label,'Redukcja obrażeń od Demona Mrozu');
 assert.deepEqual(c.fixed_raceDamage_earthling,{label:'Obrażenia przeciwko Ziemianinowi',min:1,max:1,scale:1});
 for(const [key,value] of Object.entries(c))assert.notEqual(value.label,key);
});
