import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyItemAttributes} from '../tools/legacy-item-attributes.mjs';
import {decodeLegacyItemRef} from '../tools/preview-legacy-import.mjs';
const decode=(ref,slot='bron',stackable=false)=>legacyItemAttributes(decodeLegacyItemRef(ref),{slot,stackable});
test('exact decimal chip, legacy signed pair and modern signed average rolls',()=>{
 assert.deepEqual(decode('smith-chi-1~bchipDropChancePct:0.2:0','chi'),{plans:[['chipDropChancePct',.2,0]]});
 assert.deepEqual(decode('essence~baverageDamagePair:-30:60','esencja'),{plans:[['averageDamagePair',-30,60]]});
 assert.deepEqual(decode('essence~baverageDamagePct:-30:0,averageTechniqueDamagePct:60:0','esencja'),{plans:[['averageDamagePct',-30,0],['averageTechniqueDamagePct',60,0]]});
});
test('invalid values and silently discarded attributes are rejected',()=>{
 for(const [ref,slot,stackable] of [
 ['sword~battackPair:21:10','bron'],['sword~bcritChance:5:0,critChance:6:0','bron'],
 ['sword~p~bcritChance:5:0,critDamage:5:0,attackPair:10:5,allStatsPct:5:0','bron'],
 ['material~p','materiał',true],['essence~p','esencja'],['sword~rconstructor:1','bron'],
 ['sword~rattack:5,attack:6','bron'],['sword~runknown:10','bron'],
 ['essence~baverageDamagePct:-30:0','esencja'],['essence~baverageDamagePair:60:60','esencja'],
 ['sword~bcritChance:11:0','bron'],['sword~bcritChance:5:1','bron']
 ])assert.throws(()=>decode(ref,slot,stackable),/legacy_item_modifier_invalid/);
});
