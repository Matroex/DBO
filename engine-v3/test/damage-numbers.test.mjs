import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {damageKind,freshHits,showEnemyHits,damageSvg} from '../src/client/damage-numbers.mjs';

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

test('a card shows only hits on its enemy and drops numbers of the previous one',()=>{
 let cleared=0;const shown=[],layer={dataset:{},replaceChildren:()=>cleared++},show=(l,kind,damage)=>shown.push(damage);
 const hit=(enemy,damage,side='hero')=>({side,enemy,damage,kind:'attack'});
 showEnemyHits(layer,'0:0',[hit('0:0',1),hit('0:1',2),hit('0:0',3,'enemy')],show);
 showEnemyHits(layer,'0:0',[],show);
 showEnemyHits(layer,'1:0',[hit('0:0',4),hit('1:0',5)],show);
 assert.deepEqual(shown,[1,5]);
 assert.equal(cleared,2);
});

test('play.mjs wires the card filter and forgets the last snapshot when the tab changes visibility',()=>{
 const code=readFileSync(new URL('../public/play.mjs',import.meta.url),'utf8');
 assert.match(code,/showEnemyHits\(layer,enemy\.key,hits,damageNumber\)/);
 assert.match(code,/addEventListener\('visibilitychange',\(\)=>\{previousBattleVitals=null;\}\)/);
});

// Przeglądarka nie działa w testach, więc pilnujemy na źródle, że okno walki nadal to robi.
test('the battle panel keeps hero numbers, the cap of three, the dimmed card and the module route',()=>{
 const read=path=>readFileSync(new URL(path,import.meta.url),'utf8'),code=read('../public/play.mjs');
 assert.match(code,/hit\.side==='enemy'\)damageNumber\(heroLayer/);
 assert.match(code,/b\.manualTower&&changed\)damageNumber\(heroLayer,'hurt'/);
 assert.match(code,/children\.length>3\)layer\.firstElementChild\.remove\(\)/);
 assert.match(read('../public/engine-atlas.css'),/\.world-enemy\.defeated::after\{/);
 assert.match(read('../src/server.mjs'),/'\/damage-numbers\.mjs'/);
});
