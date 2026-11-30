import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewPendingPickupContent} from '../src/content/pending-pickup-promises.mjs';
const pickup={id:'ball',mapId:'forest',itemId:'old-ball',x:10,y:20,amount:1,when:'accepted',questId:'old-quest',stage:2};
const item={slot:'quest',stackable:true,qualityIds:['common','rare'],defaultQualityId:'rare'};
const promises=[{pickup,item,affected:'3'}],maps=[{id:'forest'}];
const defs=[{kind:'item',id:pickup.itemId,data:item}];
test('historical pickup reward and map must survive publication even if the new pickup was removed',()=>{
 assert.deepEqual(reviewPendingPickupContent(promises,defs,maps),{ok:true,issues:[]});
 const incompatible=[{...defs[0],data:{...item,qualityIds:['common'],defaultQualityId:'common'}}];
 assert.deepEqual(reviewPendingPickupContent(promises,incompatible,[]).issues.map(i=>i.reason),['missing_pending_reward','missing_pending_pickup_map']);
 assert.equal(reviewPendingPickupContent(promises,[{...defs[0],data:{...item,slot:'materiał'}}],maps).ok,false);
 assert.equal(reviewPendingPickupContent(promises,[{...defs[0],data:{...item,stackable:false}}],maps).ok,false);
});
test('reusing a historical pickup ID for a different quest is rejected',()=>{
 const replacement={kind:'pickup',id:pickup.id,data:{...pickup,questId:'other'}};
 assert.equal(reviewPendingPickupContent(promises,[...defs,replacement],maps).issues[0].reason,'pending_pickup_identity_conflict');
 replacement.data.questId=pickup.questId;
 assert.equal(reviewPendingPickupContent(promises,[...defs,replacement],maps).ok,true);
});
