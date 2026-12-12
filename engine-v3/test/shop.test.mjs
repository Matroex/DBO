import test from 'node:test';
import assert from 'node:assert/strict';
import {validateShopRules,salePrice,emptyShopRules} from '../src/content/shop-rules.mjs';
import {parseTrade} from '../src/character/shop.mjs';
import {tradersInRange,worldInteraction} from '../src/client/movement-input.mjs';

const rules={traders:[{id:'h-1',name:'Handlarz',greeting:'',stock:[{itemId:'bean',price:10}]}],sale:{stone:{sellable:false,price:0},bean:{sellable:true,price:3}}};

test('shop rules accept a trader and reject bad prices and duplicates',()=>{
 assert.deepEqual(validateShopRules(rules),rules);
 assert.deepEqual(validateShopRules(emptyShopRules()),emptyShopRules());
 for(const stock of [[{itemId:'bean',price:0}],[{itemId:'bean',price:1.5}],[{itemId:'bean',price:1},{itemId:'bean',price:2}]])
  assert.throws(()=>validateShopRules({traders:[{...rules.traders[0],stock}],sale:{}}),/invalid_shop_rules/);
 assert.throws(()=>validateShopRules({traders:[rules.traders[0],rules.traders[0]],sale:{}}),/invalid_shop_rules/);
});

test('creator setting overrides the sale price of the item',()=>{
 assert.equal(salePrice(rules,'bean',{sell:50}),3);
 assert.equal(salePrice(rules,'stone',{sell:50}),null);
 assert.equal(salePrice(rules,'sword',{sell:50}),50);
 assert.equal(salePrice(rules,'sword',{sell:50,sellable:false}),null);
 assert.equal(salePrice(rules,'sword',undefined),null);
});

test('trade requests are limited to 1000 pieces and unique bag items',()=>{
 const operationId='00000000-0000-4000-8000-000000000001',itemId='00000000-0000-4000-8000-000000000002';
 assert.ok(parseTrade('buy',{itemId:'bean',quantity:1000,price:10,operationId}));
 for(const quantity of [0,1001,1.5,'2'])assert.equal(parseTrade('buy',{itemId:'bean',quantity,price:10,operationId}),null);
 assert.ok(parseTrade('sell',{itemIds:[itemId],total:'30',operationId}));
 assert.equal(parseTrade('sell',{itemIds:[itemId,itemId],total:'30',operationId}),null);
 assert.equal(parseTrade('sell',{itemIds:[],total:'0',operationId}),null);
});

test('a nearby trader is offered before the quest of the same NPC',()=>{
 const world={position:{mapId:'m',x:100,y:100},map:{id:'m',markers:[{kind:'npc',x:120,y:100,traderId:'h-1'},{kind:'npc',x:400,y:100,traderId:'h-2'}]}};
 const traders=tradersInRange(world);
 assert.deepEqual(traders.map(t=>t.traderId),['h-1']);
 assert.equal(worldInteraction({traders,quests:[{questId:'q'}]}).kind,'trader');
});
