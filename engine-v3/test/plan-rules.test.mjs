import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultPlanConfig,quotePlanOperation,resolvePlanOperation} from '../src/inventory/plan-rules.mjs';
import {validPair,resolveStoredPlans} from '../src/battle/stored-plans.mjs';
const rolls=[['critChance',2,0],['critDamage',3,0],['attackSpeedPct',4,0],['attackValuePct',5,0]];
const sword=(count,reinforced=false)=>({id:'sword',slot:'bron',attributes:{plans:rolls.slice(0,count),reinforced,inheritance:{attack:20}}});
test('legacy chances and four-slot cap',()=>{
 for(const [n,chance] of [100,80,70,50].entries())assert.equal(quotePlanOperation(sword(n),'reinforcement-plans').chance,chance);
 assert.equal(quotePlanOperation(sword(4),'reinforcement-plans'),null);
 assert.equal(quotePlanOperation(sword(3,true),'reinforcement-plans'),null);
});
test('failed roll preserves attributes; successful roll adds unique bonus',()=>{
 const item=sword(1);
 assert.deepEqual(resolvePlanOperation(item,'reinforcement-plans',()=>.8),{success:false,attributes:item.attributes});
 const result=resolvePlanOperation(item,'reinforcement-plans',()=>0);
 assert.equal(result.success,true);
 assert.equal(result.attributes.plans.length,2);
 assert.equal(new Set(result.attributes.plans.map(r=>r[0])).size,2);
 assert.deepEqual(result.attributes.inheritance,{attack:20});
 assert.equal(item.attributes.plans.length,1);
});
test('reroll replaces reinforcement slot without losing inherited stats',()=>{
 const item=sword(2,true),result=resolvePlanOperation(item,'change-scroll',()=>0);
 assert.equal(result.attributes.reinforced,false);
 assert.equal(result.attributes.plans.length,3);
 assert.equal(new Set(result.attributes.plans.map(r=>r[0])).size,3);
 assert.deepEqual(result.attributes.inheritance,item.attributes.inheritance);
});
test('chips and plans cannot be used on wrong categories',()=>{
 const chi={id:'smith-chi-1',slot:'chi',attributes:{}};
 assert.equal(quotePlanOperation(chi,'reinforcement-plans'),null);
 assert.equal(quotePlanOperation(sword(0),'addition-chip'),null);
 assert.equal(quotePlanOperation(chi,'addition-chip').chance,100);
 assert.equal(quotePlanOperation({...chi,id:'unknown'},'addition-chip'),null);
});
test('essence reroll may generate valid paired averages using two slots',()=>{
 const item={id:'essence',slot:'esencja',attributes:{plans:[['strengthPct',2,0],['speedPct',3,0]]}};
 const result=resolvePlanOperation(item,'updating-chip',()=>.999);
 const values=Object.fromEntries(result.attributes.plans.map(([k,v])=>[k,v]));
 assert.equal(result.attributes.plans.length,2);
 assert.ok(validPair(values.averageDamagePct,values.averageTechniqueDamagePct));
 assert.equal(resolveStoredPlans({},'esencja',result.attributes).planBonuses.length,2);
});

test('essence reroll counts the paired average bonuses in edited pools',()=>{
 const config=defaultPlanConfig();config.chips.esencja=['strengthPct'];
 const item={id:'essence',slot:'esencja',attributes:{plans:[['strengthPct',2,0],['speedPct',3,0],['critDamage',4,0]]}};
 assert.equal(quotePlanOperation(item,'updating-chip',config).pool.length,3);
 const result=resolvePlanOperation(item,'updating-chip',()=>.999,config);
 assert.equal(result.attributes.plans.length,3);
 assert.equal(resolveStoredPlans({},'esencja',result.attributes).planBonuses.length,3);
});

test('edited essence pools never produce incomplete average pairs or impossible rolls',()=>{
 for(let size=0;size<=4;size++){
  const config=defaultPlanConfig();config.chips.esencja=config.chips.esencja.slice(0,size);
  for(let count=0;count<=4;count++){
   const item={id:'essence',slot:'esencja',attributes:{plans:[['strengthPct',2,0],['speedPct',3,0],['critDamage',4,0],['armorPenetration',5,0]].slice(0,count)}};
   const q=quotePlanOperation(item,'updating-chip',config);
   assert.equal(Boolean(q),size>0&&count>0&&count<=size+2);
   if(!q)continue;
   for(const sample of [0,.1,.5,.9,.999]){
    const result=resolvePlanOperation(item,'updating-chip',()=>sample,config);
    const accepted=resolveStoredPlans({},'esencja',result.attributes).planBonuses;
    assert.equal(accepted.length,count);
    const values=Object.fromEntries(accepted.map(([k,v])=>[k,v]));
    assert.equal(Object.hasOwn(values,'averageDamagePct'),Object.hasOwn(values,'averageTechniqueDamagePct'));
    if(Object.hasOwn(values,'averageDamagePct'))assert.ok(validPair(values.averageDamagePct,values.averageTechniqueDamagePct));
   }
  }
 }
});

test('PvP and lost scroll pools can be overridden in the creator',async()=>{
 const {validatePlanConfig}=await import('../src/inventory/plan-rules.mjs');
 const config=validatePlanConfig({...defaultPlanConfig(),pvp:{opaska:[['hp',7,7]]},lost:[{key:'mobExpPct',min:3,max:3,pvmOnly:false}]});
 const item={id:'x',slot:'opaska',category:'pvp',attributes:{}};
 assert.deepEqual(quotePlanOperation(item,'reinforcement-plans',config).pool,['hp']);
 const added=resolvePlanOperation(item,'lost-enhancement-scroll',()=>0,config);
 assert.equal(added.attributes.lost[0][0],'mobExpPct');
 // Bonus spoza domyślnej puli działa i nie znika po usunięciu z puli.
 const {resolveStoredPlans}=await import('../src/battle/stored-plans.mjs');
 assert.equal(resolveStoredPlans({},'opaska',added.attributes).lostBonuses[0][0],'mobExpPct');
 assert.throws(()=>validatePlanConfig({...defaultPlanConfig(),pvp:{opaska:[['nope',1,2]]}}));
 assert.throws(()=>validatePlanConfig({...defaultPlanConfig(),lost:[{key:'hp',min:5,max:1,pvmOnly:false}]}));
});
