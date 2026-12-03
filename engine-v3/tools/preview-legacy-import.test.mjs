import test from 'node:test';
import assert from 'node:assert/strict';
import {previewLegacyImport} from '../tools/preview-legacy-import.mjs';
const definitions=[{kind:'item',id:'sword',data:{slot:'bron',stackable:false,qualityIds:['common','rare'],defaultQualityId:'rare'}}];
const bundle=(save={})=>({format:'dboidle-test-export-v1',catalog:[],accounts:[{login:'tester',characters:[{character:{id:'legacy-1',name:'Tester',race:'Saiyan',level:1,stats:{strength:4,speed:5,endurance:6,intelligence:2,ki:2}},save}]}]});
test('legacy migration dry run validates references without exposing private data or writing',()=>{
 const data=bundle({'dboidle_inventory_v1_':'["sword","sword~2~q2"]','dboidle_equipped_v1_':'{"Główny":{"bron":"sword"}}','dboidle_gold_v1_':'99999999999999999999'});
 const report=previewLegacyImport(data,definitions);
 assert.equal(report.importImplemented,false);assert.equal(report.characters,1);assert.equal(report.rows[0].itemCount,3);assert.deepEqual(report.rows[0].issues,[]);
 assert.ok(!JSON.stringify(report).includes('99999999999999999999'));assert.ok(!JSON.stringify(report).includes('Tester'));
});
test('preview identifies unknown items, unsupported modifiers, invalid values and unmapped progression',()=>{
 const report=previewLegacyImport(bundle({'dboidle_inventory_v1_':'["missing","sword~1~q4","sword~bcritChance:999:0"]','dboidle_gold_v1_':'-1','dboidle_craft_pending_v1_':'{}'}),definitions);
 assert.deepEqual(report.rows[0].issues,['invalid_currency:dboidle_gold_v1_','item_modifier_mapping_required:sword','legacy_craft_pending_invalid','missing_item_definition:missing','unsupported_item_quality:sword']);
 assert.deepEqual(report.rows[0].unmappedFields,[]);assert.equal(report.requiresManualReview,1);
});
test('preview rejects duplicate character identities and unsupported bundles',()=>{
 const data=bundle();data.accounts[0].characters.push(data.accounts[0].characters[0]);
 assert.throws(()=>previewLegacyImport(data,definitions),/duplicate_export_identity/);
 assert.throws(()=>previewLegacyImport({},definitions),/invalid_export/);
});

test('world preview rejects unverified coordinates without exposing player names',()=>{
 const data=bundle({'dboidle_world_v1_':JSON.stringify({location:'forest',x:50,y:50,dir:'down'})});
 const maps=[{id:'forest',geometry:{width:100,height:100,blocked:[[40,40,60,60]]}}];
 assert.deepEqual(previewLegacyImport(data,definitions,{maps}).rows[0].issues,['legacy_world_position_invalid']);
 assert.deepEqual(previewLegacyImport(data,definitions).rows[0].issues,['legacy_world_map_unavailable']);
});

test('preview accepts preserved legacy reinforcement and valid rolled bonuses',()=>{
 const report=previewLegacyImport(bundle({'dboidle_inventory_v1_':'["sword~2~q2~rattack:20.5~p~bcritChance:5:0,attackPair:21:11"]'}),definitions);
 assert.deepEqual(report.rows[0].issues,[]);assert.equal(report.requiresManualReview,0);
});

test('preview blocks unknown editor quest definitions and unknown pickup claims',()=>{
 const report=previewLegacyImport(bundle({
  dboidle_gm_quest_v1_:JSON.stringify({'unknown-quest':JSON.stringify({stage:1,kills:0})}),
  dboidle_gm_pickup_v1_:JSON.stringify({'unknown-pickup':'1'})
 }),definitions);
 assert.ok(report.rows[0].issues.includes('legacy_quest_mapping_invalid'));
 assert.deepEqual(report.rows[0].unmappedFields,[]);
 assert.equal(report.requiresManualReview,1);
});

test('preview distinguishes known editor pickup receipts from unknown ones',()=>{
 const pickup={kind:'pickup',id:'ground-material',data:{id:'ground-material',mapId:'laguna',itemId:'sword',x:20,y:20,amount:1,when:'always'}};
 const known=previewLegacyImport(bundle({dboidle_gm_pickup_v1_:JSON.stringify({'ground-material':'1'})}),[...definitions,pickup]);
 assert.equal(known.requiresManualReview,0);
 const unknown=previewLegacyImport(bundle({dboidle_gm_pickup_v1_:JSON.stringify({'unknown':'1'})}),[...definitions,pickup]);
 assert.equal(unknown.requiresManualReview,1);
 assert.deepEqual(unknown.rows[0].issues,['legacy_quest_mapping_invalid']);
});

test('preview distinguishes an empty craft slot from an invalid or unknown pending craft',()=>{
 const key='dboidle_craft_pending_v1_';
 assert.equal(previewLegacyImport(bundle({[key]:''}),definitions).requiresManualReview,0);
 for(const value of ['sword','sword~0~q0','sword~1~q0','sword~0~q1','{}'])assert.ok(previewLegacyImport(bundle({[key]:value}),definitions).rows[0].issues.includes('legacy_craft_pending_invalid'));
});
