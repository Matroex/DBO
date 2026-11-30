import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLegacyImportPlan,importLegacyTestAccount} from '../tools/import-legacy-test-account.mjs';
const definitions=[
 {kind:'combat_rules',id:'item_scaling',data:{qualityMultipliers:[1,1.1,1.25,1.5,2],flatGrowth:1.5,percentTarget:5,percentTargetLevel:9,maxUpgrade:10}},
 {kind:'item',id:'sword',data:{slot:'bron',stackable:false,qualityIds:['common','rare'],defaultQualityId:'rare'}},
 {kind:'item',id:'material',data:{slot:'materiał',stackable:true,qualityIds:['common']}}
];
const bundle=()=>({format:'dboidle-test-export-v1',catalog:[],accounts:[{login:'legacy',characters:[{character:{id:'old',name:'Tester',race:'Saiyan',level:1,stats:{strength:4,speed:5,endurance:6,intelligence:2,ki:2}},save:{'dboidle_inventory_v1_':'["sword~2~q2","material","material"]','dboidle_inventory_positions_v1_':JSON.stringify({items:['sword~2~q2','material','material'],positions:[{page:2,cell:5},{page:0,cell:3},null]}),'dboidle_gold_v1_':'99999999999999999999'}}]}]});
test('import plan preserves enhanced quality, bag positions, stack counts and exact money',()=>{
 const [p]=buildLegacyImportPlan(bundle(),definitions,'legacy');
 assert.deepEqual(p.items.map(x=>[x.definitionId,x.qualityId,x.level,x.quantity,x.bagSlot]),[['sword','rare',2,1,125],['material','common',0,2,3]]);
 assert.equal(p.wallets.gold,'99999999999999999999');
});
test('import refuses unmapped progression instead of silently losing data',()=>{
 const b=bundle();b.accounts[0].characters[0].save.dboidle_craft_pending_v1_='{}';
 assert.throws(()=>buildLegacyImportPlan(b,definitions,'legacy'),/legacy_import_review_required/);
});
test('import cannot write to a normal game database',async()=>{
 const calls=[];const client={query:async(sql)=>{calls.push(sql);return {rows:[{name:'dboidle'}]};},release(){}};
 await assert.rejects(importLegacyTestAccount({connect:async()=>client},{bundle:bundle(),legacyLogin:'legacy',accountId:'x'}),/legacy_import_requires_disposable_database/);
 assert.deepEqual(calls,['BEGIN','SELECT current_database() AS name','ROLLBACK']);
});

test('import plan keeps exact world coordinates and combat preferences',()=>{
 const b=bundle(),save=b.accounts[0].characters[0].save;
 save.dboidle_world_v1_=JSON.stringify({location:'forest',x:23.5,y:20,dir:'left'});
 save.dboidle_pve_settings_v1_=JSON.stringify({red:true,redAt:55,blue:false,blueAt:30,green:true,greenMinutes:20,techniques:[]});
 const maps=[{id:'forest',geometry:{width:100,height:100,blocked:[]}}];
 const [p]=buildLegacyImportPlan(b,definitions,'legacy',{maps});
 assert.deepEqual(p.world.position,{mapId:'forest',x:23.5,y:20});
 assert.deepEqual(p.world.settings,{waveEnabled:false,beans:{red:true,redAt:55,blue:false,blueAt:30,green:true,greenMinutes:20}});
 save.dboidle_world_v1_=JSON.stringify({location:'forest',x:23.5,y:20,gmMountainArrival:true});
 assert.throws(()=>buildLegacyImportPlan(b,definitions,'legacy',{maps}),/legacy_import_review_required/);
});

test('bag and worn loadouts retain exact attributes and original positions',()=>{
 const b=bundle(),save=b.accounts[0].characters[0].save;
 const ref='sword~2~q2~rattack:20.5~p~bcritChance:5:0,attackPair:21:11';
 save.dboidle_inventory_v1_=JSON.stringify([ref,'material','material']);
 save.dboidle_inventory_positions_v1_=JSON.stringify({items:[ref,'material','material'],positions:[{page:2,cell:5},{page:0,cell:3},null]});
 save.dboidle_equipped_v1_=JSON.stringify({'PvP':{bron:'sword~bcritDamage:7:0'}});
 const [p]=buildLegacyImportPlan(b,definitions,'legacy');
 assert.deepEqual(p.items[0].attributes,{inheritance:{attack:20.5},reinforced:true,plans:[['critChance',5,0],['attackPair',21,11]]});
 assert.equal(p.items[0].bagSlot,125);
 assert.deepEqual(p.items.at(-1).attributes,{plans:[['critDamage',7,0]]});
 assert.equal(p.items.at(-1).equipmentSlot,'pvp:bron');
});

test('upgrade window item returns to its original free cell, with its exact bonuses',()=>{
 const b=bundle(),save=b.accounts[0].characters[0].save;
 save.dboidle_upgrade_slot_v1_=JSON.stringify({ref:'sword~3~p~bcritChance:5:0',position:{page:2,cell:6}});
 let [p]=buildLegacyImportPlan(b,definitions,'legacy');
 assert.equal(p.items.length,3);assert.equal(p.items.at(-1).bagSlot,126);
 assert.deepEqual(p.items.at(-1).attributes,{reinforced:true,plans:[['critChance',5,0]]});
 save.dboidle_upgrade_slot_v1_=JSON.stringify({ref:'sword~3',position:{page:2,cell:5}});
 [p]=buildLegacyImportPlan(b,definitions,'legacy');assert.equal(p.items.at(-1).bagSlot,0);assert.equal(p.items[0].bagSlot,125);
});

test('import preserves a paid pending craft without adding an item or recalculating gold or XP',()=>{
 const b=bundle(),save=b.accounts[0].characters[0].save;
 const defs=[...definitions,{kind:'item',id:'crafted-chi',data:{name:'Chi',slot:'chi',requiredLevel:1,stackable:false,qualityIds:['common']}},{kind:'recipe',id:'smith-crafting',data:{chi:{level:1,outputs:['crafted-chi']}}}];
 save.dboidle_craft_pending_v1_='crafted-chi~0~q0';
 const [p]=buildLegacyImportPlan(b,defs,'legacy');
 assert.deepEqual(p.pendingCraft,{success:true,definitionId:'crafted-chi',name:'Chi',experienceGained:0,legacyImported:true});
 assert.equal(p.wallets.gold,'99999999999999999999');
 assert.ok(!p.items.some(x=>x.definitionId==='crafted-chi'));
 for(const invalid of ['crafted-chi~0~q1','crafted-chi~1~q0','crafted-chi~0~q0~p','unknown~0~q0']){
  save.dboidle_craft_pending_v1_=invalid;
  assert.throws(()=>buildLegacyImportPlan(b,defs,'legacy'),/legacy_import_review_required/);
 }
 save.dboidle_craft_pending_v1_='';
 assert.equal(buildLegacyImportPlan(b,defs,'legacy')[0].pendingCraft,null);
});
