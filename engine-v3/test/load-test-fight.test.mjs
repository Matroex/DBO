import test from 'node:test';
import assert from 'node:assert/strict';
import {followUpReads,workerSummary} from '../tools/load-test-fight.mjs';

const battle=(change={})=>({kills:0,inventoryVersion:0,orbVersion:0,questVersion:0,hero:{},...change});
const start={battle:battle(),level:1,full:0,inventory:0,orbStale:false};
// Kolejne rozliczenia jednego gracza: po każdym lista odczytów, które poszłyby z przeglądarki.
const reads=steps=>{let seen=start;return steps.map(([at,state])=>{const next=followUpReads(seen,state,at);seen=next.seen;return next.paths;});};

test('a fighting player reads only what the settlement changed, like the browser',()=>{
 const up=battle({kills:1,player:{level:2}});
 const loot={...up,inventoryVersion:1},quest={...loot,questVersion:1};
 assert.deepEqual(reads([[1000,battle()],[2000,up],[3000,up],[4000,loot],[5000,quest],[65000,quest],[66000,quest]]),[
  [],
  ['','/inventory','/combat-stats','/quests/catalog'],
  [],
  ['/inventory'],
  ['/quests/catalog'],
  ['','/inventory','/combat-stats','/quests/catalog'],
  []]);
});

test('orb progress outside the inventory page is read at most every 10 s',()=>{
 const orb=battle({orbVersion:1});
 assert.deepEqual(reads([[1000,orb],[9000,orb],[10000,orb],[11000,orb]]),[[],[],['/inventory'],[]]);
});

test('the worker line warns when the window did not include any worker settlement',()=>{
 assert.match(workerSummary(10,{version:5},{version:25,lagMs:31000},40),/rozliczeń w oknie 20 \(0\.50\/s\), największa zaległość 31 s$/);
 assert.match(workerSummary(10,{version:5},{version:5,lagMs:200000},40),/UWAGA/);
 assert.doesNotMatch(workerSummary(0,{version:0},{version:0,lagMs:0},40),/UWAGA/);
});
