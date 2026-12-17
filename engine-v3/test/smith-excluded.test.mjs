import test from 'node:test';
import assert from 'node:assert/strict';
import {notSmithable} from '../src/inventory/upgrade.mjs';
test('the CC capsule and travel clouds never enter the smith',()=>{
 for(const id of ['kapsula-cc','magiczna-chmurka','mroczna-chmurka'])assert.equal(notSmithable(id),true,id);
 for(const id of ['starter-red-staff','zen-bean-red','smocze-zyczenie'])assert.equal(notSmithable(id),false,id);
});
