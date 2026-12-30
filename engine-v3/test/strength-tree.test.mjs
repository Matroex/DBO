import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateDuel} from '../dist/domain/duel.js';
import {resolveTurn} from '../dist/domain/turn.js';
import {heroWorldAttack,enemyWorldAttack,enemyWorldTurn} from '../dist/domain/world-attacks.js';
import {worldHitInputs} from '../src/battle/world-hit-input.mjs';
import {applyKiTree} from '../src/battle/world-player.mjs';
import {keptEffects} from '../src/battle/group-boss.mjs';
import {trainingReward} from '../src/character/training.mjs';
import {defaultRebirthRules,validateRebirthRules,kiTreeOf,withTree,treeNodeOpen} from '../src/content/rebirth-rules.mjs';

const r={normalCritPct:100,techniqueCritPct:100,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:1,intelligenceReductionFactor:1,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const tree=defaultRebirthRules.tree;
// Parametry walki węzła `n` (od 1) na poziomie `level`.
const str=(n,level=10)=>({...kiTreeOf(tree,'strength',0,Array.from({length:16},(_,i)=>i===n-1?level:0)),perStrength:2,perEndurance:3});
const fighter=(over={})=>({hp:100000,ki:100000,attack:1000,armor:0,strength:1000,endurance:1000,speed:100,intelligence:100,kiStat:10000,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...over});
const full=over=>({...fighter(over),maxHp:over?.maxHp??100000,maxKi:100000});
const start=(a,d=fighter(),random=()=>.999)=>simulateDuel(r,t,{maxRounds:1},{fighter:a,moves:[],enemyStatsReductionPct:0},{fighter:d,moves:[],enemyStatsReductionPct:0},'pvp',random);
const turn=(a,d,move={kind:'normal'},round=1,random=()=>0)=>resolveTurn(r,t,a,d,move,round,'pvp',random);
const dealt=result=>result.events.filter(e=>e.kind==='hit'||e.kind==='technique').reduce((n,e)=>n+e.damage,0);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);

test('[T-012] ścieżka Siły: maksima z opisu właściciela i komplet kupowalnych węzłów',()=>{
 validateRebirthRules(defaultRebirthRules);
 const nodes=tree.paths.strength,max=withTree({},tree,'strength',16,nodes.map(n=>n.levels));
 assert.deepEqual([max.zenkaiPvm,max.overLevel,max.trainings,max.strCrush,max.strVigor,max.strWeak,max.strTwin,max.strFrenzy,max.strWrath,max.strDaze,max.strGiant,max.strSurge,max.strFinish,max.strTraining,max.strThird,max.strRage],
  [4.1,500,100,11,2,20,5,2,5,12,110,5,15,6,4,11]);
 assert.ok(nodes.every(n=>treeNodeOpen(n)&&n.cost===1));
 const combat=kiTreeOf(tree,'strength',16,[]);
 assert.equal(combat.strTraining,undefined);
 assert.deepEqual([combat.strCrush.cost,combat.strDaze.cost,combat.strRage.cost,combat.strRage.extra],[10000,6000,15000,4]);
 assert.deepEqual(combat.skillOrder.slice(6,9),['rage','crush','daze']);
 // Słaby punkt: 2 z 11, od 10. poziomu 3 z 11 i dwa punkty; liczby z kreatora.
 assert.deepEqual([str(6,9).weak,str(6,10).weak],[{rolls:11,hits:2,points:1},{rolls:11,hits:3,points:2}]);
 assert.throws(()=>validateRebirthRules({...defaultRebirthRules,tree:{...tree,kiRules:{...tree.kiRules,strSkill1:'crush'}}}),'kolejność umiejętności to permutacja');
 assert.throws(()=>validateRebirthRules({...defaultRebirthRules,tree:{...tree,kiRules:{...tree.kiRules,weakRolls:0}}}),'liczby słabego punktu w granicach');
});

