import test from 'node:test';
import assert from 'node:assert/strict';
import {lootCount} from '../src/battle/group-boss.mjs';
import {validateGroupBosses,groupBossDefaults,groupBossStats} from '../src/content/world-boss-rules.mjs';

test('loot pool is split by damage share, one item from 1% up',()=>{
 assert.equal(lootCount(100,500,1000),50);
 assert.equal(lootCount(100,333,1000),33);
 assert.equal(lootCount(20,10,1000),1);
 assert.equal(lootCount(20,9,1000),0);
 assert.equal(lootCount(100,0,0),0);
});
test('group boss creator rules reject broken values',()=>{
 const boss={...groupBossDefaults,id:'x',name:'X',image:'assets/ui/moby/x.webp',stats:{...Object.fromEntries(groupBossStats.map(k=>[k,0])),hp:100},maps:[],loot:[{itemId:'a',weight:1,quantity:1}]};
 validateGroupBosses({bosses:[]});validateGroupBosses({bosses:[boss]});
 for(const broken of [{roundSeconds:1},{pool:0},{standHours:0},{stats:{...boss.stats,hp:0}},{loot:[{itemId:'a',weight:0,quantity:1}]}])
  assert.throws(()=>validateGroupBosses({bosses:[{...boss,...broken}]}));
 assert.throws(()=>validateGroupBosses({bosses:[boss,boss]}));
});
