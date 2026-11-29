import test from 'node:test';
import assert from 'node:assert/strict';
import {bagPage,canEquip} from '../src/client/inventory-view.mjs';
test('bag pages follow actual server slots without compacting gaps',()=>{
 const items=[{bag_slot:0},{bag_slot:59},{bag_slot:60},{bag_slot:5999},{bag_slot:null}];
 assert.deepEqual(bagPage(items,2,6000).items,[items[2]]);
 assert.equal(bagPage(items,101,6000).page,100);
 assert.deepEqual(bagPage(items,1,6000).items,items.slice(0,2));
});
test('equip availability follows item requirements and occupied slots',()=>{
 const i={bag_slot:1,quantity:'1',definition:{slot:'bron',stackable:false,requiredLevel:100,requiredRace:'saiyan'}};
 const p={level:100,race_id:'saiyan'};
 assert.equal(canEquip(i,p,'main','bron',[]),true);
 assert.equal(canEquip(i,{...p,level:99},'main','bron',[]),false);
 assert.equal(canEquip(i,{...p,race_id:'ziemianin'},'main','bron',[]),false);
 assert.equal(canEquip(i,p,'main','bron',[{equipment_slot:'main:bron'}]),false);
});
