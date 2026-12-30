import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateDuel} from '../dist/domain/duel.js';
import {resolveTurn} from '../dist/domain/turn.js';
import {resolveHit} from '../dist/domain/hit.js';
import {heroWorldAttack,enemyWorldAttack,enemyWorldTurn} from '../dist/domain/world-attacks.js';
import {worldHitInputs} from '../src/battle/world-hit-input.mjs';
import {applyKiTree} from '../src/battle/world-player.mjs';
import {keptEffects} from '../src/battle/group-boss.mjs';
import {weakenEnemies} from '../src/battle/high-tower-dungeon.mjs';
import {towerWave,towerCast} from '../src/battle/power-tower.mjs';
import {legacyPowerTowerRules} from '../src/content/power-tower-rules.mjs';
import {legacyWorldClockRules} from '../dist/domain/world-clock.js';
import {trainingReward} from '../src/character/training.mjs';
import {defaultRebirthRules,validateRebirthRules,kiTreeOf,withTree,treeNodeOpen} from '../src/content/rebirth-rules.mjs';

const r={normalCritPct:100,techniqueCritPct:100,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:1,intelligenceReductionFactor:1,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const tree=defaultRebirthRules.tree;
// Parametry walki węzłów (numery od 1) na poziomie 10.
const spd=(...ns)=>({...kiTreeOf(tree,'speed',0,Array.from({length:16},(_,i)=>ns.includes(i+1)?10:0)),perStrength:2,perEndurance:3});
const free=(n,name)=>({...spd(n),[name]:{...spd(n)[name],cooldown:0}});
const fighter=(over={})=>({hp:100000,ki:100000,attack:1000,armor:0,strength:1000,endurance:1000,speed:100,intelligence:100,kiStat:10000,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...over});
const full=over=>({...fighter(over),maxHp:over?.maxHp??100000,maxKi:100000});
const start=(a,d=fighter(),random=()=>.999)=>simulateDuel(r,t,{maxRounds:1},{fighter:a,moves:[],enemyStatsReductionPct:0},{fighter:d,moves:[],enemyStatsReductionPct:0},'pvp',random);
const turn=(a,d,move={kind:'normal'},round=1,random=()=>0)=>resolveTurn(r,t,a,d,move,round,'pvp',random);
const hits=x=>x.events.filter(e=>e.kind==='hit').length;
const by=(x,id)=>x.events.filter(e=>e.tree===id).map(e=>e.damage);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);

test('[T-013] ścieżka Szybkości: maksima z opisu właściciela i komplet kupowalnych węzłów',()=>{
 validateRebirthRules(defaultRebirthRules);
 const nodes=tree.paths.speed,max=withTree({},tree,'speed',16,nodes.map(n=>n.levels));
 assert.deepEqual([max.zenkaiPvm,max.overLevel,max.trainings,max.spdStrike,max.spdCounter,max.spdMomentum,max.spdLastDodge,max.spdWind,max.spdFlurry,max.spdConfuse,max.spdTempo,max.spdBurst,max.spdReply,max.spdTraining,max.spdBlade,max.spdPerfect],
  [4.1,500,100,550,75,150,40,1.1,12,12,20,5,60,6,1.1,20]);
 assert.ok(nodes.every(n=>treeNodeOpen(n)&&n.cost===1));
 const combat=kiTreeOf(tree,'speed',16,[]);
 assert.equal(combat.spdTraining,undefined);
 assert.deepEqual([combat.spdStrike.cost,combat.spdConfuse.cost,combat.spdPerfect.cost,combat.spdPerfect.extra],[10000,6000,15000,4]);
 assert.deepEqual(combat.skillOrder.slice(9,12),['perfect','confuse','strike']);
 assert.throws(()=>validateRebirthRules({...defaultRebirthRules,tree:{...tree,kiRules:{...tree.kiRules,spdSkill1:'strike'}}}),'kolejność umiejętności to permutacja');
});

