import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateDuel} from '../dist/domain/duel.js';
import {resolveTurn} from '../dist/domain/turn.js';
import {heroWorldAttack,enemyWorldAttack} from '../dist/domain/world-attacks.js';
import {worldHitInputs} from '../src/battle/world-hit-input.mjs';
import {applyKiTree} from '../src/battle/world-player.mjs';
import {trainingReward} from '../src/character/training.mjs';
import {defaultRebirthRules,validateRebirthRules,kiTreeOf,withTree,treeNodeOpen} from '../src/content/rebirth-rules.mjs';

const r={normalCritPct:100,techniqueCritPct:100,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:1,intelligenceReductionFactor:1,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const tree=defaultRebirthRules.tree;
// Parametry walki węzła `n` (od 1) na poziomie `level`.
const end=(n,level=10)=>({...kiTreeOf(tree,'endurance',0,Array.from({length:16},(_,i)=>i===n-1?level:0)),perStrength:2,perEndurance:3});
const fighter=(over={})=>({hp:100000,ki:100000,attack:1000,armor:0,strength:1000,endurance:1000,speed:100,intelligence:100,kiStat:10000,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...over});
const full=over=>({...fighter(over),maxHp:over?.maxHp??100000,maxKi:100000});
const duel=(a,d,{mode='pvp',rounds=1,random=()=>.999}={})=>simulateDuel(r,t,{maxRounds:rounds},{fighter:a,moves:[],enemyStatsReductionPct:0},{fighter:d,moves:[],enemyStatsReductionPct:0},mode,random);
const turn=(a,d,move={kind:'normal'},round=1,random=()=>0)=>resolveTurn(r,t,a,d,move,round,'pvp',random);
const dealt=result=>result.events.filter(e=>e.kind==='hit'||e.kind==='technique').reduce((n,e)=>n+e.damage,0);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);

test('[T-011] ścieżka Wytrzymałości: maksima z opisu właściciela i komplet kupowalnych węzłów',()=>{
 validateRebirthRules(defaultRebirthRules);
 const nodes=tree.paths.endurance,max=withTree({},tree,'endurance',16,nodes.map(n=>n.levels));
 assert.deepEqual([max.zenkaiPvm,max.overLevel,max.trainings,max.endWave,max.endStrength,max.endReflect,max.endStone,max.endDrain,max.endBastion,max.endRegen,max.endMountain,max.endWill,max.endSecond,max.endTraining,max.endFury,max.endCharge],
  [4.1,500,100,11,30,10,20,1.1,.11,31,200,5,30,6,22,101]);
 assert.ok(nodes.every(n=>treeNodeOpen(n)&&n.cost===1));
 const combat=kiTreeOf(tree,'endurance',16,[]);
 assert.equal(combat.endTraining,undefined);
 assert.deepEqual([combat.endWave.cost,combat.endRegen.cost,combat.endCharge.cost],[4000,10000,6000]);
 assert.deepEqual(combat.skillOrder.slice(3,6),['regen','wave','charge']);
 assert.throws(()=>validateRebirthRules({...defaultRebirthRules,tree:{...tree,kiRules:{...tree.kiRules,endSkill1:'wave'}}}),'kolejność umiejętności to permutacja');
});

test('[T-011] bierne na starcie walki turowej: węzły 5, 7, 9, 11, 12',()=>{
 const start=(a,d=fighter())=>duel(fighter({kiTree:a,armor:3000}),d).start&&duel(fighter({kiTree:a,armor:3000}),d,{rounds:1}).player;
 // 5: 30% wytrzymałości do siły (i ataku ×2).
 let p=start(end(5));assert.deepEqual([p.strength,p.attack],[1300,1600]);
 // 7: 20% siły, szybkości, inteligencji i KI → wytrzymałość (+pancerz ×3).
 p=start(end(7));
 assert.deepEqual([p.strength,p.speed,p.intelligence,p.kiStat,p.endurance,p.armor,p.attack],[800,80,80,8000,3240,9720,600]);
 // 9: przewaga 100% (limit) × 0,11% na obronę i HP.
 let result=duel(fighter({kiTree:end(9),armor:3000}),fighter({endurance:100}));
 close(result.player.armor,3330);close(result.start.player.hp,111000);
 assert.equal(start(end(9)).armor,3000,'bez przewagi nic');
 // 11: 200% różnicy (600) do każdej statystyki.
 p=start(end(11),fighter({endurance:400}));
 assert.deepEqual([p.strength,p.speed,p.endurance,p.intelligence,p.kiStat,p.attack,p.armor],[2200,1300,2200,1300,11200,3400,6600]);
 // 12: 5% szansy, wytrzymałość i pancerz z niej podwojone.
 p=duel(fighter({kiTree:end(12),armor:3000}),fighter(),{random:()=>0}).player;assert.deepEqual([p.endurance,p.armor],[2000,6000]);
 assert.equal(start(end(12)).endurance,1000);
});

