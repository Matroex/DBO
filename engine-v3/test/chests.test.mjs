import test from 'node:test';
import assert from 'node:assert/strict';
import {validateChestRules,rollChestDrops,drawFromPool,chestReferenceIssues} from '../src/content/chest-rules.mjs';

const chest=(n,extra={})=>({chestId:'chest-'+n,keyId:'key-'+n,chestChancePct:0.18,keyChancePct:0.1,pool:[{itemId:'a',quantity:1,weight:3},{itemId:'b',quantity:2,weight:1}],...extra});

test('chest rules reject shared keys, duplicate rows and bad weights',()=>{
 assert.ok(validateChestRules({chests:[chest(1),chest(2)]}));
 for(const bad of [
  [chest(1),chest(2,{keyId:'key-1'})],
  [chest(1,{keyId:'chest-1'})],
  [chest(1,{pool:[]})],
  [chest(1,{pool:[{itemId:'a',quantity:1,weight:0}]})],
  [chest(1,{pool:[{itemId:'a',quantity:1,weight:1},{itemId:'a',quantity:1,weight:1}]})],
  [chest(1,{chestChancePct:101})]
 ])assert.throws(()=>validateChestRules({chests:bad}),/invalid_content_definition/);
 const items=new Map([['chest-1',{}],['key-1',{}],['a',{qualityIds:['common']}]]);
 assert.deepEqual(chestReferenceIssues({chests:[chest(1)]},items),[{code:'missing_chest_reward',target:'b'}]);
});

test('hidden chest drop is raised only by the radar percent and draws follow weights',()=>{
 const rules={chests:[chest(1)]},roll=()=>0.0019;
 assert.deepEqual(rollChestDrops(rules,0,roll),[]);
 assert.deepEqual(rollChestDrops(rules,100,roll).map(x=>x.itemId),['chest-1','key-1']);
 assert.deepEqual(rollChestDrops(null,100,roll),[]);
 assert.deepEqual([0,2,3].map(n=>drawFromPool(chest(1).pool,()=>n).itemId),['a','a','b']);
});
