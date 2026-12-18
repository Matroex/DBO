import test from 'node:test';
import assert from 'node:assert/strict';
import {rollWorldMobLoot} from '../dist/domain/world-loot.js';
const row=(itemId,chancePct=1)=>({itemId,quantity:1,chancePct});
const tables={common:{rows:[row('dust')]},red_ribbon:{rows:[row('badge')]},hidden:{minimumPlayerLevel:100,rows:[row('plans',.001)]}};
const input={mapId:'highTowerForest',name:'Warrior',playerLevel:99,smithBonusPct:0,bonuses:{gearPct:0,chipPct:0,spiritPct:0,doublePct:100}};
test('regional drops double but hidden drops do not',()=>{
 assert.deepEqual(rollWorldMobLoot(tables,input,()=>0),[{itemId:'dust',quantity:2},{itemId:'badge',quantity:2}]);
 assert.deepEqual(rollWorldMobLoot(tables,{...input,playerLevel:100},()=>0),[{itemId:'plans',quantity:1},{itemId:'dust',quantity:2},{itemId:'badge',quantity:2}]);
});
test('explicit empty custom loot replaces ordinary table',()=>assert.deepEqual(rollWorldMobLoot(tables,{...input,customRows:[]},()=>0),[]));
test('miniature balls: fixed 1/10000 even at level one, with custom drops and maximum bonuses',()=>{
 const itemId='miniaturowe-smocze-kule';
 const catalog={...tables,miniature:{rows:[row(itemId,0.01)]}};
 const boosted={...input,playerLevel:1,smithBonusPct:100,bonuses:{gearPct:100,chipPct:100,spiritPct:100,doublePct:100}};
 for(const mob of [boosted,{...boosted,customRows:[]},{...boosted,playerLevel:100}]){
  const roll=n=>rollWorldMobLoot(catalog,mob,()=>n).filter(d=>d.itemId===itemId);
  assert.deepEqual(roll(0.00009999),[{itemId,quantity:1}]);
  assert.deepEqual(roll(0.0001),[]);
 }
});
