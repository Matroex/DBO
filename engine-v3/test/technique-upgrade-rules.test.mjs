import test from 'node:test';
import assert from 'node:assert/strict';
import {techniqueUpgradeQuote} from '../src/character/technique-upgrade.mjs';
const quote=(rank,hero)=>techniqueUpgradeQuote({id:'fala_uderzeniowa',level:rank},hero);
test('legacy costs and exact thresholds',()=>{
 assert.deepEqual(quote(1,{level:250,ki:'200',gold:'5000',particles:{zenkai:'500'}}),{to:2,gold:5000,kiStat:200,level:250,particles:{zenkai:500},available:true,reason:null});
 assert.deepEqual(quote(2,{level:500,ki:'10000',gold:'15000',particles:{zenkai:'1500'}}),{to:3,gold:15000,kiStat:10000,level:500,particles:{zenkai:1500},available:true,reason:null});
});
test('rejects insufficient level, KI and gold',()=>{
 assert.equal(quote(1,{level:249,ki:200,gold:5000}).reason,'required_level');
 assert.equal(quote(1,{level:250,ki:199,gold:5000}).reason,'required_ki');
 assert.equal(quote(1,{level:250,ki:200,gold:4999}).reason,'insufficient_gold');
});
test('rebirth gates and max rank remain locked',()=>{
 const hero={level:10000,ki:'1000000000',gold:'1000000000'};
 assert.equal(quote(3,hero).reason,'rebirth_required');
 assert.equal(quote(4,hero).reason,'rebirth_required');
 assert.equal(quote(5,hero),null);
 assert.equal(techniqueUpgradeQuote({id:'other',level:1},hero),null);
});

import {validateTechniqueUpgrades,meetsTechniqueKi} from '../src/character/technique-upgrade-rules.mjs';
import {validateTechniqueDefinition} from '../src/character/technique-catalog.mjs';
test('edited catalog governs upgrades and explicit empty rules disable them',()=>{
 const hero={level:250,ki:'200.00000000',gold:'5000'};
 const t={id:'new-tech',level:1,upgrades:[{to:2,gold:0,kiStat:200,level:250}]};
 assert.equal(techniqueUpgradeQuote(t,hero).available,true);assert.equal(techniqueUpgradeQuote(t,hero).gold,0);
 assert.equal(techniqueUpgradeQuote({...t,upgrades:[]},hero),null);
 assert.equal(quote(1,{...hero,ki:'199.99999999'}).reason,'required_ki');
 assert.equal(meetsTechniqueKi('10000000000000000000.00000001',200),true);
 assert.deepEqual(validateTechniqueDefinition({id:t.id,name:'Test',cost:1,baseDamage:1,upgrades:t.upgrades},t.id).upgrades,t.upgrades);
});
test('rank sequences cannot skip levels or bypass rebirth locks',()=>{
 // Odrodzenie G… przy każdym kroku ([40a]).
 assert.equal(validateTechniqueUpgrades([{to:2,gold:1,kiStat:1,level:'G5'}])[0].level,'G5');
 const d=[{to:2,gold:1,kiStat:1,level:1},{to:3,gold:1,kiStat:1,level:1},{to:4,gold:1,kiStat:1,level:'G200'}];
 assert.deepEqual(validateTechniqueUpgrades(d),d);
 // Poziom postaci może być też zwykłą liczbą dla rang 4-5 (np. Kaioken: 180), nie tylko odrodzeniem G/B.
 assert.equal(validateTechniqueUpgrades([...d.slice(0,2),{...d[2],level:180}])[2].level,180);
 for(const invalid of [[d[1]], [{...d[0],gold:-1}], [{...d[0],kiStat:1.5}], [...d.slice(0,2),{...d[2],level:'X1'}], [...d,{to:5,gold:1,kiStat:1,level:'G'}]])assert.throws(()=>validateTechniqueUpgrades(invalid),/invalid_technique_definition/);
});
test('Boska KI threshold is optional, checked and never consumed',()=>{
 const t={id:'god',level:1,upgrades:[{to:2,gold:0,kiStat:0,divineKi:1000,level:1}]};
 assert.equal(techniqueUpgradeQuote(t,{level:1,ki:0,gold:0}).reason,'required_divine_ki');
 assert.equal(techniqueUpgradeQuote(t,{level:1,ki:0,divineKi:'999.99999999',gold:0}).reason,'required_divine_ki');
 assert.equal(techniqueUpgradeQuote(t,{level:1,ki:0,divineKi:'1000.00000000',gold:0}).available,true);
 for(const divineKi of [0,-1,1.5,'5'])assert.throws(()=>validateTechniqueUpgrades([{...t.upgrades[0],divineKi}]),/invalid_technique_definition/);
});
