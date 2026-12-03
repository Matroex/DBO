import test from 'node:test';
import assert from 'node:assert/strict';
import {previewItem} from '../src/content/item-preview.mjs';
const definitions=[{kind:'combat_rules',id:'item_scaling',data:{qualityMultipliers:[1,1.1,1.25,1.5,2],flatGrowth:1.5,percentTarget:5,percentTargetLevel:9,maxUpgrade:10}}];
test('preview uses canonical quality multipliers even when earlier tiers are unavailable',()=>{
 const data={name:'Test',slot:'bron',stackable:false,qualityIds:['rare','epic','legendary'],base:{attack:100}};
 for(const [qualityId,attack] of [['rare',125],['epic',150],['legendary',200]]){
  assert.equal(previewItem(definitions,{id:'test',data,qualityId,level:0}).resolved.attack,attack);
 }
});

test('stackable items cannot be previewed as upgraded equipment',()=>{
 const data={name:'Test',slot:'bron',stackable:true,qualityIds:['common','epic'],base:{attack:100}};
 assert.equal(previewItem(definitions,{id:'test',data,qualityId:'epic',level:0}).resolved.attack,100);
 assert.throws(()=>previewItem(definitions,{id:'test',data,qualityId:'epic',level:1}),/invalid_content_definition/);
});
