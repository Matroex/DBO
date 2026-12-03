import test from 'node:test';
import assert from 'node:assert/strict';
import {applyBattleBean} from '../src/battle/manual-beans.mjs';
test('manual restore only consumes when needed and caps healing',()=>{
 const h={hp:95,maxHp:100,ki:1,maxKi:50,greenUntil:0};let used=0;const consume=()=>{used++;return true;};
 assert.equal(applyBattleBean(h,'red',1000,undefined,consume).applied,true);assert.equal(h.hp,100);
 assert.equal(applyBattleBean(h,'red',1000,undefined,consume).reason,'bean_not_needed');assert.equal(used,1);
 assert.equal(applyBattleBean(h,'blue',1000,undefined,consume).applied,true);assert.equal(h.ki,50);
 assert.equal(applyBattleBean(h,'green',1000,undefined,()=>false).reason,'bean_unavailable');assert.equal(h.greenUntil,0);
 assert.equal(applyBattleBean(h,'green',1000,undefined,consume).applied,true);assert.equal(h.greenUntil,601000);
 h.hp=0;assert.equal(applyBattleBean(h,'purple',1000,undefined,consume).reason,'battle_finished');assert.equal(used,3);
});
