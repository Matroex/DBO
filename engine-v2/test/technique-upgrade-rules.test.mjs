import test from 'node:test';
import assert from 'node:assert/strict';
import {techniqueUpgradeQuote} from '../src/character/technique-upgrade.mjs';
const quote=(rank,hero)=>techniqueUpgradeQuote({id:'fala_uderzeniowa',level:rank},hero);
test('legacy costs and exact thresholds',()=>{
 assert.deepEqual(quote(1,{level:250,ki:'200',gold:'5000'}),{to:2,gold:5000,kiStat:200,level:250,available:true,reason:null});
 assert.deepEqual(quote(2,{level:500,ki:'10000',gold:'15000'}),{to:3,gold:15000,kiStat:10000,level:500,available:true,reason:null});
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
