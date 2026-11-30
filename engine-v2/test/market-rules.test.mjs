import test from 'node:test';import assert from 'node:assert/strict';
import {legacyMarketRules,validateMarketRules,marketCommission} from '../src/content/market-rules.mjs';
test('market commission is exact, rounded up and bounded',()=>{
 assert.equal(marketCommission(101n,1000),11n);assert.equal(marketCommission(101n,0),0n);assert.equal(marketCommission(101n,10000),101n);assert.equal(marketCommission(999999999999n,333),33300000000n);
 const rules=legacyMarketRules();assert.deepEqual(validateMarketRules(rules),rules);
 for(const change of [{commissionBps:10001},{maxQuantity:4001},{maxPrice:0}])assert.throws(()=>validateMarketRules({...rules,...change}),/invalid_content_definition/);
});
