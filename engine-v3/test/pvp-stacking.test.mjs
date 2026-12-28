import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildDuelParticipant} from '../src/battle/duel-participants.mjs';
import {worldHitInputs,enemyStatFactors} from '../src/battle/world-hit-input.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {resolveHit} from '../dist/domain/hit.js';
import {resolveTurn} from '../dist/domain/turn.js';
import {characterState,memoryClient} from '../tools/balance-sim.mjs';

// [46b] W PvP każde źródło redukcji tnie to, co zostało po poprzednich; poza PvP nadal się sumują.
const stats=['Strength','Speed','Endurance','Intelligence','Ki'];
const snap=(equipment=[],extra={})=>({character:{race_id:'saiyan'},attributes:{strength:100,speed:100,endurance:100,intelligence:100,ki:100},competitiveAttack:100,attack:{min:100,max:100},armor:100,maxHp:1000,maxKi:100,stats:{},skills:{techniqueAttack:0},questBonuses:{techniqueDamagePct:0},guild:{},equipment,bonuses:{armorPenetration:equipment.reduce((n,i)=>n+(i.armorPenetration??0),0),criticalDamageReduction:0,critChance:0,critDamage:0,techniqueCritChance:0,techniqueCritDamage:0,stunChance:0,stunResistance:0},...extra});
const twice=(values)=>[values,{...values}];
const all=pct=>Object.fromEntries([...stats.map(s=>'enemy'+s+'ReductionPct'),'enemyAttackReductionPct','enemyStatsReductionPct','enemyDefensePct','enemyCurrentHpPct','damageReductionPct','raceReduction_saiyan','weaponReduction','techniqueReductionPct','enemyTechniqueAttackReductionPct','extraTechniqueReductionPct','criticalDamageReduction','techniqueCriticalReductionPct','armorPenetration'].map(k=>[k,pct]));
const content=JSON.parse(await readFile(new URL('../tools/balance-content.json',import.meta.url),'utf8'));
const rules={hit:content.find(d=>d.kind==='combat_rules'&&d.id==='hit').data};

test('dwa źródła po 50% zostawiają 25%: statystyki, obrażenia i przebicie',()=>{
 const me=buildDuelParticipant(snap(),snap(twice(all(50))),[]).fighter;
 for(const key of ['strength','speed','endurance','intelligence','kiStat','armor'])assert.equal(me[key],25,key);
 assert.equal(me.attack,100*.25*.25,'redukcja ataku i siły to dwie różne redukcje');
 for(const hit of [me.normal,me.technique])assert.equal(100-hit.incomingRacePct,100*.5**4,'od rasy i od obrażeń, po dwa źródła');
 assert.equal(me.technique.techniqueReductionPct,93.75);
 assert.equal(me.technique.extraTechniqueReductionPct,75);
 assert.equal(me.technique.criticalReductionPct,93.75);
 assert.equal(me.normal.criticalReductionPct,75);
 const attacker=buildDuelParticipant(snap(twice(all(50))),snap(),[]);
 assert.equal(attacker.fighter.normal.penetrationPct,75);
 assert.equal(attacker.enemyStatsReductionPct,75);
 assert.equal(attacker.fighter.enemyDefensePct,75);
 assert.equal(attacker.fighter.enemyCurrentHpPct,75);
});

test('redukcja od broni tnie resztę, a „redukcja przebicia” nadal odejmuje punkty',()=>{
 const me=buildDuelParticipant(snap([{weaponWhipSwordStaff:1}]),snap(twice({weaponReduction:50,damageReductionPct:50})),[]).fighter;
 assert.equal(me.normal.incomingRacePct,93.75);
 const pierced=buildDuelParticipant(snap(twice({armorPenetration:50})),snap([{armorBoostPct:10}]),[]).fighter;
 assert.equal(pierced.normal.penetrationPct,65);
});

test('wiele źródeł poniżej 100% nigdy nie daje zera, także w gotowej walce',()=>{
 const full=Array.from({length:12},()=>all(70));
 const foe=buildDuelParticipant(snap(full),snap(full),[]);
 const f=foe.fighter;
 assert.ok(f.attack>0&&f.armor>0&&f.speed>0&&foe.enemyStatsReductionPct<100);
 for(const key of ['incomingRacePct','techniqueReductionPct','extraTechniqueReductionPct','criticalReductionPct'])assert.ok(f.technique[key]<100,key);
 const hit=resolveHit(rules.hit,{...f.technique,attack:1e6,armor:0},()=>.999999);
 assert.ok(hit.damage>0);
});

