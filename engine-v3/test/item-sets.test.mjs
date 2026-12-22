import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {itemSets,pvmOnlyKeys,setBonusKeys,setBonuses,setView,validateItemSets} from '../src/client/item-sets.mjs';
import {loadPlayerSnapshot,loadResolvedEquipment} from '../src/battle/player-snapshot.mjs';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
const sql=readFileSync(new URL('../migrations/186_mythic_pvp.sql',import.meta.url),'utf8');
const defs=new Map([...sql.matchAll(/\('(pvp-myth-[a-z-]+)','({.*})'::jsonb\)/g)].map(([,id,json])=>[id,JSON.parse(json)]));
const [zbroja,rekawice,pas]=['zbroja','rekawice','pas'].map(s=>'pvp-myth-goku-'+s);
const rules={[zbroja]:{key:'strengthPct',value:10,where:'all'},[rekawice]:{key:'defense',value:100,where:'pvp'},[pas]:{key:'expBonusPct',value:5,where:'pvm'}};

test('sety obejmują dokładnie przedmioty serii z migracji 186',()=>{
 assert.deepEqual(itemSets.flatMap(s=>s.items).sort(),[...defs.keys()].sort());
 for(const key of pvmOnlyKeys)assert.ok(setBonusKeys().includes(key),key);
});
test('bonus działa od dwóch elementów i tylko tam, gdzie ustawiono',()=>{
 assert.deepEqual(setBonuses(rules,[zbroja],'pvp'),[]);
 assert.deepEqual(setBonuses(rules,[zbroja,rekawice],'pvp'),[{strengthPct:10},{defense:100}]);
 assert.deepEqual(setBonuses(rules,[zbroja,rekawice,pas],'pvm'),[{strengthPct:10},{expBonusPct:5}]);
 assert.deepEqual(setBonuses(undefined,[zbroja,rekawice],'pvp'),[]);
 assert.deepEqual(setBonuses(rules,[zbroja,'pvp-myth-cell-pas'],'pvp'),[]);
});
test('dymek: aktywne są założone elementy od dwóch sztuk',()=>{
 const one=setView(rules,pas,[zbroja],id=>defs.get(id)?.name);
 assert.equal(one.active,false);assert.ok(one.parts.every(p=>!p.on));assert.equal(one.parts.length,4);
 const two=setView(rules,pas,[zbroja,rekawice],id=>id);
 assert.equal(two.active,true);assert.deepEqual(two.parts.map(p=>p.on),[true,true,false,false]);
 assert.equal(setView(rules,'pvp-240-universal',[],id=>id),null);
});
test('walidacja reguł z kreatora',()=>{
 assert.ok(validateItemSets({}));
 assert.ok(validateStudioDefinition('combat_rules',rules,'item_sets'));
 for(const bad of [{'pvp-240-universal':rules[zbroja]},{[zbroja]:{key:'attackPair',value:1,where:'all'}},{[zbroja]:{key:'strengthPct',value:0,where:'all'}},
  {[zbroja]:{key:'expBonusPct',value:1,where:'all'}},{[zbroja]:{key:'strengthPct',value:1,where:'gdzieś'}}])assert.throws(()=>validateItemSets(bad),/invalid_content_definition/);
});
test('walka: bonus z zestawu PvP trafia do PvP i PvM, brak reguł w wersji zawartości nic nie daje',async()=>{
 const scaling={qualityMultipliers:[1,1.1,1.25,1.5,2],flatGrowth:1.5,percentTarget:5,percentTargetLevel:9,maxUpgrade:10};
 const combat={item_scaling:scaling,attributes:{attackPerStrength:1,defensePerEndurance:1,spiritAttackFactor:1},vitals:{baseHp:5000,baseKi:100,hpPerEndurance:10,kiPerKi:1}};
 const worn=[zbroja,rekawice,pas];
 const db=(sets,mode)=>({async query(sql){
  if(sql.includes('FROM characters WHERE'))return {rows:[{race_id:'saiyan',level:500}]};
  if(sql.includes('FROM character_stats'))return {rows:[{stat_id:'strength',value:200}]};
  if(sql.includes("kind='combat_rules' AND definition_id IN"))return {rows:Object.entries(combat).map(([definition_id,data])=>({definition_id,data}))};
  if(sql.includes("definition_id='item_sets'"))return {rows:sets?worn.map(definition_id=>({definition_id,data:sets})):[]};
  if(sql.includes('FROM inventory_items'))return {rows:mode==='pvp'?worn.map(definition_id=>({definition_id,quality_id:'common',upgrade_level:0,attributes:{},data:defs.get(definition_id)})):[]};
  return {rows:[]};
 }});
 for(const mode of ['pvm','pvp']){
  const without=await loadPlayerSnapshot(db(null,mode),'hero','rev',{mode}),withSet=await loadPlayerSnapshot(db(rules,mode),'hero','rev',{mode});
  assert.ok(withSet.attributes.strength>without.attributes.strength,mode);
  assert.equal(withSet.equipment.some(i=>i.expBonusPct===5),mode==='pvm');
  assert.equal(withSet.equipment.some(i=>i.defense===100),mode==='pvp');
 }
 assert.equal((await loadResolvedEquipment(db(rules,'pvm'),'hero','rev',scaling)).filter(i=>i.resolved.expBonusPct===5).length,1);
});
