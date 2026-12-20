import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {jewelryCost,jewelryMaterials,pvpChance,rollPiece} from '../dist/domain/pvp-jewelry.js';
import {quoteUpgrade} from '../dist/domain/upgrade.js';
import {mergeWorldLoot} from '../src/battle/world-rewards.mjs';
test('21 independent jewelry recipes use only the 100 materials, no repeats',()=>{
 const source=readFileSync(new URL('../migrations/133_materials_medal_art.sql',import.meta.url),'utf8');
 const materials=Object.values(jewelryMaterials).flat();
 assert.equal(new Set(materials).size,63);
 for(const id of materials)assert.ok(source.includes("('"+id+"',"));
 for(const [id,trio] of Object.entries(jewelryMaterials)){
  const catalog=new Map([[id,{id,name:id,category:'pvp',slot:id.split('-')[2]}]]);
  for(const [i,dust] of [3,4,5,6,10,10,15,20,25,26,27,28,29].entries()){
   const q=quoteUpgrade(id,i,{race:'majin',catalog});
   assert.equal(q.gold,5000*(i+1));assert.equal(q.requiresReforge,false);
   assert.deepEqual(q.materials,[{id:'dragon-ball-dust',count:dust},...trio.slice(0,i<4?0:i<8?2:3).map(id=>({id,count:[1,1,2,3,1,2,3,4,5][i-4]}))]);
  }
  assert.equal(jewelryCost(id,150)[3].count,142);
 }
 assert.deepEqual(Array.from({length:13},(_,i)=>pvpChance(i+1,0)),[90,85,80,70,60,40,35,30,20,10,5,0,0]);
 assert.equal(pvpChance(13,6),1);assert.equal(pvpChance(18,31),1);
});
test('descending independent rolls, no merging different upgrades',()=>{
 const random=[.01,.049,.00001,.009];
 const one=rollPiece('pvp-1-kolczyki',()=>random.shift());assert.equal(one.upgradeLevel,3);assert.equal(one.qualityId,'rare');
 const a=[];mergeWorldLoot(a,[one,{...one,upgradeLevel:1},one]);assert.deepEqual(a.map(r=>r.quantity),[2,1]);
});
