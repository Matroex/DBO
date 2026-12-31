import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDuelParticipant} from '../src/battle/duel-participants.mjs';
import {worldHitInputs,enemyStatFactors} from '../src/battle/world-hit-input.mjs';
import {resolveStoredPlans} from '../src/battle/stored-plans.mjs';
import {rolledBonuses,outsideDuelKeys} from '../src/battle/player-snapshot.mjs';
import {simulateDuel} from '../dist/domain/duel.js';
const snap=(race,equipment=[],extra={})=>({
 character:{race_id:race},attributes:{strength:10,speed:10,endurance:10,intelligence:10,ki:10},attack:{min:100,max:100},competitiveAttack:100,armor:50,maxHp:1000,maxKi:100,
 equipment,stats:{},guild:{damagePct:0},skills:{techniqueAttack:0},questBonuses:{techniqueDamagePct:0},
 bonuses:{armorPenetration:0,techniqueCritChance:20,critChance:30,techniqueCritDamage:0,critDamage:0,criticalDamageReduction:0,stunChance:0,stunResistance:0,bleedChance:0},...extra});
const build=(p,o)=>buildDuelParticipant(p,o,[]);

test('bonusy zwojów z zestawu PvP sumują się bez statystyk bazowych; atak zbroi PvP liczy się w całości',async()=>{
 const rows=[{definition_id:'x',data:{slot:'rekawice'},attributes:{plans:[['upgradeChancePct',7],['hpRegenPct',3]],lost:[['upgradeChancePct',15,0]]}},
  {definition_id:'y',data:{slot:'zbroja'},attributes:{plans:[['trainingBaseBonusPercent',9]]}}];
 const c={query:async()=>({rows})};
 assert.deepEqual(await rolledBonuses(c,'c','r','pvp',outsideDuelKeys),{trainingBaseBonusPercent:9,upgradeChancePct:22,hpRegenPct:3});
 assert.equal(resolveStoredPlans({},'zbroja',{plans:[['flatAttack',100,0]]}).planAttackPvp,100);
});

test('Saiyan: obrażenia przeciwko Saiyanowi i redukcja obrażeń od Saiyana działają w PvP',()=>{
 const attacker=snap('ziemianin',[{raceDamage_saiyan:12}]),saiyan=snap('saiyan',[{raceReduction_earthling:9}]);
 assert.equal(build(attacker,saiyan).fighter.normal.outgoingRacePct,12);
 // Saiyan broni się premią od rasy atakującego (tu Ziemianina)
 assert.equal(build(snap('ziemianin'),saiyan).fighter.normal.incomingRacePct,9);
 const defender=snap('ziemianin',[{raceReduction_saiyan:7}]);
 assert.equal(build(saiyan,defender).fighter.normal.incomingRacePct,7);
 assert.equal(build(saiyan,defender).fighter.technique.incomingRacePct,7);
});

test('Saiyan: bonusy ras działają w walce PvM ze światem',()=>{
 const player={attack:{min:10,max:10},armor:0,attributes:{speed:1},equipment:[{raceDamage_saiyan:11,raceReduction_saiyan:6}],bonuses:{},character:{race_id:'saiyan'}};
 const hit=worldHitInputs(player,{stats:{attack:100,defense:40,speed:20,race:'saiyan','raceDamage_saiyan':0}},()=>0);
 assert.equal(hit.outgoing(false).outgoingRacePct,11);
 // mob-Saiyan zadaje obrażenia, a redukcja od Saiyana je zmniejsza
 assert.equal(hit.incoming().incomingRacePct,6);
});

test('Redukcja obrażeń od broni (bicz, miecz, kij) tylko przeciw takiej broni',()=>{
 const defender=snap('majin',[{weaponReduction:15}]);
 assert.equal(build(snap('majin',[{weaponWhipSwordStaff:1}]),defender).fighter.normal.incomingRacePct,15);
 assert.equal(build(snap('majin',[{}]),defender).fighter.normal.incomingRacePct,0);
});

test('Redukcja szansy na krytyk wroga i redukcja ataku wroga w PvP',()=>{
 const defender=snap('majin',[{critChanceReduction:10,techCritChanceReduction:30,enemyAttackReductionPct:20,enemyTechniqueAttackReductionPct:25}]);
 const attacker=build(snap('ziemianin'),defender).fighter;
 assert.equal(attacker.normal.criticalChancePct,20);assert.equal(attacker.technique.criticalChancePct,0);
 assert.equal(attacker.attack,80);assert.equal(attacker.technique.techniqueReductionPct,25);
});

test('Redukcje statystyk wroga (ogólna i pojedyncze) osłabiają przeciwnika w PvP',()=>{
 const rules={baseDodge:0,dodgePerSpeedRatio:0,maxDodge:0};
 const wearer=build(snap('majin',[{enemyStatsReductionPct:10}]),snap('majin'));
 const weakened=build(snap('majin'),snap('majin',[{enemyStatsReductionPct:10,enemyStrengthReductionPct:20,enemyEnduranceReductionPct:5,enemySpeedReductionPct:50,enemyIntelligenceReductionPct:30,enemyKiReductionPct:40}]));
 // ogólna redukcja działa w symulacji walki, pojedyncze już w budowie uczestnika
 const zero=p=>({...p,fighter:{...p.fighter,hp:0}});
 const out=simulateDuel({},{},{maxRounds:1},zero(weakened),zero(wearer),'pvp',()=>0);
 const close=(got,want)=>assert.ok(Math.abs(got-want)<1e-9,got+' != '+want);
 close(out.player.attack,100*.8*.9);close(out.player.armor,50*.95*.9);close(out.player.speed,10*.5*.9);
 close(out.player.intelligence,10*.7*.9);close(out.player.kiStat,10*.6*.9);
});

test('Redukcje w PvM: ogólna, per statystyka, krytyk, atak, ogólna redukcja obrażeń',()=>{
 const f=enemyStatFactors([{enemyStatsReductionPct:10,enemySpeedReductionPct:30}]);
 assert.equal(f.speed,.9*.7);assert.equal(f.defense,.9);
 const player={attack:{min:10,max:10},armor:0,attributes:{speed:1},equipment:[{enemyStrengthReductionPct:40,enemyEnduranceReductionPct:50,critChanceReduction:5,enemyAttackReductionPct:50,damageReductionPct:12,raceReduction_earthling:8}],bonuses:{},character:{race_id:'ziemianin'}};
 const hit=worldHitInputs(player,{stats:{attack:100,defense:40,speed:20,critChance:8,race:'earthling'}},()=>0);
 assert.equal(hit.outgoing(false).armor,20);
 assert.equal(hit.incoming().attack,100*.6*.5);
 assert.equal(hit.incoming().criticalChancePct,3);
 assert.ok(Math.abs(hit.incoming().incomingRacePct-19.04)<1e-9,'12% i 8% mnożą się: 1−0,88×0,92');
 const other=worldHitInputs(player,{race:'majin',stats:{attack:100,defense:40,speed:20}},()=>0);
 assert.equal(other.incoming().incomingRacePct,12);
});

test('bonus Dzienny limit, Zenkai i obrażenia techniki z Zagubionego Zwoju trafiają do statystyk',()=>{
 const out=resolveStoredPlans({},'bron',{lost:[['bossDailyLimit',5,0],['zenkaiBoostPct',15,0],['techniqueAttack',3000,0]]},'x');
 assert.equal(out.bossDailyLimit,5);assert.equal(out.zenkaiBoostPct,15);assert.equal(out.techniqueAttack,3000);
});
