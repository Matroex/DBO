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

import {legacyDailyRules,validateDailyRules,dailyReferenceIssues} from '../src/content/daily-rules.mjs';
test('editable requirements and rewards preserve task identities and legacy defaults',()=>{
 const rules=legacyDailyRules();rules.tasks[0].goals.kills=40;rules.tasks[0].reward.coins=5;rules.completePoints=2;
 assert.deepEqual(validateDailyRules(rules),rules);
 const [task]=dailyTasks({kills:39},rules);assert.equal(task.ready,false);assert.equal(task.reward.coins,5);
 assert.equal(dailyTasks({kills:40},rules)[0].ready,true);
 assert.equal(dailyReferenceIssues(rules,new Map()).length,3);
 for(const mutate of [r=>r.tasks.pop(),r=>r.tasks[0].id=2,r=>r.tasks[0].goals.kills=0,r=>r.tasks[0].reward.coins=-1,r=>r.tasks[0].reward.items.push(r.tasks[0].reward.items[0])]){
  const bad=legacyDailyRules();mutate(bad);assert.throws(()=>validateDailyRules(bad),/invalid_content_definition/);
 }
});
