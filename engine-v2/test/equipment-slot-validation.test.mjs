import test from 'node:test';
import assert from 'node:assert/strict';
import {equipItem} from '../src/inventory/equipment.mjs';
test('non-equipment slots cannot be used to equip inventory items',async()=>{
 let queries=0;
 const c={query:async()=>{queries++;throw Error('unexpected query');}};
 for(const slot of ['quest','uzytkowy','unknown'])await assert.rejects(equipItem(c,{characterId:'test',itemId:'item',revisionId:'rev',set:'main',slot}),/Wrong equipment slot/);
 assert.equal(queries,0);
});
