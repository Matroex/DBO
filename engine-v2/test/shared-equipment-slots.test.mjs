import test from 'node:test';
import assert from 'node:assert/strict';
import {isEquipmentSlot} from '../src/content/item-definition.mjs';
test('shared equipment categories exclude materials, consumables and quest items',()=>{
 for(const slot of ['bron','opaska','kolczyki','naszyjnik','zbroja','rekawice','pas','pierscien','buty','energia','chi','symbol','stroj','esencja','scouter'])assert.equal(isEquipmentSlot(slot),true,slot);
 for(const slot of ['materiał','uzytkowy','quest','unknown',null])assert.equal(isEquipmentSlot(slot),false);
});