test('[T-013] bierne na starcie walki turowej: węzły 6, 8, 11, 12',()=>{
 // 6: przewaga 200 szybkości × 150% do siły i KI (atak z siły ×2).
 let p=start(fighter({kiTree:spd(6),speed:300})).player;
 assert.deepEqual([p.strength,p.kiStat,p.attack,p.endurance],[1300,10300,1600,1000]);
 assert.equal(start(fighter({kiTree:spd(6)})).player.strength,1000,'bez przewagi nic');
 // 8: 20% przewagi × 1,1% = +22%; przewaga liczona najwyżej do 100%.
 p=start(fighter({kiTree:spd(8),speed:120})).player;close(p.strength,1220);close(p.endurance,1220);close(p.intelligence,122);close(p.kiStat,12200);close(p.speed,120);
 assert.equal(start(fighter({kiTree:spd(8),speed:900})).player.strength,2100);
 // 11: wróg ma o 20% mniej statystyk i bonusów; ujemne bonusy zostają.
 const e=start(fighter({kiTree:spd(11)}),fighter({stunChancePct:10,normal:{...hit,criticalChancePct:50,averageDamagePct:-10}})).enemy;
 assert.deepEqual([e.strength,e.speed,e.attack,e.intelligence,e.kiStat,e.stunChancePct,e.normal.criticalChancePct,e.normal.averageDamagePct],[800,80,800,80,8000,8,40,-10]);
 // 12: szybkość +50%.
 assert.equal(start(fighter({kiTree:spd(12)}),fighter(),()=>0).player.speed,150);
 assert.equal(start(fighter({kiTree:spd(12)})).player.speed,100);
});

test('[T-013] walka turowa: drugi rzut na unik, seria i ostrze pędu',()=>{
 // 7: przy szansie 50% (przewaga 100%) drugi rzut od progu 90 − 40 = 50%.
 const rolls=()=>{const q=[.9,.1];return()=>q.shift()??.999;};
 const base={...hit,attack:100,attackerSpeed:100,defenderSpeed:200};
 assert.equal(resolveHit(r,{...base,secondDodgeFromPct:50},rolls()).dodged,true);
 assert.equal(resolveHit(r,{...base,secondDodgeFromPct:51},rolls()).dodged,false,'poniżej progu jeden rzut');
 assert.equal(resolveHit(r,base,rolls()).dodged,false);
 assert.equal(hits(turn(full(),full({kiTree:spd(7),speed:200}),{kind:'normal'},1,rolls())),0);
 assert.equal(hits(turn(full(),full({speed:200}),{kind:'normal'},1,rolls())),1);
 // 9: co piąty zwykły atak to 12 pełnych ciosów; technika się nie liczy.
 let a=full({kiTree:spd(9)}),d=full(),x;const series=[];
 for(let round=1;round<=10;round++){x=turn(a,d,{kind:'normal'},round,()=>.999);series.push(hits(x));a=x.actor;d=x.target;}
 assert.deepEqual(series,[1,1,1,1,12,1,1,1,1,12]);
 x=turn(full({kiTree:spd(9),swings:4}),full(),{kind:'technique',id:'f',cost:0,baseDamage:100},1,()=>.999);
 assert.deepEqual([x.actor.swings,x.events.filter(e=>e.kind==='technique').length],[4,1]);
 // 15: 1,1% szybkości do ataku i do obrażeń technik.
 close(turn(full({kiTree:spd(15),speed:100000}),full({speed:100000}),{kind:'normal'},1,()=>.999).events[0].damage,2100);
 const shot=kiTree=>turn(full({kiTree,speed:100000}),full({speed:100000}),{kind:'technique',id:'f',cost:0,baseDamage:100},1,()=>.999).events[0].damage;
 close(shot(spd(15))-shot(undefined),1100);
});

