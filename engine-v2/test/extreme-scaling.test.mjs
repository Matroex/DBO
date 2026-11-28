import test from 'node:test';
import assert from 'node:assert/strict';
import {enhancedFlat,scaleItem} from '../dist/domain/item-scaling.js';
import {effectiveAttribute,modifiedVitals,pvmAttackRange} from '../dist/domain/attributes.js';
const rules={qualityMultipliers:[1,1.1,1.25,1.5,2],flatGrowth:1.5,percentTarget:5,percentTargetLevel:9,maxUpgrade:10};
test('maximum stored level saturates and unchanged growth terminates',()=>{
 assert.equal(enhancedFlat({...rules,flatGrowth:1},100,2147483647),100);
 assert.equal(enhancedFlat(rules,0,2147483647),0);
 assert.equal(enhancedFlat(rules,100,2147483647),Number.MAX_SAFE_INTEGER);
 assert.equal(scaleItem(rules,{critChance:1},0,2147483647,true,true,{},true).critChance,5);
});
test('large combined modifiers remain finite',()=>{
 const strength=effectiveAttribute(1e12,1.5,5,500,500,0,11);
 const attack=pvmAttackRange({attackPerStrength:.5,defensePerEndurance:.1,spiritAttackFactor:.5},strength,50,5,0,0,0,25,[{flat:Number.MAX_SAFE_INTEGER}]);
 assert.ok(Number.isFinite(attack.min)&&attack.min>1e12);
 const m={gearFlat:1e12,gmPlanFlat:0,skillFlat:1000,questFlat:-20,gearPct:20,guildPct:16,guildFlat:0};
 const v=modifiedVitals({baseHp:300,baseKi:500,hpPerEndurance:.1,kiPerIntelligence:.01},strength,strength,m,m,'pvm');
 assert.ok(Number.isFinite(v.maxHp)&&Number.isFinite(v.maxKi));
});