test('[T-012] bierne na starcie walki turowej: węzły 5, 7, 8, 11, 12',()=>{
 // 5: przewaga 600 siły × 2 HP.
 assert.equal(start(fighter({kiTree:str(5)}),fighter({strength:400})).start.player.hp,101200);
 assert.equal(start(fighter({kiTree:str(5)})).start.player.hp,100000,'bez przewagi nic');
 // 8: wszystkie statystyki ×2 (atak z siły ×2, obrona z wytrzymałości ×3).
 let p=start(fighter({kiTree:str(8),armor:3000}),fighter(),()=>0).player;
 assert.deepEqual([p.strength,p.speed,p.endurance,p.intelligence,p.kiStat,p.attack,p.armor],[2000,200,2000,200,20000,3000,6000]);
 assert.equal(start(fighter({kiTree:str(8)})).player.strength,1000);
 // 12: siła +50%.
 p=start(fighter({kiTree:str(12)}),fighter(),()=>0).player;assert.deepEqual([p.strength,p.attack],[1500,2000]);
 // 7: dodatkowy cios do końca walki.
 const twice=start(fighter({kiTree:str(7)}),fighter(),()=>0);
 assert.equal(twice.log.find(x=>x.side==='player').events.filter(e=>e.kind==='hit').length,2);
 assert.equal(start(fighter({kiTree:str(7)})).log.find(x=>x.side==='player').events.filter(e=>e.kind==='hit').length,1);
 // 11: +110% krytyka tylko przy sile większej niż wytrzymałość + inteligencja wroga.
 assert.equal(start(fighter({kiTree:str(11),strength:1200})).player.normal.criticalBonusPct,110);
 assert.equal(start(fighter({kiTree:str(11),strength:1100})).player.normal.criticalBonusPct,0);
});

test('[T-012] walka turowa: słaby punkt, gniew, dobicie, trzeci cios',()=>{
 // 6: 20% zadanych zostaje raną; kolejne trafienie w punkt boli o ranę mocniej.
 const weak=str(6,9);
 let x=turn(full({kiTree:weak}),full());assert.equal(dealt(x),1000);
 x=turn(x.actor,x.target,{kind:'normal'},2);close(dealt(x),1190);
 assert.equal(dealt(turn(x.actor,x.target,{kind:'normal'},3,()=>.5)),1000,'poza punktem bez rany');
 // 9: 90% straconego HP × 5%.
 close(dealt(turn(full({kiTree:str(9),hp:10000}),full())),5500);
 // 13: po ciosie zostaje 14% (< 15%) → koniec; tarcza nie ratuje, Szał ratuje.
 x=turn(full({kiTree:str(13)}),full({hp:15000,shield:100}));assert.equal(x.target.hp,0);
 assert.equal(turn(full({kiTree:str(13)}),full({hp:17000})).target.hp,16000);
 assert.equal(turn(full({kiTree:str(13)}),full({hp:5000,rage:{turns:4,pct:11}})).target.hp,5000);
 // 15: co trzeci trafiony atak dodatkowo 4% tego, co celowi zostało.
 let a=full({kiTree:str(15)}),d=full();const hits=[];
 for(let round=1;round<=6;round++){x=turn(a,d,{kind:'normal'},round);hits.push(dealt(x));a=x.actor;d=x.target;}
 assert.deepEqual(hits.map(Math.round),[1000,1000,4880,1000,1000,4605]);
});

test('[T-012] walka turowa: Miażdżący Cios, Przytłoczenie, Szał i brak ponownego rzucenia',()=>{
 const free=node=>({...node,cooldown:0});
 // 4: obrona −50% raz na walkę; ponowny ruch to zwykły atak bez kosztu.
 const crush={...str(4),strCrush:free(str(4).strCrush)};
 let x=turn(full({kiTree:crush}),full({armor:800}),{kind:'tree',id:'crush'});
 assert.deepEqual([x.actor.ki,x.target.armor,x.target.crushed],[90000,400,true]);
 x=turn(x.actor,x.target,{kind:'tree',id:'crush'},2);assert.deepEqual([x.actor.ki,x.target.armor,dealt(x)],[90000,400,800]);
 assert.equal(turn(full({kiTree:str(4)}),full({armor:800}),{kind:'tree',id:'crush'},1,()=>.5).target.armor,800,'chybienie');
 // 10: wróg traci 5 tur.
 const daze={...str(10),strDaze:free(str(10).strDaze)};
 x=turn(full({kiTree:daze}),full(),{kind:'tree',id:'daze'});assert.deepEqual([x.actor.ki,x.target.stunTurns],[94000,5]);
 assert.equal(turn(x.actor,x.target,{kind:'tree',id:'daze'},2).actor.ki,94000);
 // 16: cztery tury przeciwnika bez spadku poniżej 11%.
 const rage={...str(16),strRage:free(str(16).strRage)};
 x=turn(full({kiTree:rage,hp:12000}),full(),{kind:'tree',id:'rage'});assert.equal(x.actor.ki,85000);
 let a=x.actor,d=full({attack:50000});const hp=[];
 for(let round=2;round<=6;round++){
  const enemy=turn(d,a,{kind:'normal'},round);a=enemy.target;d=enemy.actor;hp.push(a.hp);
  // Ponowny ruch w trakcie Szału to zwykły atak bez kosztu.
  if(round<5){const mine=turn(a,d,{kind:'tree',id:'rage'},round);a=mine.actor;d=mine.target;assert.equal(a.ki,85000);}
  else if(round===5)a=turn(a,d,{kind:'normal'},round).actor;
 }
 assert.deepEqual(hp,[11000,11000,11000,11000,0]);
});