test('[T-013] kontry po uniku: obie, bez łańcucha, z blokadami',()=>{
 const dodger=over=>full({kiTree:spd(5,13),speed:200,...over});
 // 5: 75% z 200 szybkości; 13: 60% z 1000 ataku.
 let x=turn(full(),dodger());
 assert.deepEqual([by(x,'counter'),by(x,'reply'),x.actor.hp],[[150],[600],99250]);
 // Obie kontry idą przez obronę atakującego.
 x=turn(full({armor:200}),dodger());close(by(x,'counter')[0],50);close(by(x,'reply')[0],500);
 // Ogłuszony nie kontruje; atakujący z ochroną, boską formą albo nienagannym unikiem nie obrywa.
 assert.equal(turn(full(),dodger({stunTurns:1})).actor.hp,100000);
 for(const over of [{protectedUntil:9},{passive:{blockNonDivine:{}}},{perfect:{turns:4}}])
  assert.equal(turn(full(over),dodger()).actor.hp,100000,JSON.stringify(over));
 // Atakujący powalony Kontrą nie dostaje już Odpowiedzi.
 x=turn(full({hp:100}),dodger());assert.deepEqual([x.actor.hp,by(x,'counter'),by(x,'reply')],[0,[100],[]]);
 // Kontra nie wywołuje kontry.

 x=turn(dodger({speed:100}),dodger({speed:200}));assert.equal(x.target.hp,100000);
 // Powalony kontrą kończy serię: 500 HP to jeden unik z dwunastu.
 x=turn(full({kiTree:spd(9),swings:4,hp:500}),dodger());
 assert.deepEqual([x.actor.hp,x.events.filter(e=>e.kind==='dodge').length],[0,1]);
 // Dodatkowy cios też nie pada po śmierci atakującego.
 x=turn(full({hp:500,twin:1}),dodger());assert.equal(x.events.filter(e=>e.kind==='doubleAttack').length,0);
});

test('[T-013] walka turowa: Błyskawiczny Cios, Dezorientacja i Nienaganny Unik',()=>{
 const tree4=free(4,'spdStrike');
 // 4: 550 + 80% z 1000 szybkości, pomija obronę i nie da się uniknąć.
 let x=turn(full({kiTree:tree4,speed:1000}),full({armor:1e9,speed:5000}),{kind:'tree',id:'strike'});
 assert.deepEqual([x.actor.ki,by(x,'strike')],[90000,[1350]]);
 for(const over of [{protectedUntil:9},{passive:{blockNonDivine:{}}},{perfect:{turns:4}}])
  assert.equal(turn(full({kiTree:tree4}),full(over),{kind:'tree',id:'strike'}).target.hp,100000,JSON.stringify(over));
 // 10: wróg traci 4 tury, ponownie się nie rzuca; boska forma i nienaganny unik blokują.
 const daze=free(10,'spdConfuse');
 x=turn(full({kiTree:daze}),full(),{kind:'tree',id:'confuse'});assert.deepEqual([x.actor.ki,x.target.stunTurns],[94000,4]);
 assert.equal(turn(x.actor,x.target,{kind:'tree',id:'confuse'},2).actor.ki,94000);
 for(const over of [{passive:{blockNonDivine:{}}},{perfect:{turns:4}}])
  assert.equal(turn(full({kiTree:daze}),full(over),{kind:'tree',id:'confuse'}).target.stunTurns,0,JSON.stringify(over));
 // 16: cztery tury przeciwnika bez trafienia, także nieuchronną techniką; potem koniec.
 const dodge=free(16,'spdPerfect');
 x=turn(full({kiTree:dodge}),full(),{kind:'tree',id:'perfect'});assert.deepEqual([x.actor.ki,x.actor.perfect],[85000,{turns:4}]);
 let a=x.actor,d=full();const hp=[];
 for(let round=2;round<=6;round++){
  const enemy=turn(d,a,{kind:'technique',id:'f',cost:0,baseDamage:100,effects:{unavoidable:{}}},round);a=enemy.target;d=enemy.actor;hp.push(a.hp<100000);
  if(round<5){const mine=turn(a,d,{kind:'tree',id:'perfect'},round,()=>.999);a=mine.actor;d=mine.target;assert.equal(a.ki,85000);}
  else if(round===5)a=turn(a,d,{kind:'normal'},round,()=>.999).actor;
 }
 assert.deepEqual(hp,[false,false,false,false,true]);
 assert.equal(turn(full({kiTree:spd(16)}),full(),{kind:'tree',id:'perfect'},1,()=>.5).actor.perfect,undefined,'nieudany rzut');
 // Nienaganny Unik chroni też przed Dobiciem (Siła, węzeł 13); bez niego Dobicie zabija.
 const finish={strFinish:{value:50}},executed=over=>turn(full({kiTree:finish}),full({hp:100,...over}),{kind:'normal'},1,()=>.999).target.hp;
 assert.deepEqual([executed({perfect:{turns:1}}),executed()],[100,0]);
});

