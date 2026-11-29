import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultItemQuality} from '../src/content/item-definition.mjs';
test('shared acquisition quality honors catalog defaults and rejects invalid definitions',()=>{
 assert.equal(defaultItemQuality({qualityIds:['common','epic'],defaultQualityId:'epic'}),'epic');
 assert.equal(defaultItemQuality({qualityIds:['rare']}),'rare');
 assert.equal(defaultItemQuality({qualityIds:['common'],defaultQualityId:'epic'}),null);
 assert.equal(defaultItemQuality({qualityIds:['unknown']}),null);
 assert.equal(defaultItemQuality(null),null);
});
