import test from 'node:test';
import assert from 'node:assert/strict';
import {questUpgradeDestination,applyQuestUpgrade,listQuestUpgradeItems} from '../src/content/quest-upgrade.mjs';
const sword={id:'sword',slot:'bron',stackable:false};
const step=(p)=>({requirement:'upgrade',count:1,target:'sword',upgradeFrom:2,upgradeTo:4,upgradePolicy:p});
test('absolute quest upgrades only improve permitted equipment',()=>{
 const s=step({selection:'any',mode:'absolute',value:9,slots:['bron']});
 assert.equal(questUpgradeDestination(s,sword,2),9);
 assert.equal(questUpgradeDestination(s,sword,9),null);
 assert.equal(questUpgradeDestination(s,{...sword,slot:'pas'},2),null);
 assert.equal(questUpgradeDestination(s,{...sword,stackable:true},2),null);
});
test('relative upgrades clamp at +10 and reject maximum level',()=>{
 const s=step({selection:'specific',mode:'relative',value:3});
 assert.equal(questUpgradeDestination(s,sword,8),10);
 assert.equal(questUpgradeDestination(s,sword,10),null);
 assert.equal(questUpgradeDestination(s,{...sword,id:'other'},2),null);
});
test('exact upgrades require matching item and starting level',()=>{
 assert.equal(questUpgradeDestination(step(undefined),sword,2),4);
 assert.equal(questUpgradeDestination(step(undefined),sword,3),null);
 assert.equal(questUpgradeDestination(step({selection:'any',mode:'exact',slots:['bron']}),sword,2),null);
});
test('reward mutation only changes enhancement on selected owned inventory instance',async()=>{
 const id='11111111-1111-4111-8111-111111111111',calls=[];
 const c={query:async(sql,args)=>{calls.push({sql,args});return {rows:[{id,definition_id:'sword',upgrade_level:2,data:sword}]};}};
 assert.deepEqual(await applyQuestUpgrade(c,{characterId:'hero',revisionId:'rev',step:step(undefined),itemId:id}),{itemId:id,from:2,to:4});
 assert.match(calls[0].sql,/i.character_id=\$1 AND i.id=\$2 AND i.bag_slot IS NOT NULL/);
 const writes=calls.filter(q=>!q.sql.startsWith('SELECT'));
 assert.deepEqual(writes.map(q=>q.sql),['UPDATE inventory_items SET upgrade_level=$3 WHERE character_id=$1 AND id=$2']);
 assert.deepEqual(writes[0].args,['hero',id,4]);
});
test('candidate listing excludes nonmatching and already upgraded items',async()=>{
 const c={query:async()=>({rows:[{id:'a',definition_id:'sword',upgrade_level:2,quality_id:'common',bag_slot:0,data:sword},{id:'b',definition_id:'sword',upgrade_level:4,data:sword},{id:'c',definition_id:'other',upgrade_level:2,data:sword}]})};
 assert.deepEqual(await listQuestUpgradeItems(c,{characterId:'hero',revisionId:'rev',step:step(undefined)}),[{id:'a',name:'sword',from:2,to:4,qualityId:'common',bagSlot:0}]);
});
