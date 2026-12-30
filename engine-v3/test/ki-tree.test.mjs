import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateDuel} from '../dist/domain/duel.js';
import {resolveTurn} from '../dist/domain/turn.js';
import {heroWorldAttack} from '../dist/domain/world-attacks.js';
import {worldHitInputs} from '../src/battle/world-hit-input.mjs';
import {applyKiTree} from '../src/battle/world-player.mjs';
import {trainingReward} from '../src/character/training.mjs';
import {defaultRebirthRules,validateRebirthRules,kiTreeOf,withTree,treeLevelCap,treeNodeOpen,treeValue} from '../src/content/rebirth-rules.mjs';

const r={normalCritPct:100,techniqueCritPct:100,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:1,intelligenceReductionFactor:1,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const tree=defaultRebirthRules.tree;
// Parametry walki węzła `i` (od 0) na poziomie `level`, jak po zakupie całej ścieżki do tego węzła.
const ki=(nodeNumber,level=10,perStrength=2,perEndurance=3)=>{
 const levels=Array.from({length:16},(_,i)=>i===nodeNumber-1?level:0);
 return {...kiTreeOf(tree,'ki',0,levels),perStrength,perEndurance};
};
const fighter=(over={})=>({hp:100000,ki:100000,attack:1000,armor:0,strength:1000,endurance:1000,speed:100,intelligence:100,kiStat:10000,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...over});
const duel=(a,d,{mode='pvp',moves=[],rounds=1,random=()=>.999}={})=>simulateDuel(r,t,{maxRounds:rounds},{fighter:a,moves,enemyStatsReductionPct:0},{fighter:d,moves:[],enemyStatsReductionPct:0},mode,random);
const mine=result=>result.log.filter(x=>x.side==='player').flatMap(x=>x.events);
const technique={kind:'technique',id:'fala',cost:10,baseDamage:1000,cooldownRounds:0};

test('[T-009] ścieżka Energii KI: maksimum = baza + 10 × przyrost (węzeł 15: od 1500), limit poziomów na odrodzenie',()=>{
 validateRebirthRules(defaultRebirthRules);
 const nodes=tree.paths.ki,max=withTree({},tree,'ki',16,nodes.map(n=>n.levels));
 assert.deepEqual([max.zenkaiPvm,max.overLevel,max.trainings,max.kiZap,max.kiAttack,max.kiShare,max.kiIgnore,max.kiEndurance,max.kiMind,max.kiDrain,max.kiTraining,max.kiAura,max.kiDisintegrate,max.kiAwaken,max.kiDominance,max.kiOverload],
  [4.1,500,100,110,20,30,50,20,20,11,6,5,2,5,42000,6]);
 assert.ok(nodes.every(n=>treeNodeOpen(n)&&n.cost===1));
 assert.equal(treeLevelCap(nodes[0],1,2),2);assert.equal(treeLevelCap(nodes[0],7,2),10);assert.equal(treeLevelCap(nodes[11],3,2),5);assert.equal(treeLevelCap(nodes[0],2,3),6);
 // Węzeł 15: 1500, potem +4500.
 assert.deepEqual([1,2,10].map(l=>treeValue(nodes[14],l)),[1500,6000,42000]);
 assert.equal(kiTreeOf(tree,'ki',0,[]),null,'bez kupionych węzłów walka nic nie dostaje');
 assert.equal(kiTreeOf(tree,'ki',3,[]),null,'węzły 1–3 nie działają w walce');
 assert.equal(kiTreeOf(tree,'ki',16,[]).kiDrain.cost,4500);
});

test('[T-009] bez węzłów walki turowe się nie zmieniają',()=>{
 let seed=1;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const a=fighter({stunChancePct:30}),d=fighter({bleedChancePct:30}),moves=[technique];
 const before=duel(a,d,{moves,rounds:8,random});
 seed=1;const after=duel({...a,kiTree:{perStrength:2,perEndurance:3}},d,{moves,rounds:8,random});
 assert.deepEqual(after.log,before.log);assert.equal(after.outcome,before.outcome);
});

for(const mode of ['pvp','pvm'])test('[T-009] bierne w walce turowej ('+mode+')',()=>{
 const dealt=(a,d=fighter(),over={})=>mine(duel(a,d,{mode,...over})).find(e=>e.kind==='hit'||e.kind==='technique').damage;
 // 5: +20% z 10 000 KI do ataku.
 assert.equal(dealt(fighter({kiTree:ki(5)})),3000);
 // 6: 30% KI po równo; siła +750 → atak +1500, KI −3000.
 const share=duel(fighter({kiTree:ki(6)}),fighter(),{mode}).player;
 assert.deepEqual([share.attack,share.armor,share.strength,share.speed,share.endurance,share.intelligence,share.kiStat],[2500,2250,1750,850,1750,850,7000]);
 // 8: wytrzymałość +20% KI, pancerz +3 za punkt.
 const hard=duel(fighter({kiTree:ki(8)}),fighter(),{mode}).player;
 assert.equal(hard.endurance,3000);assert.equal(hard.armor,6000);
 // 9: inteligencja przeciwnika −20% mojego KI (nie poniżej zera).
 assert.equal(duel(fighter({kiTree:ki(9)}),fighter({intelligence:5000}),{mode}).enemy.intelligence,3000);
 assert.equal(duel(fighter({kiTree:ki(9)}),fighter(),{mode}).enemy.intelligence,0);
 // 12: przewaga 4000 KI, najwyżej 50% statystyki; tyle statystyk, ile poziomów.
 const weak=()=>fighter({kiStat:6000,strength:20000,attack:2000,speed:5000,endurance:1000,armor:100,intelligence:8000});
 const two=duel(fighter({kiTree:ki(12,2)}),weak(),{mode}).enemy;
 assert.deepEqual([two.strength,two.attack,two.speed,two.armor,two.intelligence,two.kiStat],[16000,1600,2500,100,8000,6000]);
 // To, co przeciwnik traci, dostaje właściciel (siła daje też atak).
 const got=duel(fighter({kiTree:ki(12,2)}),weak(),{mode}).player;
 assert.deepEqual([got.strength,got.attack,got.speed,got.endurance,got.kiStat],[5000,9000,2600,1000,10000]);
 const all=duel(fighter({kiTree:ki(12,5)}),weak(),{mode}).player;
 assert.deepEqual([all.endurance,all.armor,all.intelligence,all.kiStat],[1500,1500,4100,13000]);
 const five=duel(fighter({kiTree:ki(12,5)}),weak(),{mode}).enemy;
 assert.deepEqual([five.endurance,five.armor,five.intelligence,five.kiStat],[500,50,4000,3000]);
 assert.equal(duel(fighter({kiTree:ki(12,5),kiStat:6000}),weak(),{mode}).enemy.strength,20000,'równe KI nic nie odbiera');
 // 14: rzut na starcie podwaja KI i z niej liczą się pozostałe bierne.
 const both={...ki(14),...ki(5)};
 assert.equal(duel(fighter({kiTree:both}),fighter(),{mode,random:()=>0}).player.kiStat,20000);
 assert.equal(dealt(fighter({kiTree:both}),fighter(),{random:()=>0}),5000);
 assert.equal(duel(fighter({kiTree:both}),fighter(),{mode}).player.kiStat,10000);
 assert.equal(duel(fighter({kiTree:{...both,kiAwaken:{...both.kiAwaken,extra:50}}}),fighter(),{mode,random:()=>0}).player.kiStat,15000,'mnożnik z kreatora');
 // 15: 100% przewagi (limit) × 42 000 do bazy techniki; KI techniki 10 000.
 const boosted=dealt(fighter({kiTree:ki(15)}),fighter({kiStat:100}),{moves:[technique]});
 assert.equal(boosted,100000,'obrażenia zabierają całe HP celu');
 assert.equal(dealt(fighter({kiTree:ki(15,1),hp:1e9}),fighter({kiStat:9000,hp:1e9}),{moves:[technique]}),1000+11*1500+10000);
 // 7: połowa obrażeń techniki omija redukcję 60%.
 const cut=fighter({technique:{...hit,techniqueReductionPct:60}});
 assert.equal(dealt(cut,fighter(),{moves:[technique]}),4400);
 assert.equal(Math.round(dealt({...cut,kiTree:ki(7)},fighter(),{moves:[technique]})),7700);
 assert.equal(dealt(fighter({kiTree:ki(7)}),fighter()),1000,'zwykły atak bez zmian');
});

for(const mode of ['pvp','pvm'])test('[T-009] umiejętności i dezintegracja w walce turowej ('+mode+')',()=>{
 const turn=(a,d,move,round,random=()=>0)=>resolveTurn(r,t,a,d,move,round,mode,random);
 const zap={kind:'tree',id:'zap'},me=fighter({kiTree:ki(4),maxKi:100000,maxHp:100000}),foe=fighter({maxHp:100000,armor:5000});
 let x=turn(me,foe,zap,1);
 assert.equal(x.target.hp,98000,'20% z 10 000 KI, bez pancerza');assert.equal(x.actor.ki,85000);assert.equal(x.events[0].tree,'zap');
 // Odnowienie 21 tur: w 22. rundzie zwykły atak, w 23. znowu umiejętność.
 assert.equal(turn(x.actor,x.target,zap,22).events[0].kind,'hit');assert.equal(turn(x.actor,x.target,zap,23).events[0].tree,'zap');
 assert.equal(turn(fighter({kiTree:ki(4),maxKi:1e7}),foe,zap,1).events[0].kind,'hit','bez KI zwykły atak');
 assert.equal(turn(fighter(),foe,zap,1).events[0].kind,'hit','bez węzła zwykły atak');
 const miss=turn(fighter({kiTree:ki(10),maxKi:100000}),foe,{kind:'tree',id:'drain'},1,()=>.5);
 assert.equal(miss.events[0].kind,'treeMiss');assert.equal(miss.actor.ki,91000,'koszt 4000 + 10×500 także przy pudle');assert.equal(miss.target.ki,100000);
 const drain=turn(fighter({kiTree:ki(10),ki:20000,maxKi:100000}),foe,{kind:'tree',id:'drain'},1);
 assert.equal(drain.target.ki,50000);assert.equal(drain.actor.ki,61000);
 const over=turn(fighter({kiTree:ki(16),hp:1e9,maxKi:100000}),fighter({hp:1e9}),{kind:'tree',id:'overload'},1);
 assert.equal(over.actor.ki,50000);assert.equal(over.actor.kiOverload,100);
 assert.equal(turn(over.actor,over.target,technique,2).events[0].damage,22000,'technika +100%');
 assert.equal(turn(over.actor,over.target,{kind:'normal'},2).events[0].damage,1000);
 assert.equal(turn(over.actor,over.target,{kind:'tree',id:'overload'},30).events[0].kind,'hit','drugi raz się nie przeładowuje');
 // 13: po trafieniu 2% maks. HP co turę do końca walki.
 const melt=turn(fighter({kiTree:ki(13)}),foe,{kind:'normal'},1);
 assert.equal(melt.events[0].tree,'disintegrate');assert.equal(melt.events[0].damage,2000);
 assert.equal(turn(melt.actor,melt.target,{kind:'normal'},2,()=>.999).events[0].damage,2000);
 assert.ok(!turn(fighter({kiTree:ki(13)}),foe,{kind:'normal'},1,()=>.999).events.some(e=>e.tree));
});

const enemy=(over={})=>({id:'e',hp:1e9,max:1e9,speed:100,intelligence:5000,stunResistancePct:0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null,...over});
const hero=(over={})=>({ki:100000,maxKi:100000,hp:1000,maxHp:1000,nextWaveAt:0,waveEnabled:false,attack:1000,speed:100,strength:1000,techniquePvm:0,techniqueKi:10000,techniqueIntelligence:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0,...over});
const attack=(h,target,input=()=>hit,opts={},random=()=>0)=>heroWorldAttack(r,t,h,[target],1,input,random,{boss:false,storySoldier:false,guardian:false,...opts});

test('[T-009] mapa: bierne od siebie i jeden rzut na podwojenie KI',()=>{
 const snapshot=kiTree=>({kiTree,attributes:{strength:1000,speed:100,endurance:1000,intelligence:100,ki:10000},attack:{min:10,max:20},armor:7});
 const both={...ki(14),...ki(5),...ki(6),...ki(8)},h={},p=snapshot(both);
 let rolls=0;const random=()=>{rolls++;return 0;};
 applyKiTree(h,p,random);
 assert.equal(h.kiAwake,true);assert.equal(p.kiFight,20000);
 assert.deepEqual(p.attributes,{strength:2500,speed:1600,endurance:6500,intelligence:1600,ki:14000});
 assert.deepEqual(p.attack,{min:10+3000+4000,max:20+3000+4000});assert.equal(p.armor,7+5500*3);
 applyKiTree(h,snapshot(both),random);assert.equal(rolls,1);
 const plain=snapshot(undefined),untouched={};
 applyKiTree(untouched,plain,random);
 assert.deepEqual(untouched,{});assert.deepEqual(plain,snapshot(undefined));
});

test('[T-009] mapa: bierne przeciw wrogowi i obrażenia technik',()=>{
 const player=kiTree=>({attack:{min:1000,max:1000},armor:0,attributes:{speed:100},bonuses:{armorPenetration:0,techniqueCritChance:0,critChance:0,techniqueCritDamage:0,critDamage:0,criticalDamageReduction:0},equipment:[],character:{race_id:'saiyan'},...kiTree&&{kiTree,kiFight:10000}});
 const stats={attack:2000,defense:100,speed:5000,intelligence:8000,strength:20000,endurance:1000,ki:6000,techniqueReductionPct:60};
 const off=worldHitInputs(player(),{stats},()=>0),on=worldHitInputs(player({...ki(12,5),...ki(9),...ki(15,1),...ki(7)}),{stats},()=>0);
 assert.equal(off.outgoing(true).enemyIntelligenceFactor,undefined);
 assert.equal(on.incoming().attack,1600,'12: siła przeciwnika −4000 z 20 000');
 assert.equal(on.outgoing(false).armor,50);assert.equal(on.outgoing(false).defenderSpeed,2500);
 assert.equal(on.outgoing(false).attack,9000);assert.equal(on.outgoing(false).attackerSpeed,2600);
 assert.equal(on.incoming().armor,1500);assert.equal(on.incoming().defenderSpeed,2600);
 const shot=on.outgoing(true);
 assert.equal(shot.heroIntelligenceBonus,4000);assert.equal(shot.heroKiBonus,3000);
 assert.equal(shot.enemyIntelligenceFactor,.25,'9 i 12 razem: −2000 i −4000 z 8000');
 assert.equal(shot.techniqueBaseBonus,1500*66);assert.equal(shot.techniqueIgnorePct,50);
 const wave=(input,definition={cost:0,baseDamage:1000})=>attack(hero({waveEnabled:true,waveDefinition:definition}),enemy({intelligence:0}),()=>input,{},()=>.999).results[0].actual;
 assert.equal(wave(hit),11000);
 assert.equal(wave({...hit,techniqueBaseBonus:6000}),17000);
 assert.equal(Math.round(wave({...hit,techniqueReductionPct:60,techniqueIgnorePct:50})),7700);
 assert.equal(wave({...hit,heroKiBonus:1000}),12000,'KI zabrane wrogowi wzmacnia technikę');
 // Inteligencja przeciwnika zbita do zera znosi jej redukcję.
 const reduced=(factor)=>attack(hero({waveEnabled:true,waveDefinition:{cost:0,baseDamage:1000},techniqueIntelligence:100}),enemy({intelligence:1000}),()=>({...hit,enemyIntelligenceFactor:factor}),{},()=>.999).results[0].actual;
 assert.equal(reduced(1),5500);assert.equal(reduced(0),11000);
});

test('[T-009] mapa: umiejętności odpalają się same i dezintegracja działa na bossów, nie na World Bossy',()=>{
 const h=hero({kiTree:ki(4)}),e=enemy();
 let x=attack(h,e);
 assert.equal(x.results[0].actual,2000);assert.equal(h.ki,85000);
 x=attack(h,e);assert.equal(x.results[0].actual,1000,'w odnowieniu zwykły atak');
 h.turn=22;assert.equal(attack(h,e).results[0].actual,2000);
 const drain=hero({kiTree:ki(10),ki:20000});attack(drain,e);assert.equal(drain.ki,61000);
 const over=hero({kiTree:ki(16),waveDefinition:{cost:0,baseDamage:1000},waveEnabled:true});
 assert.equal(attack(over,enemy()).results.length,0);assert.equal(over.ki,50000);assert.equal(over.kiOverload,100);
 assert.equal(attack(over,enemy({intelligence:0})).results[0].actual,22000);
 // Wyłącznik gracza: umiejętności nie odpalają się same.
 assert.equal(attack(hero({kiTree:{...ki(4),manual:true}}),enemy()).results[0].actual,1000);
 // Ręczna Wieża: wciśnięta technika nie jest podmieniana na umiejętność.
 assert.equal(attack(hero({kiTree:ki(4)}),enemy(),()=>hit,{noSkills:true}).results[0].actual,1000);
 const boss=enemy(),m=hero({kiTree:ki(13)});
 assert.equal(attack(m,boss,()=>hit,{boss:true}).results[0].actual,2e7);assert.equal(boss.fx.disintegrate,2);
 assert.equal(attack(m,boss,()=>hit,{boss:true},()=>.999).results[0].actual,2e7);
 const world=enemy();
 assert.equal(attack(hero({kiTree:ki(13)}),world,()=>hit,{boss:true,noControl:true}).results[0].actual,1000);
 assert.equal(world.fx,undefined);
});

test('[T-009] węzeł 11 wzmacnia tylko trening KI',()=>{
 const base=trainingReward('ki',6,100);
 assert.equal(trainingReward('ki',6,100,{kiTrainingPct:6}),base+Math.floor(base*.06));
 assert.equal(trainingReward('strength',6,100,{kiTrainingPct:6}),trainingReward('strength',6,100));
});

test('[T-009] reguły z kreatora: kolejności, odporność World Bossów, podstawa wyssania',()=>{
 const rules=structuredClone(tree);Object.assign(rules.kiRules,{aura1:'speed',aura2:'strength',skill1:'zap',skill3:'overload',worldBossImmune:false,drainBase:'kiStat'});
 const of=(node,level=10)=>({...kiTreeOf(rules,'ki',0,Array.from({length:16},(_,i)=>i===node-1?level:0)),perStrength:2,perEndurance:3});
 const enemyStats=duel(fighter({kiTree:of(12,1)}),fighter({kiStat:6000,speed:5000}),{mode:'pvp'}).enemy;
 assert.deepEqual([enemyStats.speed,enemyStats.strength],[2500,1000],'pierwsza w kolejności jest szybkość');
 const world=enemy();
 assert.equal(attack(hero({kiTree:of(13)}),world,()=>hit,{boss:true,noControl:true}).results[0].actual,2e7);
 const both=hero({kiTree:{...of(4),...of(16),skillOrder:['zap','drain','overload']}});
 assert.equal(attack(both,enemy()).results[0].actual,2000,'porażenie idzie pierwsze');
 const drain=hero({kiTree:of(10),ki:20000});attack(drain,enemy());assert.equal(drain.ki,20000-9000+5000);
 assert.throws(()=>validateRebirthRules({...defaultRebirthRules,tree:{...tree,kiRules:{...tree.kiRules,aura1:'speed'}}}),/invalid_content/);
});

test('[T-009] rewizja sprzed poziomów węzłów czyta się z domyślnymi polami',()=>{
 const old=structuredClone(defaultRebirthRules);
 delete old.tree.levelsPerRebirth;delete old.tree.kiRules;
 for(const nodes of Object.values(old.tree.paths))for(const n of nodes)for(const key of ['step','levels','extra','kiCost','kiCostStep','cooldown'])delete n[key];
 const read=validateRebirthRules(old);
 assert.equal(read.tree.levelsPerRebirth,2);assert.equal(read.tree.paths.ki[0].step,0);assert.equal(read.tree.kiRules.drainBase,'maxKi');
 assert.deepEqual(withTree({},old.tree,'ki',1,[]),{zenkaiPvm:.1},'surowa treść z bazy bez NaN');
});

test('[T-009] mapa: bez KI na koszt umiejętność nie rusza, a przeładowanie nie ponawia się',()=>{
 const poor=hero({kiTree:ki(4),ki:10});attack(poor,enemy());
 assert.equal(poor.ki,10);assert.equal(poor.kiUsed,undefined);
 const loaded=hero({kiTree:ki(16),kiOverload:50});attack(loaded,enemy());
 assert.equal(loaded.kiUsed,undefined);assert.equal(loaded.ki,100000);
});

test('[T-009] węzeł 6 dzieli KI według udziałów z kreatora',()=>{
 const rules=structuredClone(tree);Object.assign(rules.kiRules,{shareStrength:70,shareSpeed:10,shareEndurance:10,shareIntelligence:10});
 const split=of=>duel(fighter({kiTree:of}),fighter(),{mode:'pvp'}).player;
 const levels=Array.from({length:16},(_,i)=>i===5?10:0),mine=split({...kiTreeOf(rules,'ki',0,levels),perStrength:2,perEndurance:3}),even=split(ki(6));
 assert.ok(mine.strength>even.strength&&mine.speed<even.speed);
 assert.throws(()=>validateRebirthRules({...defaultRebirthRules,tree:{...tree,kiRules:{...tree.kiRules,shareSpeed:0}}}),/invalid_content/);
});