const enemy=(over={})=>({hp:1000000,max:1000000,intelligence:0,stunResistancePct:0,stunnedUntil:0,nextBleedAt:null,bleedTicks:0,bleedDamage:0,...over});
const hero=(over={})=>({ki:100000,maxKi:100000,hp:1000,maxHp:1000,nextWaveAt:0,waveEnabled:false,attack:100,speed:1000,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0,...over});
const input=()=>({...hit,attack:100,armor:80});
const attack=(h,e,random=()=>0,opts={})=>heroWorldAttack(r,t,h,[e],0,input,random,{boss:false,storySoldier:false,guardian:false,...opts});
const sum=x=>x.results.reduce((n,y)=>n+y.actual,0);
const strike=(h,over={},random=()=>.999,opts={})=>enemyWorldAttack(r,h,{...hit,attack:100,...over},random,{boss:false,monsterReductionPct:0,bossReductionPct:0,special:false,...opts});

test('[T-013] mapa: umiejętności odpalają się same i nie nakładają się',()=>{
 let h=hero({kiTree:free(4,'spdStrike')});assert.equal(sum(attack(h,enemy())),1350);assert.equal(h.ki,90000);
 let e=enemy();h=hero({kiTree:free(10,'spdConfuse')});attack(h,e);assert.equal(e.fx.stunTurns,4);attack(h,e);assert.equal(h.ki,94000);
 assert.deepEqual(Array.from({length:5},()=>enemyWorldTurn(e).stunned),[true,true,true,true,false]);
 h=hero({kiTree:spd(10)});attack(h,enemy(),()=>0,{noControl:true});assert.equal(h.ki,100000,'World Boss odporny');
 h=hero({kiTree:free(16,'spdPerfect')});e=enemy();attack(h,e);assert.deepEqual([h.ki,h.perfect],[85000,{turns:4}]);
 const dodged=[];
 for(let i=0;i<5;i++){dodged.push(strike(h,{},()=>.999,{technique:true}).dodged);if(i<3){attack(h,e);assert.equal(h.ki,85000);}else if(i===3)attack(h,e,()=>.999,{noSkills:true});}
 assert.deepEqual(dodged,[true,true,true,true,false]);
});

test('[T-013] mapa: seria, ostrze pędu, kontry i drugi rzut na unik',()=>{
 let h=hero({kiTree:spd(9)}),e=enemy();
 assert.deepEqual(Array.from({length:5},()=>attack(h,e,()=>.999).results.length),[1,1,1,1,12]);
 h=hero({kiTree:spd(15),speed:100000});close(sum(attack(h,enemy(),()=>.999)),1160);
 // Kontry wracają do wroga w turze postaci: 75% z 1000 + (60% ze 100 ataku po obronie 80 → 36).
 h=hero({kiTree:spd(5,13),evade:{pct:100,turns:9}});
 assert.equal(strike(h,{foeArmor:80},()=>0).dodged,true);close(h.backlash,710+20);
 e=enemy();close(sum(attack(h,e,()=>.999)),60+730);assert.equal(h.backlash,0);
 // Unik z szybkości: przy 50% szansy drugi rzut ratuje.
 const rolls=()=>{const q=[.9,.1];return()=>q.shift()??.999;},fast={attackerSpeed:100,defenderSpeed:200};
 assert.equal(strike(hero({kiTree:spd(7)}),fast,rolls()).dodged,true);
 assert.equal(strike(hero(),fast,rolls()).dodged,false);
 h=hero({kiTree:spd(5)});strike(h,fast,()=>0);assert.equal(h.backlash,750,'kontra po uniku z szybkości');
});

