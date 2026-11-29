import test from 'node:test';
import assert from 'node:assert/strict';
import {pickupItemQuality} from '../src/content/map-pickups.mjs';
test('map pickup respects the configured default item quality',()=>{
 assert.equal(pickupItemQuality({qualityIds:['common','rare'],defaultQualityId:'rare'}),'rare');
 assert.equal(pickupItemQuality({qualityIds:['uncommon']}),'uncommon');
 assert.throws(()=>pickupItemQuality({qualityIds:['common'],defaultQualityId:'rare'}),/invalid_pickup_definition/);
 assert.throws(()=>pickupItemQuality(undefined),/invalid_pickup_definition/);
});
