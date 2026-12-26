import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTurn,legacyActiveSkillRules,validateActiveSkillRules} from '../dist/domain/turn.js';
const r={normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:.01,intelligenceReductionFactor:.00001,maxIntelligenceReduction:.5,cooldownRounds:13};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const fighter=()=>({hp:500,ki:100,attack:100,armor:0,speed:100,intelligence:0,kiStat:0,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{}});
const turn=(a,d,m,round=1)=>resolveTurn(r,t,a,d,m,round,'pvm',()=>0);
test('technique consumes KI and records cooldown without mutating input',()=>{const a=fighter(),d=fighter(),m={kind:'technique',id:'beam',cost:30,baseDamage:150};const x=turn(a,d,m);assert.equal(x.actor.ki,70);assert.equal(x.target.hp,350);assert.equal(a.ki,100);assert.equal(x.actor.lastTechniqueRound.beam,1);const y=turn(x.actor,x.target,m,2);assert.equal(y.actor.ki,70);assert.equal(y.target.hp,250);});
test('stun skips next move and bleed ticks first',()=>{const a={...fighter(),stunTurns:2,bleedTurns:3,bleedDamage:10};const x=turn(a,fighter(),{kind:'normal'});assert.equal(x.actor.hp,490);assert.equal(x.actor.stunTurns,1);assert.equal(x.target.hp,500);});
test('guard and bleed effects',()=>{const x=turn(fighter(),fighter(),{kind:'guard',rank:5});assert.equal(x.actor.guardReduction,.1);const y=turn(fighter(),x.actor,{kind:'bleed',rank:1});assert.equal(y.target.hp,410);assert.equal(y.target.guardTurns,1);assert.equal(y.target.bleedTurns,3);assert.equal(y.target.bleedDamage,9);});

test('editable active skill rules control effects without changing default rank gates',()=>{
 const rules={...legacyActiveSkillRules,guardRounds:4,guardPerRankPct:3,bleedRounds:5,bleedDamagePct:20};
 const g=resolveTurn(r,t,fighter(),fighter(),{kind:'guard',rank:5},1,'pvm',()=>0,rules);
 assert.equal(g.actor.guardTurns,4);assert.equal(g.actor.guardReduction,.15);
 const b=resolveTurn(r,t,fighter(),fighter(),{kind:'bleed',rank:1},1,'pvm',()=>0,rules);
 assert.equal(b.target.bleedTurns,5);assert.equal(b.target.bleedDamage,20);
 assert.throws(()=>validateActiveSkillRules({...rules,guardPerRankPct:11}),/invalid_content_definition/);
});

test('PvP normal hits apply passive stun and bleed independently',()=>{
 const a={...fighter(),stunChancePct:5,bleedChancePct:4};
 const resolve=n=>resolveTurn(r,t,a,fighter(),{kind:'normal'},1,'pvp',()=>n).events.map(e=>e.kind);
 assert.deepEqual(resolve(.03),['hit','stun','bleed']);
 assert.deepEqual(resolve(.045),['hit','stun']);
 assert.deepEqual(resolve(.06),['hit']);
 assert.deepEqual(turn(a,fighter(),{kind:'normal'}).events.map(e=>e.kind),['hit']);
});

import {techniqueAtLevel,validateTechniqueDefinition} from '../src/character/technique-catalog.mjs';
import {resolveOwnedTechniqueMoves} from '../src/battle/duel-techniques.mjs';
import {readFileSync} from 'node:fs';
test('Działo KI: five ranks, one turn and one payment per volley',()=>{
 const sql=readFileSync(new URL('../migrations/184_ki_cannon.sql',import.meta.url),'utf8');
 const def=validateTechniqueDefinition(JSON.parse(sql.split("'dzialo_ki','")[1].split("'::jsonb")[0]),'dzialo_ki');
 assert.deepEqual(def.upgrades.map(u=>u.particles.zenkai),[500,1500,5000,10000]);
 for(let i=0;i<5;i++){
  const t1=techniqueAtLevel({...def,level:i+1});
  const [move]=resolveOwnedTechniqueMoves([{kind:'technique',id:def.id,shots:99}],[t1]);
  const a={...fighter(),ki:12000,kiStat:200},d={...fighter(),hp:100000,guardTurns:3};
  const v=resolveTurn(r,t,a,d,move,1,'pvp',()=>0.5);
  assert.equal(v.actor.ki,12000-[100,300,500,1000,5000][i]);
  assert.equal(v.events.length,[1,2,3,4,7][i]);
  assert.equal(v.target.guardTurns,2);
  v.events.forEach((e,j)=>assert.ok(Math.abs(e.damage-([100,200,500,1000,1500][i]+100)*0.9**j)<1e-6));
  assert.equal(turn(v.actor,d,move,16).events[0].kind,'hit');
  assert.equal(turn(v.actor,d,move,17).events[0].kind,'technique');
  assert.equal(turn(a,{...d,hp:1},move).events.length,1);
 }
});
