import test from 'node:test';
import assert from 'node:assert/strict';
import {canUseOnItem,storedMarks,markTypes,markItemId,parseMarkItem,markCleanerId,markSiphonId} from '../src/client/marks.mjs';
import {validateMarkRules,rollMarkFromBag} from '../src/content/mark-rules.mjs';
import {markStats} from '../src/inventory/marks.mjs';
import {isBound} from '../src/inventory/repository.mjs';
import {parseMarkTrade} from '../src/character/mark-trader.mjs';

const rules={keepers:[{id:'mistrz-znakow',name:'Mistrz',greeting:'Cześć'}],percents:[2,3,4,6,8,10],levelWeights:[40,25,15,10,6,4],
 typeWeights:Object.fromEntries(Object.keys(markTypes).map(k=>[k,10])),bagRemnants:100,cleanerPrice:5,siphonPrice:7};
const sword={slot:'bron',stackable:false},armour={slot:'zbroja',stackable:false};

test('a mark fits only its slot, once per type, in three slots',()=>{
 assert.equal(canUseOnItem('mark-zolw-0',sword,[]),true);
 assert.equal(canUseOnItem('mark-zolw-0',armour,[]),false);
 assert.equal(canUseOnItem('mark-sila-0',{slot:'pas',stackable:false},[]),true);
 assert.equal(canUseOnItem('mark-sila-0',{slot:'rekawice',stackable:false},[]),false);
 assert.equal(canUseOnItem('mark-zolw-5',sword,[{type:'zolw',level:0}]),false);
 assert.equal(canUseOnItem('mark-zolw-0',sword,[{broken:true},{broken:true},{type:'kruk',level:0}]),false);
 assert.equal(canUseOnItem('mark-zolw-0',sword,[{broken:true},{broken:true}]),true);
 assert.equal(canUseOnItem(markCleanerId,sword,[{type:'zolw',level:0}]),false);
 assert.equal(canUseOnItem(markCleanerId,sword,[{broken:true}]),true);
 assert.equal(canUseOnItem(markSiphonId,sword,[{broken:true}]),false);
 assert.equal(canUseOnItem('szczatki-znakow',sword,[]),false);
 assert.deepEqual(parseMarkItem(markItemId('ostateczna-ochrona',5)),{type:'ostateczna-ochrona',level:5});
 assert.equal(parseMarkItem('znak-sily'),null);
});
test('stored marks ignore junk and give percentages of the level',()=>{
 const attributes={marks:[{type:'aniol',level:5},{broken:true},{type:'constructor',level:0},{type:'ochrona',level:9},null]};
 assert.equal(storedMarks(attributes).length,2);
 const [stats]=markStats(rules,attributes);
 assert.equal(stats.raceReduction_majin,10);assert.equal(Object.keys(stats).length,5);
 assert.equal(isBound({marks:[{type:'sila',level:0,dragonBound:true}]}),true);
 assert.equal(isBound({marks:[{type:'sila',level:0}]}),false);
});
test('bag odds and rules validation',()=>{
 assert.deepEqual(rollMarkFromBag(rules,()=>0),{type:'zolw',level:0});
 assert.deepEqual(rollMarkFromBag(rules,n=>n-1),{type:'ostateczna-ochrona',level:5});
 assert.ok(validateMarkRules(rules));
 for(const bad of [{...rules,percents:[1]},{...rules,levelWeights:[0,0,0,0,0,0]},{...rules,typeWeights:{nic:1}},{...rules,bagRemnants:0},{...rules,extra:1}])
  assert.throws(()=>validateMarkRules(bad),/invalid_mark_rules/);
});
test('NPC requests are validated',()=>{
 const operationId='11111111-2222-3333-4444-555555555555';
 assert.ok(parseMarkTrade('exchange',{quantity:1,cost:100,operationId}));
 assert.equal(parseMarkTrade('exchange',{quantity:0,cost:100,operationId}),null);
 assert.ok(parseMarkTrade('buy',{quantity:1,price:5,itemId:markCleanerId,operationId}));
 assert.equal(parseMarkTrade('buy',{quantity:1,price:5,itemId:'sakwa-znakow',operationId}),null);
});
