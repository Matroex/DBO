import test from 'node:test';
import assert from 'node:assert/strict';
import {weaponMaterials} from '../dist/domain/pvp-weapons.js';
import {jewelryCost} from '../dist/domain/pvp-jewelry.js';
import {quotePlanOperation,resolvePlanOperation,rollWeaponAverages} from '../src/inventory/plan-rules.mjs';
import {resolveStoredPlans,hasFixedAverages,validPair} from '../src/battle/stored-plans.mjs';
const ids=Object.keys(weaponMaterials);
test('38 distinct weapon recipes with PvP costs and permanent trios',()=>{
 assert.equal(ids.length,38);
 const recipes=new Set();
 for(const id of ids){
  assert.equal(new Set(weaponMaterials[id]).size,11);
  for(let n=5;n<=9;n++){
   const recipe=jewelryCost(id,n).slice(1).map(m=>m.id).sort().join('|');
   assert.ok(!recipes.has(recipe));recipes.add(recipe);
  }
  assert.deepEqual(jewelryCost(id,12).slice(1),jewelryCost(id,9).slice(1).map(m=>({...m,count:4})));
 }
});
test('universal weapons reserve two ordered rolls through adding and rerolling',()=>{
 const keys=['averageDamagePct','averageTechniqueDamagePct'];
 assert.equal(ids.filter(hasFixedAverages).length,8);
 for(const id of ids){
  const item={id,slot:'bron',attributes:{}};
  const fixed=hasFixedAverages(id);
  assert.equal(quotePlanOperation(item,'reinforcement-plans').count,fixed?2:0);
  if(!fixed)continue;
  item.attributes.plans=rollWeaponAverages(()=>0.5);
  for(let n=2;n<=4;n++){
   for(const sample of [0,.5,.99999]){
    item.attributes=resolvePlanOperation(item,'change-scroll',()=>sample).attributes;
    const r=resolveStoredPlans({},'bron',item.attributes,id);
    assert.deepEqual(r.planBonuses.slice(0,2).map(p=>p[0]),keys);
    assert.equal(r.planBonuses.length,n);
    assert.ok(validPair(r.averageDamagePct,r.averageTechniqueDamagePct));
   }
   if(n<4)item.attributes=resolvePlanOperation(item,'reinforcement-plans',()=>0).attributes;
  }
  assert.equal(quotePlanOperation(item,'reinforcement-plans'),null);
 }
});