test('dodatkowa redukcja technik w PvP tnie resztę po inteligencji; limit 80% bez zmian',()=>{
 const base={...buildDuelParticipant(snap(),snap(),[]).fighter.technique,attack:100,intelligenceReduction:.5,extraTechniqueReductionPct:40};
 assert.ok(Math.abs(resolveHit(rules.hit,base,()=>.999999).damage-30)<1e-9);
 assert.ok(Math.abs(resolveHit(rules.hit,{...base,stacked:false},()=>.999999).damage-20)<1e-9);
 assert.ok(Math.abs(resolveHit(rules.hit,{...base,extraTechniqueReductionPct:90},()=>.999999).damage-20)<1e-9);
});

test('przeciw mobowi, fabule i obrońcy NPC redukcje sumują się jak dotychczas',()=>{
 const gear=twice(all(30));
 const player=snap(gear);
 const enemy={attack:100,defense:0,speed:0,endurance:0,armorPenetration:0};
 assert.equal(worldHitInputs(player,enemy,()=>0).incoming().incomingRacePct,60);
 assert.ok(Math.abs(enemyStatFactors(gear).attack-.4*.4)<1e-9);
 for(const options of [{mode:'pvm'},{stacked:false}]){
  const npc=buildDuelParticipant(snap(),player,[],options).fighter;
  assert.equal(npc.strength,40);
  assert.equal(npc.normal.incomingRacePct,120);
  const mine=buildDuelParticipant(player,snap(),[],options);
  assert.equal(mine.fighter.normal.penetrationPct,60);
  assert.equal(mine.enemyStatsReductionPct,60);
 }
});

test('każda energia w Kuli KI to osobne źródło',async()=>{
 const energy={quality:'mythic',level:0,bonuses:['criticalDamageReduction']};
 const state=characterState('atak','saiyan',500,{naked:true});
 state.worn=[{definition_id:'energia-ki-czerwona',quality_id:'mythic',upgrade_level:0,attributes:{wheel:{ducha:energy,boga:energy}},equipment_slot:'main:energia'}];
 const p=await loadPlayerSnapshot(memoryClient(state),state.id,'balance{}',{mode:'pvp'});
 assert.equal(p.equipment.filter(i=>i.criticalDamageReduction===4).length,2);
 assert.equal(p.bonuses.criticalDamageReduction,8,'poza PvP i na ekranie statystyk suma');
 const pair=buildDuelParticipant(snap(),p,[]);
 assert.ok(Math.abs(pair.fighter.normal.criticalReductionPct-7.84)<1e-9);
});

test('przebicie z techniki i z włączonej formy w PvP też się mnoży; poza PvP liczy się wyższe',()=>{
 const techniques=content.find(d=>d.kind==='combat_rules'&&d.id==='techniques').data;
 const damage=(pct,armor,stacked=true,mode='pvp')=>{
  const fighter=buildDuelParticipant(snap(),snap(),[],{stacked}).fighter;
  const actor={...fighter,attack:1000,...pct&&{buffTurns:2,buffEffects:{pierce:{pct}}}};
  const move={kind:'technique',id:'t',cost:0,baseDamage:1000,...pct&&{effects:{pierce:{pct}}}};
  return resolveTurn(rules.hit,techniques,actor,{...fighter,hp:1e9,armor},move,1,mode,()=>.999999).events.find(e=>e.kind==='technique').damage;
 };
 assert.notEqual(damage(0,250),damage(0,500),'pancerz ma wpływać na wynik');
 assert.equal(damage(50,1000),damage(0,250),'50% i 50% zostawiają 25% pancerza');
 assert.equal(damage(50,1000,false),damage(0,500,false),'obrońca NPC');
 assert.equal(damage(50,1000,false,'pvm'),damage(0,500,false,'pvm'),'PvM');
});

test('zamrożony uczestnik zachowuje tryb liczenia; aliasy przebicia liczą się raz, a źródło mieści się w 0–100',()=>{
 const frosty=snap([{freezePct:10,armorPenetration:30},{armorPenetration:30}]);
 assert.equal(buildDuelParticipant(frosty,snap(),[],{stacked:false}).frozen.fighter.normal.penetrationPct,60,'obrońca NPC: suma także po zamrożeniu');
 assert.equal(buildDuelParticipant(snap([{armorPenetration:50,enemyArmorReduction:50}]),snap(),[]).fighter.normal.penetrationPct,50);
 const cut=(...pct)=>buildDuelParticipant(snap(),snap(pct.map(damageReductionPct=>({damageReductionPct}))),[]).fighter.normal.incomingRacePct;
 assert.equal(cut(-50,20),20);
 assert.equal(cut(150),100);
});
