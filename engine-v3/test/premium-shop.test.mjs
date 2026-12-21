import test from 'node:test';
import assert from 'node:assert/strict';
import {quantityOptions,dayOptions,upgradeOptions,parsePremium} from '../src/character/premium-shop.mjs';
import {timedItem,isPremiumItem} from '../src/character/premium-effects.mjs';
import {spiritMinute} from '../src/character/spirit.mjs';
import {placeStack} from '../src/character/storage.mjs';

test('premium prices: quantity thresholds round up, days are 1x 2x 3x, all upgrades 20% off',()=>{
 assert.deepEqual(quantityOptions(35).map(o=>o.price),[35,158,298]);
 assert.deepEqual(dayOptions(75).map(o=>o.price),[75,150,225]);
 assert.deepEqual(upgradeOptions(false).map(o=>o.price),[1,3,5,10,15,45]);
 assert.deepEqual(upgradeOptions(true).map(o=>o.price),[3,8,12,24,36,108]);
});
test('premium items and requests',()=>{
 assert.deepEqual(timedItem('kula-doswiadczenia-14'),{key:'kula-doswiadczenia',days:14});
 assert.deepEqual(timedItem('buty-odrzutowe'),{key:'buty-odrzutowe',days:7});
 assert.equal(timedItem('kula-doswiadczenia-99'),null);
 assert.ok(isPremiumItem('magiczna-fasolka')&&!isPremiumItem('change-scroll'));
 const input={operationId:'00000000-0000-4000-8000-000000000000',key:'change-scroll',option:5,expectedPrice:131};
 assert.equal(parsePremium('buy',input),input);
 assert.equal(parsePremium('buy',{...input,expectedPrice:0}),null);
 assert.equal(parsePremium('buy',{...input,extra:1}),null);
});
test('spirit upgrade rolls twice a minute and doubles points',()=>{
 const state={level:1,points:0,bonuses:{}};
 assert.equal(spiritMinute(state,{random:()=>0}).state.points,1);
 assert.equal(spiritMinute(state,{random:()=>0,premium:true}).state.points,4);
});
test('locked capsule cells are skipped when placing',()=>{
 const moving={definition_id:'a',quality_id:'common',upgrade_level:0,attributes:{},definition:{}};
 const locked=Array.from({length:30},(_,i)=>30+i);
 const full=Array.from({length:30},(_,cell)=>({...moving,definition_id:'b'+cell,cell}));
 assert.equal(placeStack(full,moving,null,120,locked),60);
 assert.throws(()=>placeStack(full,moving,40,120,locked),/cell_occupied/);
});
