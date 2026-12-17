import test from 'node:test';
import assert from 'node:assert/strict';
import {isEquipmentSlot,validateItemDefinition,validateItemEdit} from '../src/content/item-definition.mjs';
import {itemCategories,fitsEquipmentSet,planSources} from '../src/client/item-categories.mjs';
test('shared equipment categories exclude materials, consumables and quest items',()=>{
 for(const slot of ['bron','opaska','kolczyki','naszyjnik','zbroja','rekawice','pas','pierscien','buty','energia','chi','symbol','stroj','esencja','scouter'])assert.equal(isEquipmentSlot(slot),true,slot);
 for(const slot of ['materiał','uzytkowy','quest','unknown',null])assert.equal(isEquipmentSlot(slot),false);
});
test('categories distinguish gear sets and classify modifier items as usable without changing their slot',()=>{
 assert.deepEqual(itemCategories('armor',{slot:'zbroja'}),['pvm']);
 assert.deepEqual(itemCategories('arena-armor',{slot:'zbroja',category:'pvp'}),['pvp']);
 assert.deepEqual(itemCategories('staff',{slot:'bron'}),['pvm']);
 assert.deepEqual(itemCategories('blade',{slot:'bron',category:'pvp'}),['pvp']);
 for(const source of planSources)assert.deepEqual(itemCategories(source,{slot:'materiał'}),['usable']);
 assert.deepEqual(itemCategories('ore',{slot:'materiał'}),['materials']);
 assert.deepEqual(itemCategories('ring',{slot:'quest'}),['quest']);
 assert.deepEqual(itemCategories('chest',{slot:'quest',usable:true}),['usable']);
 assert.deepEqual(itemCategories('bean',{slot:'uzytkowy'}),['usable']);
 assert.equal(fitsEquipmentSet('armor',{slot:'zbroja',categories:['pvp']},'pvp'),false);
});
test('a new non-weapon item can use a PvP slot type and its set is structural',()=>{
 const item={name:'Zbroja',slot:'zbroja',stackable:false,qualityIds:['common']};
 assert.equal(validateItemDefinition({...item,category:'pvp'}).category,'pvp');
 assert.equal(validateItemEdit(item,{...item,category:'pvp'}).category,'pvp');
 assert.equal(validateItemEdit(item,{name:'Pas',slot:'quest',stackable:false,qualityIds:['common']}).slot,'quest');
 assert.throws(()=>validateItemEdit(item,{...item,stackable:true}),/item_structure_conflict/);
 for(const slot of ['quest','uzytkowy','materiał'])assert.throws(()=>validateItemDefinition({...item,slot,category:'pvp'}),/invalid_content_definition/);
});
