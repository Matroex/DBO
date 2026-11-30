import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyTasks,countsDailyQuest} from '../src/character/daily-activities.mjs';
test('legacy daily requirements and claim mask are exact',()=>{
 assert.deepEqual(dailyTasks({kills:'15',bosses:'3',quests:'1',claimed_mask:5}).map(t=>[t.ready,t.claimed]),[[true,true],[true,false],[true,true]]);
 assert.deepEqual(dailyTasks({kills:'10',bosses:'2',quests:'0'}).map(t=>t.ready),[true,false,false]);
 assert.ok(dailyTasks().every(t=>!t.ready&&!t.claimed));
 assert.equal(countsDailyQuest('mountain-wanderer',1,false),true);
 assert.equal(countsDailyQuest('mountain-wanderer',2,false),false);
});
