import test from 'node:test';
import assert from 'node:assert/strict';
import {allocateBagCells,bagOccupancy,bagPage,canEquip,fitsBag} from '../src/client/inventory-view.mjs';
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

test('two-cell gear occupies the cell below and cannot cross a page boundary',()=>{
 const weapon={id:'a',bag_slot:0,definition:{slot:'bron'}};
 const oldItem={id:'b',bag_slot:6,definition:{slot:'buty'}};
 assert.deepEqual([...bagPage([weapon],1,120).covered],[6]);
 assert.equal(bagPage([weapon,oldItem],1,120).covered.size,0,'Older overlapping saves keep both items accessible');
 assert.equal(fitsBag(bagOccupancy([weapon],120).used,6,false,120),false);
 assert.equal(fitsBag(new Set(),54,true,120),false);
 assert.deepEqual(allocateBagCells(new Set([0,7]),true,2,60),[2,3]);
});

test('identical items share one bag cell with a summed count',()=>{
 const items=[{id:'a',bag_slot:0,quantity:'1'},{id:'b',bag_slot:0,quantity:'1'},{id:'c',bag_slot:1,quantity:'600'}];
 const page=bagPage(items,1,60);
 assert.deepEqual(page.items.map(i=>i.id),['a','c']);
 assert.deepEqual([page.counts.get(0),page.counts.get(1)],[2n,600n]);
});
