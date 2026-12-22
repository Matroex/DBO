import test from 'node:test';
import assert from 'node:assert/strict';
import {damageKind,freshHits,damageSvg} from '../src/client/damage-numbers.mjs';

test('each kind of hit gets its own shape; dodges get no number',()=>{
 const hit=(kind,extra)=>damageKind({side:'hero',kind,damage:5,...extra});
 assert.equal(hit('attack'),'hit');
 assert.equal(hit('attack',{critical:true}),'crit');
 assert.equal(hit('technique'),'tech');
 assert.equal(hit('technique',{critical:true}),'tcrit');
 assert.equal(hit('bleed'),'hit');
 assert.equal(hit('dodge'),null);
 assert.equal(hit('attack',{damage:0}),null);
 assert.equal(damageKind({side:'enemy',kind:'attack',damage:5,critical:true}),'hurt');
});

test('a log entry is shown once and backlog is never replayed',()=>{
 const log=[{at:1000},{at:2000},{at:3000}],battle={processedThrough:3000,log};
 assert.deepEqual(freshHits(battle,null),[],'first look at a battle');
 assert.deepEqual(freshHits(battle,1000),[{at:2000},{at:3000}]);
 assert.deepEqual(freshHits(battle,3000),[],'same snapshot again');
 assert.deepEqual(freshHits({...battle,processedThrough:2000},3000),[],'older response');
 assert.deepEqual(freshHits({...battle,behindMs:40000},1000),[],'catching up');
 assert.deepEqual(freshHits({processedThrough:20000,log},1000),[],'returned after a long pause');
});

test('the number is one svg with the outline copy only for decorated kinds',()=>{
 assert.equal(damageSvg('hit','-475').match(/<text/g).length,1);
 for(const kind of ['crit','tech','tcrit','hurt'])assert.equal(damageSvg(kind,'-475').match(/<text/g).length,2,kind);
 assert.match(damageSvg('crit','-1 240 000'),/^<svg aria-hidden="true" class="world-damage crit" style="--w:/);
});