const enemy=(over={})=>({hp:1000000,max:1000000,intelligence:0,stunResistancePct:0,stunnedUntil:0,nextBleedAt:null,bleedTicks:0,bleedDamage:0,...over});
const hero=(over={})=>({ki:100000,maxKi:100000,hp:1000,maxHp:1000,nextWaveAt:0,waveEnabled:false,attack:100,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0,...over});
const input=()=>({...hit,attack:100,armor:80});
const attack=(h,e,random=()=>0,opts={})=>heroWorldAttack(r,t,h,[e],0,input,random,{boss:false,storySoldier:false,guardian:false,...opts});
const sum=x=>x.results.reduce((n,y)=>n+y.actual,0);
const strike=(h,over={})=>enemyWorldAttack(r,h,{...hit,attack:100,...over},()=>.999,{boss:false,monsterReductionPct:0,bossReductionPct:0,special:false});

test('[T-012] mapa: umiejętności odpalają się same i nie nakładają się',()=>{
 const only=(n,name)=>({...str(n),[name]:{...str(n)[name],cooldown:0}});
 // 4: obrona wroga 80 → 40; drugi raz się nie rzuca.
 let h=hero({kiTree:only(4,'strCrush')}),e=enemy();
 attack(h,e);assert.deepEqual([h.ki,e.fx.crush],[90000,50]);
 assert.equal(sum(attack(h,e)),80);assert.equal(h.ki,90000);
 // 10: wróg nie uderza przez 5 tur; World Boss odporny, więc KI zostaje.
 h=hero({kiTree:only(10,'strDaze')});e=enemy();
 attack(h,e);assert.equal(e.fx.stunTurns,5);attack(h,e);assert.equal(h.ki,94000);
 assert.deepEqual(Array.from({length:6},()=>enemyWorldTurn(e).stunned),[true,true,true,true,true,false]);
 h=hero({kiTree:str(10)});attack(h,enemy(),()=>0,{noControl:true});assert.equal(h.ki,100000);
 // 16: dopiero poniżej 50% HP, potem 4 ciosy wroga bez spadku poniżej 11%.
 h=hero({kiTree:only(16,'strRage')});attack(h,enemy());assert.equal(h.ki,100000);
 h=hero({kiTree:only(16,'strRage'),hp:400});e=enemy();attack(h,e);assert.deepEqual([h.ki,h.rage],[85000,{turns:4,pct:11}]);
 const hp=[];
 for(let i=0;i<5;i++){strike(h,{attack:5000});hp.push(h.hp);if(i<3){attack(h,e);assert.equal(h.ki,85000);}else if(i===3)attack(h,e,()=>.999,{noSkills:true});}
 assert.deepEqual(hp,[110,110,110,110,0]);
 h=hero({kiTree:{...str(16),manual:true},hp:1});attack(h,enemy());assert.equal(h.ki,100000);
});

test('[T-012] mapa: słaby punkt, podwójne uderzenie, trzeci cios, dobicie i World Boss',()=>{
 let h=hero({kiTree:str(6,9)}),e=enemy();
 assert.equal(sum(attack(h,e)),60);close(sum(attack(h,e)),71.4);
 h=hero({kiTree:str(7),twin:true});assert.equal(sum(attack(h,enemy(),()=>.999)),120);
 h=hero({kiTree:str(15)});e=enemy({hp:10000,max:10000});
 assert.deepEqual(Array.from({length:3},()=>Math.round(sum(attack(h,e)))),[60,60,453]);
 // 13 działa też na World Bossy; obrażenia z dobicia liczą się temu, kto dobił.
 e=enemy({hp:1500,max:10000});h=hero({kiTree:str(13)});
 assert.equal(sum(attack(h,e,()=>.999,{noControl:true})),1500);assert.equal(e.hp,0);
 e=enemy({hp:2000,max:10000});attack(hero({kiTree:str(13)}),e,()=>.999);assert.equal(e.hp,1940);
});

