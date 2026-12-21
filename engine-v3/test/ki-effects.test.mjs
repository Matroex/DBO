import test from 'node:test';
import assert from 'node:assert/strict';
import {kiKinds,kiBonuses,rollKi,kiValue,wheelBonuses,tickWheel,kiTradeable,kiView} from '../src/inventory/ki-energy.mjs';
import {buildDuelParticipant} from '../src/battle/duel-participants.mjs';
import {storyEnemySnapshot} from '../src/battle/story-participants.mjs';
import {enemyStatFactors} from '../src/battle/world-hit-input.mjs';
import {transferOrbBar,addOrbProgress,readOrb} from '../src/inventory/ki-orb.mjs';

const qualities=['dormant','common','uncommon','rare','epic','legendary','mythic'];

test('liczba bonusów, główny pierwszy, bez powtórek i limit czasu według jakości',()=>{
 for(const [key,kind] of Object.entries(kiKinds))for(const [i,quality] of qualities.entries()){
  const rolled=rollKi(key,quality);
  assert.equal(rolled.bonuses.length,[1,2,2,3,4,5,6][i],key+' '+quality);
  assert.equal(rolled.bonuses[0],kind.main);
  assert.equal(new Set(rolled.bonuses).size,rolled.bonuses.length);
  assert.ok(rolled.bonuses.every(b=>kiBonuses[b]),key);
  assert.equal((rolled.timeMs??0)/3600000,[0,0,168,120,72,48,24][i]);
 }
});

test('wartości z tabeli: mityczna +0 i +7, niższe jakości procentem',()=>{
 for(const [key,plain,top] of [['attack',3000,8250],['defense',2000,5500],['hp',10000,27500],['maxKi',2000,5500],['attackValuePct',7.27,20],['defensePct',9.09,25],['critChance',4,11],['critDamage',8,22],['stunChance',2,5.5],['attackSpeedPct',5,13.75],['dropChancePct',3,8.25],['gloryBonus',3,8],['bossRespawnMinutes',2,5.5]]){
  assert.equal(kiValue(key,'mythic'),plain,key);assert.equal(kiValue(key,'mythic',7),top,key);
 }
 assert.equal(kiValue('attack','dormant'),300);assert.equal(kiValue('attack','legendary'),2100);
});

test('koło sumuje bonusy, rozkłada rasy i pomija wygasłe energie',()=>{
 const map=wheelBonuses({
  ataku:{quality:'mythic',level:0,bonuses:['attack','critChance']},
  demonow:{quality:'mythic',level:0,bonuses:['allStatsPct','critChance']},
  boga:{quality:'mythic',level:0,bonuses:['raceReduction']},
  ducha:{quality:'mythic',level:0,bonuses:['defense'],timeMs:0}
 });
 assert.equal(map.critChance,8);assert.equal(map.attack,3000);assert.equal(map.defense,undefined);
 assert.deepEqual(['saiyan','earthling','namekian','frostDemon','majin'].map(r=>map['raceReduction_'+r]),[4,4,4,4,4]);
});

test('czas ubywa, wygasła energia znika, bez limitu zostaje',()=>{
 assert.deepEqual(tickWheel({a:{timeMs:1000},b:{timeMs:100000},c:{}},5000),{b:{timeMs:95000},c:{}});
});

test('handel od epickiej, a dymek ma wiersze bonusów',()=>{
 assert.deepEqual(qualities.filter(kiTradeable),['epic','legendary','mythic']);
 assert.deepEqual(kiView('energia-ki-ataku','mythic',7,{bonuses:['attack','critChance'],timeMs:5}).lines,['Wartość ataku +8250','Szansa na krytyk +11%']);
});

test('redukcje statystyk wroga, wzmocnienie pancerza i bazowy atak techniki w walce',()=>{
 const hero=equipment=>{
  const p=storyEnemySnapshot({race:'saiyan',attack:100,defense:100,speed:100,intelligence:100,ki:100,hp:100,maxKi:100,strength:1,endurance:1});
  p.equipment=equipment;p.bonuses.armorPenetration=10;return p;
 };
 const weak=hero([{enemyStrengthReductionPct:10,enemyKiReductionPct:20,armorBoostPct:5}]);
 const built=buildDuelParticipant(hero([{techniqueBasePct:50}]),weak,[{kind:'technique',id:'x',cost:1,baseDamage:100}],{mode:'pvm'});
 assert.equal(built.fighter.attack,90);assert.equal(built.fighter.kiStat,80);assert.equal(built.fighter.armor,100);
 assert.equal(built.fighter.normal.penetrationPct,5);assert.equal(built.moves[0].baseDamage,150);
 assert.equal(enemyStatFactors([{enemyStrengthReductionPct:10}]).attack,.9);
});

test('EXP Kuli z energii zwiększa punkty z przekazania',()=>{
 const full=addOrbProgress(readOrb({}),{mob:10});
 const plain=transferOrbBar(full,'mob'),boosted=transferOrbBar(full,'mob',22);
 assert.deepEqual([plain.level,plain.exp,boosted.level,boosted.exp],[2,50,2,83]);
});
