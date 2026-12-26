import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTurn} from '../dist/domain/turn.js';
const r={normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:.01,intelligenceReductionFactor:.00001,maxIntelligenceReduction:.5,cooldownRounds:13};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const fighter=(over={})=>({hp:1000,ki:20000,attack:100,armor:0,speed:100,intelligence:0,kiStat:0,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...over});
const kaioken={kind:'transformation',id:'kaioken',costKi:5000,costHpPct:25,damagePct:25,durationTurns:3,cooldownRounds:12,backlash:2};
const turn=(a,d,m,round)=>resolveTurn(r,t,a,d,m,round,'pvp',()=>0);
test('Kaioken in PvP costs KI and current HP, boosts damage for 3 own turns and doubles on reuse',()=>{
 let a=fighter(),d=fighter({hp:100000});
 let x=turn(a,d,kaioken,1);
 assert.equal(x.events[0].kind,'transformation');assert.equal(x.events[0].damage,undefined);
 assert.equal(x.actor.ki,15000);assert.equal(x.actor.hp,750);assert.equal(x.actor.buffPct,25);assert.equal(x.target.hp,100000);
 a=x.actor;d=x.target;
 const hits=[];
 for(let round=2;round<=5;round++){x=turn(a,d,{kind:'normal'},round);hits.push(d.hp-x.target.hp);a=x.actor;d=x.target;}
 assert.deepEqual(hits,[125,125,125,100],'bonus trwa 3 następne tury, potem znika');
 // Cooldown 12 tur: ruch w rundzie 10 zamienia się w zwykły atak.
 x=turn(a,d,kaioken,10);assert.equal(x.events[0].kind,'hit');assert.equal(x.actor.ki,15000);
 // Drugie użycie w walce: x2 koszt KI, x2 % aktualnego HP i x2 bonus.
 x=turn(a,d,kaioken,14);
 assert.equal(x.actor.ki,5000);assert.equal(x.actor.hp,375);assert.equal(x.actor.buffPct,50);assert.equal(x.actor.transformUses,2);
 // Brak KI: ruch nie działa, HP nie schodzi.
 const poor=turn(fighter({ki:100}),d,kaioken,1);assert.equal(poor.actor.hp,1000);assert.equal(poor.events[0].kind,'hit');
 // Koszt HP nigdy nie zabija.
 const low=turn(fighter({hp:3}),d,{...kaioken,costHpPct:95},1);assert.ok(low.actor.hp>=1);
});