test('[T-011] walka turowa: odbicie, wysysanie, Drugi Oddech, furia',()=>{
 // 6: 10% z 1000 wraca, także gdy atakujący też odbija (bez pętli).
 let x=turn(full({kiTree:end(6)}),full({kiTree:end(6)}));
 assert.deepEqual([x.actor.hp,x.target.hp],[99900,99000]);
 // 8: leczenie 1,1% zadanych.
 x=turn(full({kiTree:end(8),hp:50000}),full());assert.equal(x.actor.hp,50011);
 // 13: cios zrzuca z 5500 do 4500 (<5%): +30% HP i tyle samo w przeciwnika, raz na walkę.
 x=turn(full(),full({kiTree:end(13),hp:5500}));
 assert.deepEqual([x.target.hp,x.actor.hp,x.target.windUsed],[34500,70000,true]);
 x=turn(x.actor,{...x.target,hp:5500},{kind:'normal'},2);assert.deepEqual([x.target.hp,x.actor.hp],[4500,70000]);
 assert.equal(turn(full(),full({kiTree:end(13),hp:900})).target.hp,0,'śmiertelnego ciosu nie cofa');
 // 15: 90% straconego HP = 9 × 22%.
 close(dealt(turn(full({kiTree:end(15),hp:10000}),full())),2980);
 assert.equal(dealt(turn(full({kiTree:end(15)}),full())),1000);
});

test('[T-011] walka turowa: Fala, Regeneracja i Ostatni Szturm',()=>{
 // 4: trafienie (11%) bije 1% wytrzymałości od razu i w każdej następnej turze; koszt 4000 KI.
 let x=turn(full({kiTree:end(4)}),full(),{kind:'tree',id:'wave'});
 assert.deepEqual([x.actor.ki,x.target.quake,x.target.hp],[96000,10,99990]);
 x=turn(x.actor,x.target,{kind:'normal'},2);assert.equal(x.target.hp,99990-10-1000);
 assert.equal(turn(full({kiTree:end(4)}),full(),{kind:'tree',id:'wave'},1,()=>.5).target.quake,undefined,'chybienie');
 // 10: +31% maks. HP za 10 000 KI; przy pełnym HP zwykły atak.
 x=turn(full({kiTree:end(10),hp:10000}),full(),{kind:'tree',id:'regen'});assert.deepEqual([x.actor.hp,x.actor.ki],[41000,90000]);
 assert.equal(turn(full({kiTree:end(10)}),full(),{kind:'tree',id:'regen'}).target.hp,99000);
 // 16: 101% obrony w atak na 5 tur, obrona 0; po nich wraca.
 x=turn(full({kiTree:end(16),armor:500}),full(),{kind:'tree',id:'charge'});assert.equal(x.actor.ki,94000);
 assert.equal(100000-turn(full(),x.actor).target.hp,1000,'obrona 500 spadła do zera');
 let a=x.actor,d=x.target;const hits=[];
 for(let round=2;round<=7;round++){x=turn(a,d,{kind:'normal'},round);hits.push(dealt(x));a=x.actor;d=x.target;}
 assert.deepEqual(hits,[1505,1505,1505,1505,1505,1000]);
 assert.ok(100000-turn(full(),a).target.hp<1000,'obrona wróciła');
});

const enemy=(over={})=>({hp:1000000,max:1000000,intelligence:0,stunResistancePct:0,stunnedUntil:0,nextBleedAt:null,bleedTicks:0,bleedDamage:0,...over});
const hero=(over={})=>({ki:100000,maxKi:100000,hp:1000,maxHp:1000,nextWaveAt:0,waveEnabled:false,attack:100,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0,...over});
const input=()=>({...hit,attack:100,heroArmor:500,heroEndurance:1000});
const attack=(h,e,random=()=>0)=>heroWorldAttack(r,t,h,[e],0,input,random,{boss:false,storySoldier:false,guardian:false});
const sum=x=>x.results.reduce((n,y)=>n+y.actual,0);
const strike=(h,over={})=>enemyWorldAttack(r,h,{...hit,attack:100,...over},()=>.999,{boss:false,monsterReductionPct:0,bossReductionPct:0,special:false});