test('[T-012] mapa: rzuty na starcie, przewaga siły i trening',()=>{
 const player=kiTree=>({kiTree,attributes:{strength:100,speed:100,endurance:100,intelligence:100,ki:100},attack:{min:1,max:1},armor:10});
 let p=player(str(8)),h={};applyKiTree(h,p,()=>0);
 assert.deepEqual([p.attributes.strength,p.attributes.ki,p.attack.max,p.armor,h.frenzy],[200,200,201,310,true]);
 // Rzut jest jeden na walkę: wynik zostaje na postaci.
 p=player(str(8));applyKiTree(h,p,()=>.999);assert.equal(p.attributes.strength,200);
 p=player(str(12));applyKiTree({},p,()=>0);assert.deepEqual([p.attributes.strength,p.attack.min,p.strFight],[150,101,150]);
 h={};applyKiTree(h,player(str(7)),()=>0);assert.equal(h.twin,true);
 const base={character:{},equipment:[],bonuses:{critDamage:0},attributes:{speed:1},attack:{min:1,max:1},armor:0,strFight:1000};
 const foe={stats:{attack:1,defense:1,speed:1,strength:400,endurance:600,intelligence:300}};
 assert.equal(worldHitInputs({...base,kiTree:str(5)},foe,()=>0).incoming().extraHp,1200);
 assert.equal(strike(hero(),{extraHp:1000}).damage,50);
 assert.equal(worldHitInputs({...base,kiTree:str(11)},foe,()=>0).outgoing(false).criticalBonusPct,110);
 assert.equal(worldHitInputs({...base,kiTree:str(11),strFight:900},foe,()=>0).outgoing(false).criticalBonusPct,0);
 const reward=(attribute,strengthTrainingPct)=>trainingReward(attribute,1,100,{strengthTrainingPct});
 assert.equal(reward('strength',6),reward('strength',0)+Math.floor(reward('strength',0)*.06));
 assert.equal(reward('speed',6),reward('speed',0));
});

test('[T-012] World Boss grupowy pamięta stan drzewka między rundami',()=>{
 const state={windUsed:true,backlash:5,endCharge:{turns:2,amount:1},frenzy:true,surge:false,twin:true,landed:2,rage:{turns:3,pct:11}};
 assert.deepEqual(keptEffects({...state,hp:1,ki:2}),state);
});

test('[T-013] review PR 154: zabezpieczenia Siły i ogłuszenie nie skraca Przytłoczenia',()=>{
 const free=(n,name)=>({...str(n),[name]:{...str(n)[name],cooldown:0}});
 // Zwykłe ogłuszenie z ciosu nie skraca dłuższego.
 assert.equal(turn(full({stunChancePct:100}),full({stunTurns:5})).target.stunTurns,5);
 // Boska forma blokuje Miażdżący Cios i Przytłoczenie.
 const god=()=>full({armor:800,passive:{blockNonDivine:{}}});
 let x=turn(full({kiTree:free(4,'strCrush')}),god(),{kind:'tree',id:'crush'});assert.deepEqual([x.target.armor,x.target.crushed],[800,undefined]);
 assert.equal(turn(full({kiTree:free(10,'strDaze')}),god(),{kind:'tree',id:'daze'}).target.stunTurns,0);
 // Dobicie: nie w turze ogłuszonej postaci, nie przez ochronę PvP, nie od powalonego; tarcze nie ratują.
 assert.equal(turn(full({kiTree:str(13),stunTurns:1}),full({hp:5000})).target.hp,5000);
 assert.equal(turn(full({kiTree:str(13)}),full({hp:5000,protectedUntil:9})).target.hp,5000);
 assert.equal(turn(full({kiTree:str(13),hp:10,bleedTurns:1,bleedDamage:100}),full({hp:5000})).target.hp,5000);
 assert.equal(turn(full({kiTree:str(13)}),full({hp:14000,shield:5000,techShield:5000})).target.hp,0);
 // Trzeci Cios nie bije w cel, który właśnie wstał.
 assert.equal(turn(full({kiTree:str(15),landed:2}),full({hp:500,passive:{revive:{pct:50}}})).target.hp,50000);
 // Podwójne Uderzenie na mapie: jeden rzut na walkę.
 const player=()=>({kiTree:str(7),attributes:{strength:1,speed:1,endurance:1,intelligence:1,ki:1},attack:{min:1,max:1},armor:0}),h={};
 applyKiTree(h,player(),()=>0);applyKiTree(h,player(),()=>.999);assert.equal(h.twin,true);
});
