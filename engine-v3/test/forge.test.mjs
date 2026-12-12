import test from 'node:test';
import assert from 'node:assert/strict';
import {validateForgeRules,exchangeCost,emptyForgeRules} from '../src/content/forge-rules.mjs';
import {parseExchange} from '../src/character/forge.mjs';
import {tradersInRange,worldInteraction} from '../src/client/movement-input.mjs';

const rules=emptyForgeRules();

test('100 of each dust makes one of the next and gold is paid per received dust',()=>{
 assert.deepEqual(exchangeCost(rules,0,1,10),{dust:1000n,gold:1000n});
 assert.deepEqual(exchangeCost(rules,1,2,1),{dust:100n,gold:500n});
 assert.deepEqual(exchangeCost(rules,0,3,1000),{dust:1000000000n,gold:2000000n});
});

test('dust can only be exchanged upwards',()=>{
 for(const [from,to] of [[1,1],[2,1],[3,0],[0,4],[-1,1]])assert.equal(exchangeCost(rules,from,to,1),null);
});

test('forge rules accept a smith and reject broken rates and tiers',()=>{
 const valid={...rules,smiths:[{id:'k-1',name:'Kowal',greeting:''}]};
 assert.deepEqual(validateForgeRules(valid),valid);
 const broken=change=>{const data=structuredClone(valid);change(data);assert.throws(()=>validateForgeRules(data),/invalid_forge_rules/);};
 broken(d=>d.tiers[1].rate=0);
 broken(d=>d.tiers[1].gold=-1);
 broken(d=>d.tiers[2].itemId=d.tiers[1].itemId);
 broken(d=>d.tiers.pop());
 broken(d=>d.smiths.push({...d.smiths[0]}));
});

test('exchange requests are limited to 1000 pieces',()=>{
 const input={from:0,to:1,quantity:1000,dust:'100000',gold:'100000',operationId:'00000000-0000-4000-8000-000000000001'};
 assert.ok(parseExchange('exchange',input));
 for(const change of [{quantity:0},{quantity:1001},{quantity:1.5},{to:4},{dust:100},{extra:1}])assert.equal(parseExchange('exchange',{...input,...change}),null);
});

test('a nearby smith is offered like a trader',()=>{
 const world={position:{mapId:'m',x:100,y:100},map:{id:'m',markers:[{kind:'npc',x:120,y:100,smithId:'k-1'}]}};
 const nearby=tradersInRange(world);
 assert.equal(nearby[0].smithId,'k-1');
 assert.equal(worldInteraction({traders:nearby}).kind,'trader');
});
