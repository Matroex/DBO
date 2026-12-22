import test from 'node:test';
import assert from 'node:assert/strict';
import {battleRefreshPlan,applyBattlePlayer} from '../src/client/activity-clock.mjs';
const profile={level:3,experience:'10',progression:{required:'100',remaining:'90',capped:false},wallets:{gold:'5',zeni:'2'},dashboardMetrics:{battlePoints:'1',fame:'500'}};
const state={kills:1,hero:{},inventoryVersion:0,orbVersion:0,questVersion:0};
const quiet={sinceFull:1000,sinceInventory:60000,onInventory:false,orbStale:false};
const wanted=(battle,options={})=>{const p=battleRefreshPlan(state,{...state,...battle},profile,{...quiet,...options});return ['profile','inventory','combat','quests'].filter(k=>p[k]);};
const player={level:3,experience:'25',gold:'9',battlePoints:'4'};

test('an ordinary kill downloads nothing; each change downloads only what it touched',()=>{
 assert.deepEqual(wanted({}),[]);
 assert.deepEqual(wanted({kills:2,player}),[]);
 assert.deepEqual(wanted({kills:2,player:{...player,level:4}}),['profile','inventory','combat','quests']);
 assert.deepEqual(wanted({questVersion:1}),['quests']);
 assert.deepEqual(wanted({inventoryVersion:1}),['inventory']);
 assert.deepEqual(wanted({hero:{greenRemainingMs:600000}}),['combat']);
 assert.deepEqual(wanted({tower:{floor:2}}),['profile','combat']);
 assert.deepEqual(wanted({},{sinceFull:60000}),['profile','inventory','combat','quests']);
 // Stary znacznik gracza bez nowych zabójstw nie nadpisuje świeższego profilu.
 assert.equal(battleRefreshPlan(state,{...state,player},profile,quiet).player,null);
});

test('orb progress waits up to 10 s unless the inventory is open',()=>{
 assert.deepEqual(wanted({orbVersion:1}),['inventory']);
 assert.deepEqual(wanted({orbVersion:1},{sinceInventory:3000}),[]);
 assert.deepEqual(wanted({orbVersion:1},{sinceInventory:3000,onInventory:true}),['inventory']);
 assert.equal(battleRefreshPlan(state,{...state,orbVersion:1},profile,{...quiet,sinceInventory:3000}).orbStale,true);
 assert.deepEqual(wanted({},{orbStale:true}),['inventory']);
});

test('settlement numbers update the profile without downloading it',()=>{
 assert.deepEqual(applyBattlePlayer(profile,player),{...profile,experience:'25',progression:{...profile.progression,remaining:'75'},wallets:{gold:'9',zeni:'2'},dashboardMetrics:{battlePoints:'4',fame:'500'}});
 assert.equal(applyBattlePlayer(profile,{...player,level:4}),profile);
});
