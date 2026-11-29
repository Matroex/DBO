import test from 'node:test';
import assert from 'node:assert/strict';
import {remainingSeconds,formatRemaining,activityRefreshDue} from '../src/client/activity-clock.mjs';
test('countdowns are clamped and tolerate invalid dates',()=>{
 assert.equal(remainingSeconds('1970-01-01T00:00:01.001Z',0),2);
 assert.equal(remainingSeconds('1970-01-01T00:00:01Z',2000),0);
 assert.equal(remainingSeconds(null,0),null);
 assert.equal(formatRemaining(3661),'01:01:01');
});
test('refreshes only active or newly ready activities, with a bounded cadence',()=>{
 const training={training:{ends_at:new Date(10000),ready:false}};
 assert.equal(activityRefreshDue(training,9000,0),false);
 assert.equal(activityRefreshDue(training,10000,0),true);
 assert.equal(activityRefreshDue(training,10000,9000),false);
 assert.equal(activityRefreshDue({training:{...training.training,ready:true}},20000,0),false);
 const spirit={spirit:{session:{status:'active',ends_at:new Date(60000)}}};
 assert.equal(activityRefreshDue(spirit,15000,0),true);
 assert.equal(activityRefreshDue(spirit,10000,0),false);
 assert.equal(activityRefreshDue(null,20000,0),false);
});
