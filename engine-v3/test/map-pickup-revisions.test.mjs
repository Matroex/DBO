import test from 'node:test';
import assert from 'node:assert/strict';
import {choosePickupDefinitions,pickupEligible} from '../src/content/map-pickups.mjs';
const row=(id,revisionId,when,progress=null,amount=1)=>({data:{id,when,stage:2,amount},revisionId,progress});
test('accepted quests keep pickup amount and conditions from their own revision',()=>{
 const progress={revision_id:'old',step_index:2,completed:false};
 const old=row('ball','old','accepted',progress);
 const current=[row('ball','new','always',null,5),row('new-for-old-quest','new','accepted',progress),row('global','new','always')];
 const defs=choosePickupDefinitions(current,[old]);
 assert.equal(defs.get('ball'),old);
 assert.equal(pickupEligible(defs.get('ball').data,progress),true);
 assert.equal(defs.has('new-for-old-quest'),false);
 assert.equal(defs.get('global'),current[2]);
 progress.step_index=1;
 assert.equal(pickupEligible(defs.get('ball').data,progress),false);
});
test('ambiguous historical pickup identities fail closed rather than falling back to current definitions',()=>{
 const a=row('ball','old','accepted'),b=row('ball','another','complete');
 const defs=choosePickupDefinitions([row('ball','new','always'),row('other','new','always')],[a,b]);
 assert.equal(defs.has('ball'),false);
 assert.equal(defs.has('other'),true);
});
test('new quest acceptance sees its own revision and unaccepted quests remain gated',()=>{
 const progress={revision_id:'new',step_index:2,completed:false};
 const current=[row('accepted','new','accepted',progress),row('not-started','new','accepted')];
 const defs=choosePickupDefinitions(current,[current[0]]);
 assert.equal(pickupEligible(defs.get('accepted').data,progress),true);
 assert.equal(pickupEligible(defs.get('not-started').data,null),false);
});