test('[T-011] mapa: umiejętności odpalają się same, a wyłącznik je zatrzymuje',()=>{
 // 4: fala na wrogu co turę.
 let h=hero({kiTree:end(4)}),e=enemy();
 assert.equal(sum(attack(h,e)),10);assert.equal(h.ki,96000);assert.equal(sum(attack(h,e)),110);
 // 10: dopiero gdy brakuje tyle, ile leczy.
 h=hero({kiTree:end(10),hp:900});attack(h,enemy());assert.equal(h.ki,100000);
 h=hero({kiTree:end(10),hp:100});attack(h,enemy());assert.deepEqual([h.hp,h.ki],[410,90000]);
 // 16: atak + 101% obrony przez 5 tur, obrona 0.
 h=hero({kiTree:end(16)});e=enemy();attack(h,e);assert.deepEqual(h.endCharge,{turns:5,amount:505});
 assert.deepEqual(Array.from({length:6},()=>sum(attack(h,e,()=>.999))),[605,605,605,605,605,100]);
 assert.ok(strike(hero({hp:5000,endCharge:{turns:2,amount:1}}),{attack:1000,armor:600}).damage>strike(hero({hp:5000}),{attack:1000,armor:600}).damage);
 h=hero({kiTree:{...end(16),manual:true}});attack(h,enemy());assert.deepEqual([h.ki,h.endCharge],[100000,undefined]);
});

test('[T-011] mapa: odbicie, Drugi Oddech, wysysanie, furia i węzły 9, 11',()=>{
 // 6 + 13: oddane obrażenia trafiają wroga w turze postaci.
 let h=hero({kiTree:{...end(6),...end(13),endReflect:end(6).endReflect},hp:120});strike(h);
 assert.deepEqual([h.hp,h.windUsed,h.backlash],[320,true,310]);
 assert.equal(sum(attack(h,enemy(),()=>.999)),410);assert.equal(h.backlash,0);
 // 8 i 15.
 h=hero({kiTree:end(8),hp:500});attack(h,enemy(),()=>.999);close(h.hp,501.1);
 h=hero({kiTree:end(15),hp:100});close(sum(attack(h,enemy(),()=>.999)),298);
 // 9: „życie” to mniejsze obrażenia, obrona rośnie w incoming().
 assert.equal(strike(hero(),{tough:100}).damage,50);
 const player={kiTree:end(9),kiFight:0,endFight:2000,character:{},equipment:[],bonuses:{},attributes:{speed:1,endurance:2000},attack:{min:1,max:1},armor:1000};
 const foe={stats:{attack:1,defense:1,speed:1,endurance:1000}};
 const inputs=worldHitInputs(player,foe,()=>0);
 close(inputs.incoming().tough,11);close(inputs.incoming().armor,1110);
 // 11: różnica 1000 × 200% do ataku (siła ×2) i obrony (wytrzymałość ×3).
 const m=worldHitInputs({...player,kiTree:end(11)},foe,()=>0);
 assert.equal(m.outgoing(false).attack,4001);assert.equal(m.incoming().armor,7000);assert.equal(m.outgoing(true).heroEndurance,4000);
});

test('[T-011] mapa: węzły 7 i 12 na starcie oraz trening z węzła 14',()=>{
 const player=kiTree=>({kiTree,attributes:{strength:100,speed:100,endurance:100,intelligence:100,ki:100},attack:{min:1,max:1},armor:10});
 const p=player(end(12));applyKiTree({},p,()=>0);assert.deepEqual([p.attributes.endurance,p.armor,p.endFight],[200,310,200]);
 const q=player(end(12));applyKiTree({},q,()=>.999);assert.equal(q.attributes.endurance,100);
 const s=player(end(7));applyKiTree({},s,()=>0);assert.deepEqual([s.attributes.strength,s.attributes.endurance],[80,180]);
 const reward=(attribute,enduranceTrainingPct)=>trainingReward(attribute,1,100,{enduranceTrainingPct});
 assert.equal(reward('endurance',6),reward('endurance',0)+Math.floor(reward('endurance',0)*.06));
 assert.equal(reward('strength',6),reward('strength',0));
});

test('[T-012] review PR 152: Fala i Szturm nie rzucają się drugi raz, powalony nie wysysa i nie odbija',()=>{
 const free={...end(4),endWave:{...end(4).endWave,cooldown:0},endCharge:{...end(16).endCharge,cooldown:0}};
 let x=turn(full({kiTree:free}),full(),{kind:'tree',id:'wave'});
 assert.equal(turn(x.actor,x.target,{kind:'tree',id:'wave'},2).actor.ki,96000);
 x=turn(full({kiTree:free}),full(),{kind:'tree',id:'charge'});
 assert.equal(turn(x.actor,x.target,{kind:'tree',id:'charge'},2).actor.ki,94000);
 let h=hero({kiTree:{...free,endCharge:undefined}}),e=enemy();
 attack(h,e);attack(h,e);assert.equal(h.ki,96000);
 h=hero({kiTree:{...free,endWave:undefined}});attack(h,e);attack(h,e);assert.equal(h.ki,94000);
 h=hero({kiTree:end(8),hp:0});attack(h,enemy(),()=>.999);assert.equal(h.hp,0);
 x=turn(full(),full({kiTree:end(6),hp:500}));assert.deepEqual([x.target.hp,x.actor.hp],[0,100000]);
});
