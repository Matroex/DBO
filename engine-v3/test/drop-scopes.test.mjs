import test from 'node:test';
import assert from 'node:assert/strict';
import {playerLootBonuses} from '../src/battle/world-rewards.mjs';
import {effectsAt} from '../src/character/dragon-shop.mjs';
import {pvpDrops,rollPvpDrops,sources} from '../dist/domain/pvp-sources.js';
import {rollWorldMobLoot} from '../dist/domain/world-loot.js';
const radar=item_id=>effectsAt([{item_id,starts_at:0,ends_at:100}],50);
const base={equipment:[],spirit:{drop:0},stats:{},guild:{}};
test('Laguna items now have four distinct locations',()=>{
 const ids=['pvp-1-pierscien','pletwa-latajacej-ryby','kwiat-smoczego-oddechu','kropla-plynnego-metalu-baby'];
 assert.equal(new Set(ids.map(id=>Object.values(sources).find(s=>s.items.includes(id)).mapId)).size,4);
 assert.deepEqual(pvpDrops('laguna','laguna:mob:0',1),[]);
});
test('all PvP and recipe drops scale relatively without changing quality, upgrade or quantity unless doubled',()=>{
 const active=radar('wzmocniony-radar');
 const p={equipment:[{dropChancePct:1},{chipDropChancePct:0.5},{dropChancePct:2}],spirit:{drop:3},stats:{wishDropPct:10},guild:{hq:{dropPct:50,miniPct:100}}};
 const bonus=playerLootBonuses(p,active);
 assert.deepEqual(bonus,{gearPct:3,chipPct:0.5,spiritPct:3,relativePct:80,doublePct:0});
 for(const [id,{mapId,level}] of Object.entries(sources)){
  const args=[mapId,id,level],normal=pvpDrops(...args);
  for(const [i,d] of pvpDrops(...args,bonus).entries()){
   assert.ok(Math.abs(d.chancePct-normal[i].chancePct*1.865)<1e-10);
   const roll=n=>rollPvpDrops(...args,()=>n,bonus).some(x=>x.definitionId===d.itemId);
   assert.ok(roll(d.chancePct/100-1e-10));assert.ok(!roll(d.chancePct/100));
  }
  const ordinary=rollPvpDrops(...args,()=>0);
  assert.deepEqual(rollPvpDrops(...args,()=>0,{...bonus,doublePct:100}),ordinary.map(o=>({...o,quantity:2})));
  assert.deepEqual(pvpDrops(...args,playerLootBonuses(base,radar('podreczny-smoczy-radar'))),normal);
 }
});
test('only miniature-specific buffs modify miniature rolls and hidden loot stays single',()=>{
 const table=(itemId,chancePct)=>({rows:[{itemId,quantity:1,chancePct}]});
 const tables={common:table('dust',1),hidden:table('plans',0.001),miniature:table('balls',0.01)};
 const bonuses={gearPct:10,chipPct:1,spiritPct:10,relativePct:200,doublePct:100};
 const run=(n,miniPct=0)=>rollWorldMobLoot(tables,{mapId:'island',name:'mob',playerLevel:100,smithBonusPct:50,bonuses,miniPct},()=>n);
 assert.deepEqual(run(0).map(x=>[x.itemId,x.quantity]),[['plans',1],['dust',2],['balls',1]]);
 assert.deepEqual(run(.00015).map(x=>x.itemId),['dust']);
 assert.deepEqual(run(.00015,100).map(x=>x.itemId),['dust','balls']);
 assert.deepEqual(run(.00021,100).map(x=>x.itemId),['dust']);
 assert.equal(radar('podreczny-smoczy-radar').mini,100);
 assert.equal(radar('wzmocniony-radar').mini,0);
});
