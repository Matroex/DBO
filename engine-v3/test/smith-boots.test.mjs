import test from 'node:test';
import assert from 'node:assert/strict';
import {bootUtilities} from '../src/inventory/pvp-boots.mjs';
import {previewItem} from '../src/content/item-preview.mjs';
import {itemTooltipView} from '../src/inventory/item-view.mjs';
import {scaleItem} from '../dist/domain/item-scaling.js';

const scaling={qualityMultipliers:[1,1.1,1.25,1.5,2],maxUpgrade:10,flatGrowth:1.5,percentTarget:5,percentTargetLevel:9};
const id='pvp-70-buty';
const data={name:'Buty Kowalskie',category:'pvp',slot:'buty',stackable:false,qualityIds:['common','uncommon','rare','epic','legendary'],base:{upgradeChancePct:1},growth:{default:{perLevel:1}}};
test('Buty Kowalskie: kowal, statystyki, dymek i kreator stosują te same progi',async()=>{
 for(const [q,qualityId] of data.qualityIds.entries()){
  for(const [level,base] of [[0,1],[1,2],[9,10],[10,11],[11,11],[14,11],[15,11],[19,11],[20,12],[25,12],[29,12],[30,13],[100,20]]){
   const row={definition_id:id,quality_id:qualityId,upgrade_level:level,data,scaling};
   const expected=qualityId==='legendary'?Math.floor(base*1.6):Math.round(base*scaling.qualityMultipliers[q]*100)/100;
   const actual=await bootUtilities({query:async()=>({rows:[row]})},'hero','rev');
   assert.equal(actual.smith,expected);
   assert.equal(itemTooltipView({item_scaling:scaling},row,data).stats.upgradeChancePct,expected);
   assert.equal(previewItem([{kind:'combat_rules',id:'item_scaling',data:scaling}],{id,data,qualityId,level}).resolved.upgradeChancePct,expected);
  }
 }
});
test('Progi nie obejmują innych przedmiotów ani innych bonusów',()=>{
 const values=key=>scaleItem(scaling,{upgradeChancePct:1,defensePct:1},4,20,true,true,{},true,data.growth,key);
 assert.equal(values(id).defensePct,42);
 assert.equal(values('pvp-449-buty').upgradeChancePct,42);
});