test('[T-013] mapa i wieże: start walki, słabszy wróg, trening i stan grupowego bossa',()=>{
 const player=kiTree=>({kiTree,attributes:{strength:100,speed:100,endurance:100,intelligence:100,ki:100},attack:{min:1,max:1},armor:10});
 let p=player(spd(12)),h={};applyKiTree(h,p,()=>0);assert.deepEqual([p.attributes.speed,h.burst,p.fight.speed],[150,true,150]);
 p=player(spd(12));applyKiTree(h,p,()=>.999);assert.equal(p.attributes.speed,150,'jeden rzut na walkę');
 const base={character:{},equipment:[],bonuses:{critDamage:0,armorPenetration:0},attributes:{speed:300},attack:{min:1,max:1},armor:0,fight:{strength:100,speed:300,endurance:100,intelligence:100,ki:100},kiFight:100};
 const foe={stats:{attack:100,defense:100,speed:100,intelligence:100,critChance:50,critDamage:100,raceDamage_saiyan:10}};
 let x=worldHitInputs({...base,character:{race_id:'saiyan'},kiTree:spd(11,13)},foe,()=>0),enemyIn=x.incoming();
 assert.deepEqual([enemyIn.attack,enemyIn.attackerSpeed,enemyIn.criticalChancePct,enemyIn.criticalBonusPct,enemyIn.outgoingRacePct,enemyIn.enemyKiFactor,enemyIn.foeArmor],[80,80,40,80,8,.8,80]);
 // 6 na mapie: przewaga 200 × 150% do siły (atak ×2) i KI.
 x=worldHitInputs({...base,kiTree:spd(6)},foe,()=>0);assert.equal(x.outgoing(false).attack,601);assert.equal(x.outgoing(true).heroKiBonus,300);
 // 11 spowalnia też tempo ataków, również w Wieży Mocy, i tnie KI bossa w technice.
 const slow=weakenEnemies([{speed:100,intelligence:10,nextAttack:0}],[],false,legacyWorldClockRules,0,spd(11));assert.deepEqual([slow[0].speed,slow[0].intelligence],[80,10]);
 const rules=legacyPowerTowerRules(),floor={floor:1,group:0,groups:3};
 const plain=towerWave(rules,floor,0,legacyWorldClockRules,[]),tempo=towerWave(rules,floor,0,legacyWorldClockRules,[],spd(11));
 close(tempo[0].speed,plain[0].speed*.8);
 const cast=factor=>towerCast(t,{techniqueIntelligence:0},{stats:{ki:1000},intelligence:0},{id:'x',level:1,powerPct:100},{attack:0,...factor&&{enemyKiFactor:factor}},[]).input.attack;
 close(cast(.8),cast()*.8);
 // Obrona wroga idzie do kontr także wtedy, gdy kupiony jest tylko jeden z węzłów 5 i 13.
 for(const n of [5,13])assert.equal(worldHitInputs({...base,kiTree:spd(n)},foe,()=>0).incoming().foeArmor,100,'sam węzeł '+n);
 const reward=(attribute,speedTrainingPct)=>trainingReward(attribute,1,100,{speedTrainingPct});
 assert.equal(reward('speed',6),reward('speed',0)+Math.floor(reward('speed',0)*.06));
 assert.equal(reward('strength',6),reward('strength',0));
 const state={burst:true,swings:3,perfect:{turns:2}};assert.deepEqual(keptEffects({...state,hp:1}),state);
});
