import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyTravelRules,validateTravelRules,travelOrder,travelSeconds} from '../src/content/travel-rules.mjs';

const rules=validateTravelRules(legacyTravelRules());
const order=travelOrder(rules,['laguna','island','forest','mountain','new-map']);
test('travel order starts at the island, skips the lagoon and appends new maps',()=>{
 assert.deepEqual(order.map(r=>r.mapId),['island','forest','mountain','new-map']);
});
test('travel time grows by a minute per further location and shrinks with move speed',()=>{
 assert.equal(travelSeconds(rules,order,'island','forest'),30);
 assert.equal(travelSeconds(rules,order,'island','mountain'),90);
 assert.equal(travelSeconds(rules,order,'new-map','island'),150);
 assert.equal(travelSeconds(rules,order,'island','new-map',100),75);
 assert.equal(travelSeconds(rules,order,'laguna','forest'),30);
});
test('travel rules reject duplicates and unknown categories',()=>{
 assert.throws(()=>validateTravelRules({...rules,maps:[rules.maps[0],rules.maps[0]]}));
 assert.throws(()=>validateTravelRules({...rules,maps:[{mapId:'x',category:'inne'}]}));
});
