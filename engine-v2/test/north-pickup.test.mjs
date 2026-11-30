import test from 'node:test';import assert from 'node:assert/strict';
import {isMigratedNorthPickup,northPickupForLegacyQuest} from '../src/content/north-pickup.mjs';
import {validatePickup,pickupEligible} from '../src/content/map-pickups.mjs';
test('only the original northern quest pickup is compatible with archived progress',()=>{
 const step={mapId:'mountainLake',requirement:'item',target:'quest-three-star-ball',count:1,legacyPickup:{itemId:'quest-three-star-ball',x:720,y:784,claimId:'north-pickup-ball'}};
 const q={id:'north-journey',steps:[null,null,null,step]},p=northPickupForLegacyQuest(q);
 assert.deepEqual(validatePickup(p,p.id),p);assert.equal(pickupEligible(p,{step_index:3,completed:false}),true);
 assert.equal(pickupEligible(p,{step_index:2,completed:false}),false);
 assert.equal(pickupEligible(p,{step_index:4,completed:false}),false);
 assert.equal(isMigratedNorthPickup('other',3,step),false);
 assert.equal(isMigratedNorthPickup(q.id,3,{...step,legacyPickup:{...step.legacyPickup,x:1}}),false);
});
