import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateDuel} from '../dist/domain/duel.js';
import {hurt,resolveTurn} from '../dist/domain/turn.js';
const r={normalCritPct:120,techniqueCritPct:200,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:.01,intelligenceReductionFactor:.00001,maxIntelligenceReduction:.5,cooldownRounds:13};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const participant=(patch={},reduction=0)=>({fighter:{hp:100,ki:100,attack:100,armor:0,speed:100,intelligence:0,kiStat:0,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...patch},moves:[],enemyStatsReductionPct:reduction});
const duel=(p,e)=>simulateDuel(r,t,{maxRounds:21},p,e,'pvp',()=>.5);
test('speed determines first attack and equal speed favors player',()=>{assert.equal(duel(participant(),participant()).outcome,'win');assert.equal(duel(participant(),participant({speed:200})).outcome,'loss');});
const idle=(patch={})=>participant({attack:0,...patch});
test('draw after the round limit when nobody loses HP before round 11',()=>{const x=simulateDuel(r,t,{maxRounds:10},idle(),idle(),'pvp',()=>.5);assert.equal(x.outcome,'draw');assert.equal(x.rounds,10);assert.equal(x.log.length,20);});
test('[46b] od 11. rundy obie strony tracą 2%, 4%, 8%… życia i walka kończy się przed limitem',()=>{
 const x=duel(idle(),idle());
 const drains=x.log.filter(e=>e.events[0]?.kind==='drain');
 assert.deepEqual([drains[0].round,drains[0].side,drains[0].events[0].damage,drains[2].events[0].damage],[11,'player',2,4]);
 assert.equal(x.rounds,16);
 assert.equal(x.player.hp,0);assert.equal(x.enemy.hp,0);
 // Gdy życie kończy się obu, wygrywa ten, komu zostało go więcej.
 assert.equal(duel(idle(),participant({attack:5,speed:1})).outcome,'loss');
 assert.equal(duel(participant({attack:5}),idle()).outcome,'win');
});
test('[46b] jedna tura nigdy nie zabiera 25% życia',()=>{
 const x=duel(participant({attack:1e9}),participant());
 assert.ok(x.log[0].vitals.enemy.hp>75&&x.log[0].vitals.enemy.hp<75.001);
});
test('opponent reduction applies before initiative without changing original',()=>{const p=participant({speed:100},50),e=participant({speed:150});const x=duel(p,e);assert.equal(x.log[0].side,'player');assert.equal(e.fighter.speed,150);assert.equal(x.enemy.speed,75);});

test('display power is reduced without affecting combat or original participants',()=>{
 const p=participant({power:50000},10),e=participant({power:20000},20);
 const result=duel(p,e),baseline=duel(participant({},10),participant({},20));
 assert.equal(result.player.power,40000);
 assert.equal(result.enemy.power,18000);
 assert.equal(p.fighter.power,50000);
 assert.equal(e.fighter.power,20000);
 assert.equal(result.outcome,baseline.outcome);
 assert.deepEqual(result.log,baseline.log);
 assert.equal(result.player.hp,baseline.player.hp);
 assert.equal(result.enemy.hp,baseline.enemy.hp);
});
test('unknown power remains unknown rather than altering damage',()=>{
 const result=duel(participant({power:null}),participant({},100));
 assert.equal(result.player.power,null);
 assert.equal(result.enemy.power,undefined);
});

test('duel replay records original health and exact remaining vitals after each turn',()=>{
 const x=duel(participant({attack:35}),participant({attack:44}));
 assert.deepEqual(x.start,{player:{hp:100,ki:100},enemy:{hp:100,ki:100}});
 // [46b] Obrażenia tury S działają jak S×25/(S+25).
 const soft=s=>s*25/(s+25);
 assert.deepEqual(x.log[0].vitals,{player:{hp:100,ki:100},enemy:{hp:100-soft(35),ki:100}});
 assert.deepEqual(x.log[1].vitals,{player:{hp:100-soft(44),ki:100},enemy:{hp:100-soft(35),ki:100}});
 assert.equal(x.log.at(-1).vitals.player.hp,x.player.hp);
 assert.equal(x.log.at(-1).vitals.enemy.hp,x.enemy.hp);
});

test('[46b] limit tury liczy obrażenia po tarczy, sumuje ciosy, krwawienie i oddanie; na mapie go nie ma',()=>{
 const hero=(patch={})=>({hp:1000,ki:0,maxHp:1000,maxKi:0,turnDamage:0,...patch});
 const soft=x=>x*250/(x+250),close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
 const shielded=hero({shield:300,shieldTurns:2});
 assert.equal(hurt(shielded,300),0);close(hurt(shielded,750),soft(750));
 const f=hero({counter:{turns:1,pct:100,stored:0}});
 close(hurt(f,750),soft(750));close(f.counter.stored,soft(750));
 close(hurt(f,250),soft(1000)-soft(750));
 assert.ok(1000-f.hp<250);
 assert.equal(hurt(hero({turnDamage:undefined}),750),750,'mapa');
 const bleeding={...participant().fighter,hp:1000,maxHp:1000,maxKi:100,turnDamage:0,bleedTurns:1,bleedDamage:750};
 const x=resolveTurn(r,t,bleeding,{...participant().fighter,maxHp:100,maxKi:100,turnDamage:0},{kind:'normal'},1,'pvm',()=>.5);
 close(x.events.find(e=>e.kind==='bleedTick').damage,soft(750));
});
test('[46b] równy udział życia przy utracie rozstrzyga rzut, mimo błędu zaokrągleń',()=>{
 const low=participant({attack:0,hp:.3}),high=participant({attack:0,hp:.7});
 for(const [n,outcome] of [[.1,'win'],[.9,'loss']]){const x=simulateDuel(r,t,{maxRounds:21},low,high,'pvp',()=>n);assert.equal(x.outcome,outcome);assert.equal(x.rounds,x.log.at(-1).round);}
});
