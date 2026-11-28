import test from 'node:test';
import assert from 'node:assert/strict';
import {scaleItem,isEndlessEquipment} from '../dist/domain/item-scaling.js';
const rules={qualityMultipliers:[1,1.1,1.25,1.5,2],flatGrowth:1.5,percentTarget:5,percentTargetLevel:9,maxUpgrade:10};
test('endgame scaling beyond +10',()=>{
 for(const id of ['royal-500-sword','earth-500-bron']){
  assert.equal(isEndlessEquipment(id),true);
  assert.ok(scaleItem(rules,{attack:10},0,11,true,true,{},isEndlessEquipment(id)).attack>scaleItem(rules,{attack:10},0,10,true,true).attack);
  assert.equal(scaleItem(rules,{attack:10},0,2147483647,true,true,{},true).attack,Number.MAX_SAFE_INTEGER);
 }
 assert.throws(()=>scaleItem(rules,{attack:10},0,11,true,true));
 assert.equal(isEndlessEquipment('earth-250-bron'),false);
});
