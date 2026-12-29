import {bootMaterials} from '../dist/domain/pvp-boots.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {sources,pvpDrops,rollPvpDrops} from '../dist/domain/pvp-sources.js';
import {gearMaterials} from '../dist/domain/pvp-gear.js';
import {jewelryMaterials} from '../dist/domain/pvp-jewelry.js';
import {weaponMaterials} from '../dist/domain/pvp-weapons.js';
const weapons=new Map([
 ['magiczny-kij',['island:mob:0',0.01]],
 ['mroczny-bicz',['forest:mob:2',0.01]],
 ['ostrze-zniewolenia',['mountain:mob:2',0.01]],
 ['kij-mistrza-wierzy',['hightowerforest:mob:2',0.005]],
 ['krwawe-ostrze',['mountaintown:mob:2',0.005]],
 ['bicz-demona',['banditland:mob:1',0.005]],
 ['kij-wladcy',['palac-wszechmogacego-szkic:mob:2',0.001]],
 ['ostrze-krola',['nowa-mapa-6:mob:2',0.001]],
 ['bicz-czerwonego-sznura-losu',['nowa-mapa-7:mob:2',0.001]]
]);
test('exact mob, location, level, base rates, separate recipes and no implicit loot',()=>{
 const found=new Map(),sets=new Map();
 for(const [id,{mapId,level,items}] of Object.entries(sources)){
  // Po zmianie poziomu moba zostają tylko części rasowe; stare dropy znikają jak dotąd.
  const kept=items.filter(x=>/^pvp-(nameczanin|majin|demon-mrozu)-/.test(x));
  assert.deepEqual(pvpDrops(mapId,id,level+100).map(x=>x.itemId),kept);
  assert.deepEqual(rollPvpDrops(mapId,id,level+100,()=>0).map(x=>x.definitionId),kept);
  // Części rasowe: poziom 1 z mobów 3–95, poziom 100 z mobów 100–110.
  for(const item of kept){
   const tier=item.split('-').at(-2);
   assert.ok(tier==='1'?level>=3&&level<=95:tier==='100'&&level>=100&&level<=110,item+' '+id);
  }
  assert.deepEqual(pvpDrops('kwatera',id,level),[]);
  assert.deepEqual(rollPvpDrops(mapId,id,level,()=>0).map(x=>x.definitionId),items);
  assert.deepEqual(rollPvpDrops(mapId,id,level,()=>.001),[]);
  for(const d of pvpDrops(mapId,id,level)){
   assert.ok(!found.has(d.itemId));found.set(d.itemId,mapId);
   const item=d.itemId,gear=gearMaterials[item],jewel=jewelryMaterials[item];
   assert.equal(d.chancePct,weapons.get(item)?.[1]??(bootMaterials[item]?0.001:gear?0.01:jewel?0.1:item.endsWith('-plus')?0.01:0.05));
   if(!gear&&!jewel)continue;
   const set=item.slice(0,item.lastIndexOf('-'));
   if(!set.endsWith('-100'))assert.ok(!sets.get(set)?.has(mapId));
   if(!sets.has(set))sets.set(set,new Set());
   sets.get(set).add(mapId);
  }
 }
 for(const [item] of found){
  const ingredients=gearMaterials[item]??jewelryMaterials[item]??bootMaterials[item];if(!ingredients)continue;
  const maps=new Set(ingredients.map(x=>found.get(x)));
  assert.ok(!maps.has(undefined)&&maps.size>=3);
 }
 assert.equal([...found.keys()].filter(x=>gearMaterials[x]).length,35);
 assert.equal([...found.keys()].filter(x=>jewelryMaterials[x]).length,6);
 assert.deepEqual(pvpDrops('future','future:mob:0',500),[]);
});

test('boots: 143 distinct ingredients, 4 locations and 0.001% per eligible mob',()=>{
 assert.equal(Object.keys(bootMaterials).length,13);
 assert.equal(new Set(Object.values(bootMaterials).flat()).size,143);
 const maps=new Set(),boots=[];
 for(const [id,s] of Object.entries(sources))for(const k of s.items.filter(k=>k.endsWith('-buty'))){
  maps.add(s.mapId);boots.push(k);
  assert.equal(pvpDrops(s.mapId,id,s.level).find(d=>d.itemId===k).chancePct,.001);
  for(const [n,ok] of [[.0000099,true],[.00001,false]])assert.equal(rollPvpDrops(s.mapId,id,s.level,()=>n).some(d=>d.definitionId===k),ok);
  const ingredients=bootMaterials[k].map(mat=>Object.values(sources).find(v=>v.items.includes(mat)).mapId);
  assert.equal(new Set(ingredients).size,11);
 }
 assert.equal(maps.size,4);assert.deepEqual(boots,[1,50,70,100].map(l=>'pvp-'+l+'-buty'));
});

test('only the nine approved weapons drop, at one encounter each, with PvP grades',()=>{
 const found=new Set();
 for(const [mob,{mapId,level}] of Object.entries(sources)){
  const args=[mapId,mob,level];
  const rows=pvpDrops(...args);
  for(const [i,{itemId,chancePct}] of rows.entries()){
   if(!Object.hasOwn(weaponMaterials,itemId))continue;
   assert.deepEqual(weapons.get(itemId),[mob,chancePct]);
   assert.ok(!found.has(itemId));found.add(itemId);
   const roll=(n,grade)=>{
    const samples=[...Array(i).fill(.99),n,...grade];
    return rollPvpDrops(...args,()=>samples.shift()??.99).find(r=>r.definitionId===itemId);
   };
   const threshold=chancePct/100;
   assert.equal(roll(threshold,[]),undefined);
   for(let level=0;level<=4;level++){
    const grade=Array(4-level).fill(.99);
    if(level)grade.push(0);
    for(const [fails,qualityId] of ['legendary','rare','uncommon','common'].entries()){
     assert.deepEqual(roll(threshold-1e-10,[...grade,...Array(fails).fill(.99),0]),{definitionId:itemId,quantity:1,qualityId,upgradeLevel:level});
    }
   }
  }
 }
 assert.deepEqual(found,new Set(weapons.keys()));
});
